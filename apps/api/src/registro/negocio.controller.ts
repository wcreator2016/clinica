import { Body, Controller, Get, HttpStatus, Param, ParseUUIDPipe, Post, Put, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { Almacen } from '../comun/almacen';
import { ErrorNegocio } from '../comun/errores';
import { limpiarJpeg } from '../comun/jpeg';
import { sqlHoyCaracas, sqlNegocioVigente } from '../comun/suscripcion';
import { BaseDatos } from '../db/db.module';
import { esProveedor, esquemaFicha, esquemaLugar, esquemaZona, normalizarRif, sincronizarFicha, type TipoNegocio } from './negocios';

/** Sedes que puede tener una clínica. */
const MAXIMO_SEDES = 20;

const esquemaSede = esquemaLugar.extend({ nombre: z.string().trim().min(2, 'Escribe el nombre de la sede.').max(120) });
const esquemaRif = z.object({
  rif: z
    .string()
    .trim()
    .transform(normalizarRif)
    .pipe(z.string().regex(/^[JGVEPC]-\d{8}-\d$/, 'Escribe el RIF completo, por ejemplo J-12345678-9.')),
});

export interface CuentaNegocio {
  tipo: TipoNegocio;
  estado: 'pendiente' | 'aprobado' | 'rechazado' | 'suspendido';
  motivo: string | null;
  rif: string;
  documento: boolean;
  revisadoEn: string | null;
  pruebaHasta: string | null;
  pagadoHasta: string | null;
  /** Su ficha sale hoy en el directorio (aprobado y al día). */
  visible: boolean;
  ficha: {
    slug: string;
    nombre: string;
    descripcion: string | null;
    telefono: string | null;
    whatsapp: string | null;
    horario: string | null;
    direccion: string | null;
    ciudad: string | null;
    estadoRegion: string | null;
    lat: number | null;
    lng: number | null;
  };
  /** Solo clínicas: cuántas sedes tiene. */
  sedes: number;
  /** Solo proveedores (Traslados y Técnica): la zona que cubren. */
  zona: { ciudad: string; lat: number; lng: number; radioKm: number } | null;
}

/**
 * La cuenta de un negocio (Sanu Clínica, Farma o Lab): su estado de revisión, su ficha pública,
 * el documento con el que se verifica y, si es una clínica, sus sedes.
 */
@Controller('negocio')
@Roles('negocio')
export class NegocioController {
  constructor(
    private readonly base: BaseDatos,
    private readonly almacen: Almacen,
  ) {}

  @Get('cuenta')
  async cuenta(@Usuario() usuario: UsuarioSesion): Promise<CuentaNegocio> {
    const { rows } = await this.base.pool.query<CuentaNegocio>(
      `select n.tipo, n.estado, n.motivo_estado as motivo, n.rif, n.documento is not null as documento,
              n.revisado_en as "revisadoEn", to_char(n.prueba_hasta, 'YYYY-MM-DD') as "pruebaHasta",
              (select to_char(max(pa.periodo_hasta), 'YYYY-MM-DD') from pago pa
                where pa.negocio_id = n.usuario_id and pa.concepto = 'suscripcion' and pa.anulado_en is null) as "pagadoHasta",
              (n.estado = 'aprobado' and ${sqlNegocioVigente('n.usuario_id', sqlHoyCaracas())}) as visible,
              json_build_object(
                'slug', coalesce(cl.slug, e.slug, ''), 'nombre', coalesce(cl.nombre, e.nombre, pv.nombre),
                'descripcion', coalesce(cl.descripcion, e.descripcion, pv.descripcion),
                'telefono', coalesce(cl.telefono, e.telefono, pv.telefono),
                'whatsapp', coalesce(cl.whatsapp, e.whatsapp, pv.whatsapp), 'horario', e.horario,
                'direccion', e.direccion, 'ciudad', coalesce(e.ciudad, pv.ciudad), 'estadoRegion', e.estado_region,
                'lat', st_y(e.ubicacion::geometry), 'lng', st_x(e.ubicacion::geometry)) as ficha,
              (select count(*)::int from consultorio co where co.clinica_id = n.clinica_id) as sedes,
              case when pv.usuario_id is null then null else json_build_object(
                'ciudad', pv.ciudad, 'lat', st_y(pv.base::geometry), 'lng', st_x(pv.base::geometry), 'radioKm', pv.radio_km) end as zona
         from negocio n
         left join clinica cl on cl.id = n.clinica_id
         left join establecimiento e on e.id = n.establecimiento_id
         left join proveedor pv on pv.usuario_id = n.usuario_id
        where n.usuario_id = $1`,
      [usuario.id],
    );
    if (!rows[0]) throw new ErrorNegocio('negocio_no_encontrado', 'No encontramos tu negocio.', HttpStatus.NOT_FOUND);
    return rows[0];
  }

  /**
   * Cambia lo público de la ficha. El nombre solo se corrige mientras no esté aprobado: después,
   * cambiarlo confundiría a quien ya lo conoce (se pide por Contacto).
   */
  @Put('ficha')
  async ficha(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaFicha.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const n = await this.bloquear(c, usuario.id);
      const tabla = n.tipo === 'clinica' ? 'clinica' : esProveedor(n.tipo) ? 'proveedor' : 'establecimiento';
      const id = n.clinica_id ?? n.establecimiento_id ?? usuario.id;
      const clave = tabla === 'proveedor' ? 'usuario_id' : 'id';
      const { rows } = await c.query<{ nombre: string }>(`select nombre from ${tabla} where ${clave} = $1`, [id]);
      if (rows[0].nombre !== d.nombre && (n.estado === 'aprobado' || n.estado === 'suspendido')) {
        throw new ErrorNegocio(
          'nombre_revisado',
          'El nombre ya fue verificado. Si necesitas cambiarlo, escríbenos desde Contacto.',
          HttpStatus.CONFLICT,
        );
      }
      await c.query(
        `update ${tabla} set nombre = $2, descripcion = $3, telefono = $4, whatsapp = $5
                ${tabla === 'establecimiento' ? ', horario = $6' : ''}
          where ${clave} = $1`,
        tabla === 'establecimiento'
          ? [id, d.nombre, d.descripcion || null, d.telefono || null, d.whatsapp || null, d.horario || null]
          : [id, d.nombre, d.descripcion || null, d.telefono || null, d.whatsapp || null],
      );
    });
    return this.cuenta(usuario);
  }

  /** La zona que cubre un proveedor de Traslados o de Técnica. */
  @Put('zona')
  async zona(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaZona.parse(cuerpo);
    const { rowCount } = await this.base.pool.query(
      `update proveedor set ciudad = $2, base = st_makepoint($3, $4)::geography, radio_km = $5 where usuario_id = $1`,
      [usuario.id, d.ciudad, d.lng, d.lat, d.radioKm],
    );
    if (!rowCount) throw new ErrorNegocio('no_es_proveedor', 'Solo los proveedores de Traslados y Técnica tienen zona.', HttpStatus.CONFLICT);
    return this.cuenta(usuario);
  }

  /** Dónde está una farmacia o un laboratorio (una clínica tiene sedes). */
  @Put('ubicacion')
  async ubicacion(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaLugar.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const n = await this.bloquear(c, usuario.id);
      if (!n.establecimiento_id) {
        throw new ErrorNegocio('sin_local', 'Tu cuenta no tiene un local: una clínica indica sedes y un proveedor, su zona.', HttpStatus.CONFLICT);
      }
      await c.query(
        `update establecimiento set direccion = $2, ciudad = $3, estado_region = $4, ubicacion = st_makepoint($5, $6)::geography
          where id = $1`,
        [n.establecimiento_id, d.direccion, d.ciudad, d.estadoRegion || null, d.lng, d.lat],
      );
    });
    return this.cuenta(usuario);
  }

  /** Corrige el RIF mientras el negocio no esté aprobado. Si estaba rechazado, vuelve a revisión. */
  @Put('rif')
  async rif(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const { rif } = esquemaRif.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const n = await this.bloquear(c, usuario.id);
      this.exigirSinAprobar(n.estado);
      await c.query(
        `update negocio set rif = $2,
                estado = case when estado = 'rechazado' then 'pendiente'::estado_alta else estado end,
                motivo_estado = case when estado = 'rechazado' then null else motivo_estado end
          where usuario_id = $1`,
        [usuario.id, rif],
      );
      await sincronizarFicha(c, usuario.id);
    });
    return this.cuenta(usuario);
  }

  /**
   * Foto del RIF o del permiso sanitario, en JPEG. Se guarda sin metadatos en el almacén privado.
   * Si el negocio estaba rechazado, subir otra lo devuelve a revisión.
   */
  @Put('documento')
  async documento(@Usuario() usuario: UsuarioSesion, @Req() peticion: FastifyRequest, @Body() cuerpo: unknown) {
    if (peticion.headers['content-type'] !== 'image/jpeg' || !Buffer.isBuffer(cuerpo)) {
      throw new ErrorNegocio('documento_invalido', 'El documento debe enviarse como imagen JPEG.', HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }
    const limpio = limpiarJpeg(cuerpo);
    if (!limpio) throw new ErrorNegocio('documento_invalido', 'No pudimos leer la imagen. Prueba con otra foto.', HttpStatus.BAD_REQUEST);
    const nombre = await this.almacen.guardarPrivado(limpio);
    let anterior: string | null = null;
    try {
      await this.base.transaccion(async (c) => {
        const n = await this.bloquear(c, usuario.id);
        this.exigirSinAprobar(n.estado);
        anterior = n.documento;
        await c.query(
          `update negocio set documento = $2,
                  estado = case when estado = 'rechazado' then 'pendiente'::estado_alta else estado end,
                  motivo_estado = case when estado = 'rechazado' then null else motivo_estado end
            where usuario_id = $1`,
          [usuario.id, nombre],
        );
        await sincronizarFicha(c, usuario.id);
      });
    } catch (error) {
      await this.almacen.borrarPrivado(nombre);
      throw error;
    }
    if (anterior) await this.almacen.borrarPrivado(anterior);
    return this.cuenta(usuario);
  }

  /** Sedes de la clínica. */
  @Get('sedes')
  async sedes(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select co.id, co.nombre, co.direccion, co.ciudad, co.estado_region as "estadoRegion",
              st_y(co.ubicacion::geometry) as lat, st_x(co.ubicacion::geometry) as lng,
              (select count(distinct mc.medico_id)::int from medico_consultorio mc where mc.consultorio_id = co.id and mc.activo) as medicos
         from negocio n join consultorio co on co.clinica_id = n.clinica_id
        where n.usuario_id = $1
        order by co.nombre`,
      [usuario.id],
    );
    return rows;
  }

  @Post('sedes')
  async crearSede(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaSede.parse(cuerpo);
    await this.base.transaccion(async (c) => {
      const n = await this.bloquear(c, usuario.id);
      if (!n.clinica_id) throw new ErrorNegocio('no_es_clinica', 'Solo una clínica tiene sedes.', HttpStatus.CONFLICT);
      const { rows } = await c.query<{ n: number }>(`select count(*)::int as n from consultorio where clinica_id = $1`, [n.clinica_id]);
      if (rows[0].n >= MAXIMO_SEDES) throw new ErrorNegocio('demasiadas_sedes', `Una clínica puede tener hasta ${MAXIMO_SEDES} sedes.`);
      await c.query(
        `insert into consultorio (nombre, direccion, ciudad, estado_region, ubicacion, clinica_id)
         values ($1, $2, $3, $4, st_makepoint($5, $6)::geography, $7)`,
        [d.nombre, d.direccion, d.ciudad, d.estadoRegion || null, d.lng, d.lat, n.clinica_id],
      );
    });
    return this.sedes(usuario);
  }

  @Put('sedes/:id')
  async cambiarSede(@Usuario() usuario: UsuarioSesion, @Param('id', new ParseUUIDPipe()) id: string, @Body() cuerpo: unknown) {
    const d = esquemaSede.parse(cuerpo);
    const { rowCount } = await this.base.pool.query(
      `update consultorio co
          set nombre = $3, direccion = $4, ciudad = $5, estado_region = $6, ubicacion = st_makepoint($7, $8)::geography
         from negocio n
        where co.id = $1 and n.usuario_id = $2 and co.clinica_id = n.clinica_id`,
      [id, usuario.id, d.nombre, d.direccion, d.ciudad, d.estadoRegion || null, d.lng, d.lat],
    );
    if (!rowCount) throw new ErrorNegocio('sede_no_encontrada', 'No encontramos esa sede.', HttpStatus.NOT_FOUND);
    return this.sedes(usuario);
  }

  private async bloquear(c: PoolClient, usuarioId: string) {
    const { rows } = await c.query<{
      tipo: TipoNegocio;
      estado: string;
      clinica_id: string | null;
      establecimiento_id: string | null;
      documento: string | null;
    }>(`select tipo, estado, clinica_id, establecimiento_id, documento from negocio where usuario_id = $1 for update`, [usuarioId]);
    if (!rows[0]) throw new ErrorNegocio('negocio_no_encontrado', 'No encontramos tu negocio.', HttpStatus.NOT_FOUND);
    return rows[0];
  }

  private exigirSinAprobar(estado: string) {
    if (estado === 'aprobado' || estado === 'suspendido') {
      throw new ErrorNegocio(
        'registro_revisado',
        'Tu negocio ya fue revisado. Si necesitas corregir algo, escríbenos desde Contacto.',
        HttpStatus.CONFLICT,
      );
    }
  }
}
