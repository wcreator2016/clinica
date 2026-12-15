import { Body, Controller, Get, HttpStatus, Param, ParseUUIDPipe, Post, Put, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Publica, Roles, Usuario } from '../auth/auth.guard';
import { normalizarCedula, type UsuarioSesion } from '../auth/auth.service';
import { Almacen } from '../comun/almacen';
import { ErrorNegocio } from '../comun/errores';
import { limpiarJpeg } from '../comun/jpeg';
import { sqlHoyCaracas, sqlSuscripcionVigente } from '../comun/suscripcion';
import { BaseDatos } from '../db/db.module';
import { titulosDe } from './titulos';

/** Consultorios propios que puede tener un profesional (sin contar su zona a domicilio). */
export const MAXIMO_CONSULTORIOS = 10;

const precio = z.number().positive().max(10_000).nullable();

const esquemaConsultorio = z.object({
  nombre: z.string().trim().min(2, 'Escribe el nombre del consultorio.').max(120),
  direccion: z.string().trim().min(5, 'Escribe la dirección.').max(300),
  ciudad: z.string().trim().min(2, 'Escribe la ciudad.').max(80),
  estadoRegion: z.string().trim().max(60).optional(),
  lat: z.number().min(0).max(13.5),
  lng: z.number().min(-73.5).max(-59.5),
  precioUsd: precio,
});

const esquemaCambioConsultorio = esquemaConsultorio.extend({ activo: z.boolean() });

const esquemaVerificacion = z.object({
  cedula: z
    .string()
    .trim()
    .transform(normalizarCedula)
    .pipe(z.string().regex(/^[VE]-\d{5,9}$/, 'Escribe la cédula con 5 a 9 números, por ejemplo V-12345678.')),
  matricula: z.string().trim().min(3, 'Escribe tu número de registro (MPPS o colegio).').max(40),
});

export interface CuentaProfesional {
  estado: 'pendiente' | 'aprobado' | 'rechazado' | 'suspendido';
  motivo: string | null;
  titulo: string;
  profesion: string;
  cedula: string | null;
  matricula: string | null;
  documento: boolean;
  revisadoEn: string | null;
  pruebaHasta: string | null;
  /** Último día pagado de la suscripción, si hay pagos. */
  pagadoHasta: string | null;
  /** Aparece hoy en el directorio (aprobado y con suscripción o prueba vigente). */
  visible: boolean;
  consultorios: number;
  bloquesHorario: number;
}

/**
 * La cuenta del profesional mientras la revisan y después: su estado, la verificación de su
 * registro y sus consultorios propios. Además, el catálogo de profesiones que se pueden registrar.
 */
@Controller()
export class CuentaController {
  constructor(
    private readonly base: BaseDatos,
    private readonly almacen: Almacen,
  ) {}

  /** Profesiones abiertas al registro, con los títulos entre los que se elige. */
  @Publica()
  @Get('registro/profesiones')
  async profesiones() {
    const { rows } = await this.base.pool.query<{ slug: string; nombre: string; area: string }>(
      `select slug, nombre, area from profesion where activa order by orden`,
    );
    return rows.map((p) => ({ ...p, titulos: titulosDe(p.slug) })).filter((p) => p.titulos.length > 0);
  }

  @Get('medico/cuenta')
  @Roles('medico')
  async cuenta(@Usuario() usuario: UsuarioSesion): Promise<CuentaProfesional> {
    const { rows } = await this.base.pool.query<CuentaProfesional>(
      `select m.estado, m.motivo_estado as motivo, m.profesion as titulo, pf.nombre as profesion, m.cedula, m.matricula,
              m.documento is not null as documento, m.revisado_en as "revisadoEn",
              to_char(m.prueba_hasta, 'YYYY-MM-DD') as "pruebaHasta",
              (select to_char(max(pa.periodo_hasta), 'YYYY-MM-DD') from pago pa
                where pa.medico_id = m.usuario_id and pa.concepto = 'suscripcion' and pa.anulado_en is null) as "pagadoHasta",
              (m.estado = 'aprobado' and ${sqlSuscripcionVigente('m.usuario_id', sqlHoyCaracas())}) as visible,
              (select count(*)::int from medico_consultorio mc where mc.medico_id = m.usuario_id and mc.activo) as consultorios,
              (select count(*)::int from horario h join medico_consultorio mc on mc.id = h.medico_consultorio_id
                where mc.medico_id = m.usuario_id and mc.activo) as "bloquesHorario"
         from medico m join profesion pf on pf.id = m.profesion_id
        where m.usuario_id = $1`,
      [usuario.id],
    );
    return rows[0];
  }

  /**
   * Foto del carnet o del título (la app la envía ya reducida, en JPEG). Se guarda sin metadatos en el
   * almacén privado. Si el registro estaba rechazado, subir otra lo devuelve a revisión.
   */
  @Put('medico/documento')
  @Roles('medico')
  async subirDocumento(@Usuario() usuario: UsuarioSesion, @Req() peticion: FastifyRequest, @Body() cuerpo: unknown) {
    if (peticion.headers['content-type'] !== 'image/jpeg' || !Buffer.isBuffer(cuerpo)) {
      throw new ErrorNegocio('documento_invalido', 'El documento debe enviarse como imagen JPEG.', HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }
    const limpio = limpiarJpeg(cuerpo);
    if (!limpio) throw new ErrorNegocio('documento_invalido', 'No pudimos leer la imagen. Prueba con otra foto.', HttpStatus.BAD_REQUEST);
    await this.exigirSinAprobar(usuario.id);
    const nombre = await this.almacen.guardarPrivado(limpio);
    const { rows } = await this.base.pool.query<{ anterior: string | null }>(
      `update medico m
          set documento = $2,
              estado = case when m.estado = 'rechazado' then 'pendiente'::estado_medico else m.estado end,
              motivo_estado = case when m.estado = 'rechazado' then null else m.motivo_estado end
         from (select documento as anterior from medico where usuario_id = $1) a
        where m.usuario_id = $1
        returning a.anterior`,
      [usuario.id, nombre],
    );
    if (rows[0]?.anterior) await this.almacen.borrarPrivado(rows[0].anterior);
    return this.cuenta(usuario);
  }

  /** Corrige la cédula o el número de registro mientras no esté aprobado. */
  @Put('medico/verificacion')
  @Roles('medico')
  async verificacion(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaVerificacion.parse(cuerpo);
    await this.exigirSinAprobar(usuario.id);
    await this.base.pool.query(
      `update medico
          set cedula = $2, matricula = $3,
              estado = case when estado = 'rechazado' then 'pendiente'::estado_medico else estado end,
              motivo_estado = case when estado = 'rechazado' then null else motivo_estado end
        where usuario_id = $1`,
      [usuario.id, d.cedula, d.matricula],
    );
    return this.cuenta(usuario);
  }

  /** Sus consultorios (no la zona a domicilio, que tiene su propia sección). */
  @Get('medico/consultorios')
  @Roles('medico')
  async consultorios(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select mc.id as "medicoConsultorioId", co.nombre, co.direccion, co.ciudad, co.estado_region as "estadoRegion",
              st_y(co.ubicacion::geometry) as lat, st_x(co.ubicacion::geometry) as lng,
              mc.precio_consulta_usd::float8 as "precioUsd", mc.activo,
              (co.clinica_id is not null or exists (select 1 from medico_consultorio o
                                                     where o.consultorio_id = co.id and o.medico_id <> mc.medico_id)) as compartido,
              cl.nombre as clinica, mc.quitado_en is not null as quitado
         from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
         left join clinica cl on cl.id = co.clinica_id
        where mc.medico_id = $1 and co.modalidad = 'consultorio'
        order by mc.quitado_en nulls first, mc.activo desc, co.nombre`,
      [usuario.id],
    );
    return rows;
  }

  @Post('medico/consultorios')
  @Roles('medico')
  async crearConsultorio(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaConsultorio.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      await c.query(`select 1 from medico where usuario_id = $1 for update`, [usuario.id]);
      const { rows } = await c.query<{ n: number }>(
        `select count(*)::int as n from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
          where mc.medico_id = $1 and co.modalidad = 'consultorio'`,
        [usuario.id],
      );
      if (rows[0].n >= MAXIMO_CONSULTORIOS) {
        throw new ErrorNegocio('demasiados_consultorios', `Puedes tener hasta ${MAXIMO_CONSULTORIOS} consultorios.`);
      }
      const { rows: nuevo } = await c.query<{ id: string }>(
        `insert into consultorio (nombre, direccion, ciudad, estado_region, ubicacion)
         values ($1, $2, $3, $4, st_makepoint($5, $6)::geography) returning id`,
        [d.nombre, d.direccion, d.ciudad, d.estadoRegion || null, d.lng, d.lat],
      );
      await c.query(`insert into medico_consultorio (medico_id, consultorio_id, precio_consulta_usd) values ($1, $2, $3)`, [
        usuario.id,
        nuevo[0].id,
        d.precioUsd,
      ]);
    });
    return this.consultorios(usuario);
  }

  /**
   * Cambia un consultorio suyo. Si lo comparte con otros profesionales o es la sede de una clínica,
   * solo cambia lo suyo (precio y si atiende ahí): el lugar lo corrige el equipo de Sanu.
   * Desactivarlo deja de ofrecer horas ahí, pero conserva las citas ya reservadas.
   */
  @Put('medico/consultorios/:id')
  @Roles('medico')
  async cambiarConsultorio(
    @Usuario() usuario: UsuarioSesion,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() cuerpo: unknown,
  ) {
    const d = esquemaCambioConsultorio.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const { rows } = await c.query<{ consultorio_id: string; compartido: boolean; quitado: boolean }>(
        `select co.id as consultorio_id, mc.quitado_en is not null as quitado,
                (co.clinica_id is not null or exists (select 1 from medico_consultorio o
                                                       where o.consultorio_id = co.id and o.medico_id <> mc.medico_id)) as compartido
           from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
          where mc.id = $1 and mc.medico_id = $2 and co.modalidad = 'consultorio'
          for update of mc`,
        [id, usuario.id],
      );
      if (!rows[0]) throw new ErrorNegocio('consultorio_no_encontrado', 'No encontramos ese consultorio.', HttpStatus.NOT_FOUND);
      if (rows[0].quitado && d.activo) {
        throw new ErrorNegocio(
          'quitado_de_sede',
          'La clínica te quitó de esta sede. Para volver a atender ahí, pídele que te invite de nuevo.',
          HttpStatus.CONFLICT,
        );
      }
      await c.query(`update medico_consultorio set precio_consulta_usd = $2, activo = $3 where id = $1`, [id, d.precioUsd, d.activo]);
      if (!rows[0].compartido) {
        await c.query(
          `update consultorio set nombre = $2, direccion = $3, ciudad = $4, estado_region = $5, ubicacion = st_makepoint($6, $7)::geography
            where id = $1`,
          [rows[0].consultorio_id, d.nombre, d.direccion, d.ciudad, d.estadoRegion || null, d.lng, d.lat],
        );
      }
    });
    return this.consultorios(usuario);
  }

  private async exigirSinAprobar(medicoId: string) {
    const { rows } = await this.base.pool.query<{ estado: string }>(`select estado from medico where usuario_id = $1`, [medicoId]);
    if (rows[0]?.estado === 'aprobado' || rows[0]?.estado === 'suspendido') {
      throw new ErrorNegocio(
        'registro_revisado',
        'Tu registro ya fue revisado. Si necesitas corregir algo, escríbenos desde Contacto.',
        HttpStatus.CONFLICT,
      );
    }
  }
}
