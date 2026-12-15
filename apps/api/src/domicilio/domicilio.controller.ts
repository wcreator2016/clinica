import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { ErrorNegocio } from '../comun/errores';
import { BaseDatos } from '../db/db.module';

/** Máximo de direcciones guardadas por paciente. */
const MAXIMO_DIRECCIONES = 10;

const texto = (min: number, max: number, mensaje: string) => z.string().trim().min(min, mensaje).max(max);

const esquemaDireccion = z.object({
  nombre: texto(1, 40, 'Ponle un nombre, por ejemplo «Casa».'),
  direccion: texto(5, 200, 'Escribe la dirección.'),
  referencia: texto(3, 200, 'Escribe un punto de referencia para encontrar la casa.'),
  ciudad: z.string().trim().max(80).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/** Radios de la zona de cobertura que se ofrecen, en km. */
export const RADIOS_KM = [3, 5, 10, 15, 20, 30, 50] as const;
/** Márgenes de traslado que se ofrecen, en minutos. */
export const MARGENES_MINUTOS = [0, 15, 30, 45, 60, 90] as const;

const esquemaDomicilio = z.object({
  activo: z.boolean(),
  ciudad: texto(2, 80, 'Escribe la ciudad donde atiendes.'),
  estadoRegion: z.string().trim().max(80).optional(),
  /** Centro de la zona: desde aquí se mide el radio. */
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radioKm: z.number().int().refine((r) => (RADIOS_KM as readonly number[]).includes(r), 'Elige un radio de la lista.'),
  margenMinutos: z
    .number()
    .int()
    .refine((m) => (MARGENES_MINUTOS as readonly number[]).includes(m), 'Elige un margen de la lista.'),
  precioUsd: z.number().positive('El precio debe ser mayor que cero.').max(10000).nullable(),
});

const SELECT_DIRECCION = `
  select id, nombre, direccion, referencia, ciudad,
         st_y(ubicacion::geometry) as lat, st_x(ubicacion::geometry) as lng
    from direccion_paciente`;

/**
 * Atención a domicilio (propuesta v3, sección 5): las direcciones del paciente y la zona de
 * cobertura del profesional. La zona es un consultorio con `modalidad = 'domicilio'`, así que
 * horarios, reservas y agenda funcionan igual que en un consultorio.
 */
@Controller()
export class DomicilioController {
  constructor(private readonly base: BaseDatos) {}

  // -------------------------------------------------------------------------
  // Direcciones del paciente
  // -------------------------------------------------------------------------
  @Get('direcciones')
  @Roles('paciente')
  async direcciones(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(`${SELECT_DIRECCION} where paciente_id = $1 order by creada_en`, [usuario.id]);
    return rows;
  }

  @Post('direcciones')
  @Roles('paciente')
  async agregarDireccion(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaDireccion.parse(cuerpo);
    return this.base.transaccion(async (c) => {
      // Bloquear al paciente para que dos altas a la vez no pasen del máximo.
      await c.query(`select 1 from paciente where usuario_id = $1 for update`, [usuario.id]);
      const { rows: cuenta } = await c.query<{ n: number }>(
        `select count(*)::int as n from direccion_paciente where paciente_id = $1`,
        [usuario.id],
      );
      if (cuenta[0].n >= MAXIMO_DIRECCIONES) {
        throw new ErrorNegocio('demasiadas_direcciones', `Puedes guardar hasta ${MAXIMO_DIRECCIONES} direcciones.`);
      }
      const { rows } = await c.query<{ id: string }>(
        `insert into direccion_paciente (paciente_id, nombre, direccion, referencia, ciudad, ubicacion)
         values ($1, $2, $3, $4, $5, st_makepoint($6, $7)::geography) returning id`,
        [usuario.id, d.nombre, d.direccion, d.referencia, d.ciudad || null, d.lng, d.lat],
      );
      // Si el paciente no dijo en qué ciudad vive, la de su dirección es la mejor pista.
      if (d.ciudad) {
        await c.query(`update paciente set ciudad = $2 where usuario_id = $1 and nullif(trim(ciudad), '') is null`, [usuario.id, d.ciudad]);
      }
      const { rows: nueva } = await c.query(`${SELECT_DIRECCION} where id = $1`, [rows[0].id]);
      return nueva[0];
    });
  }

  @Put('direcciones/:id')
  @Roles('paciente')
  async editarDireccion(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown) {
    const d = esquemaDireccion.parse(cuerpo);
    // Las citas ya reservadas conservan su copia de la dirección: editarla no las cambia.
    const { rowCount } = await this.base.pool.query(
      `update direccion_paciente
          set nombre = $3, direccion = $4, referencia = $5, ciudad = $6, ubicacion = st_makepoint($7, $8)::geography
        where id = $1 and paciente_id = $2`,
      [id, usuario.id, d.nombre, d.direccion, d.referencia, d.ciudad || null, d.lng, d.lat],
    );
    if (!rowCount) throw direccionNoEncontrada();
    const { rows } = await this.base.pool.query(`${SELECT_DIRECCION} where id = $1`, [id]);
    return rows[0];
  }

  @Delete('direcciones/:id')
  @Roles('paciente')
  @HttpCode(204)
  async quitarDireccion(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string) {
    const { rowCount } = await this.base.pool.query(`delete from direccion_paciente where id = $1 and paciente_id = $2`, [
      id,
      usuario.id,
    ]);
    if (!rowCount) throw direccionNoEncontrada();
  }

  // -------------------------------------------------------------------------
  // Zona de cobertura del profesional
  // -------------------------------------------------------------------------
  /** Su servicio a domicilio, o `null` si todavía no lo ha configurado. */
  @Get('medico/domicilio')
  @Roles('medico')
  async miDomicilio(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select mc.id as "medicoConsultorioId", mc.activo, co.ciudad, co.estado_region as "estadoRegion",
              st_y(co.ubicacion::geometry) as lat, st_x(co.ubicacion::geometry) as lng,
              co.radio_km as "radioKm", mc.margen_minutos as "margenMinutos", mc.precio_consulta_usd::float8 as "precioUsd"
         from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
        where mc.medico_id = $1 and co.modalidad = 'domicilio'
        limit 1`,
      [usuario.id],
    );
    return { zona: rows[0] ?? null, radiosKm: RADIOS_KM, margenesMinutos: MARGENES_MINUTOS };
  }

  /** Crea o cambia su zona. Desactivarla esconde el servicio, pero conserva sus citas. */
  @Put('medico/domicilio')
  @Roles('medico')
  async guardarDomicilio(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaDomicilio.parse(cuerpo);
    const direccion = `A domicilio en ${d.ciudad}, hasta ${d.radioKm} km`;
    await this.base.transaccion(async (c) => {
      // Bloquear al profesional para no crear dos zonas con dos peticiones a la vez.
      await c.query(`select 1 from medico where usuario_id = $1 for update`, [usuario.id]);
      const { rows } = await c.query<{ mc_id: string; consultorio_id: string }>(
        `select mc.id as mc_id, co.id as consultorio_id
           from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
          where mc.medico_id = $1 and co.modalidad = 'domicilio'
          limit 1`,
        [usuario.id],
      );
      if (rows[0]) {
        await c.query(
          `update consultorio set direccion = $2, ciudad = $3, estado_region = $4, ubicacion = st_makepoint($5, $6)::geography, radio_km = $7
            where id = $1`,
          [rows[0].consultorio_id, direccion, d.ciudad, d.estadoRegion || null, d.lng, d.lat, d.radioKm],
        );
        await c.query(`update medico_consultorio set activo = $2, margen_minutos = $3, precio_consulta_usd = $4 where id = $1`, [
          rows[0].mc_id,
          d.activo,
          d.margenMinutos,
          d.precioUsd,
        ]);
      } else {
        const { rows: nuevo } = await c.query<{ id: string }>(
          `insert into consultorio (nombre, direccion, ciudad, estado_region, ubicacion, modalidad, radio_km)
           values ('A domicilio', $1, $2, $3, st_makepoint($4, $5)::geography, 'domicilio', $6) returning id`,
          [direccion, d.ciudad, d.estadoRegion || null, d.lng, d.lat, d.radioKm],
        );
        await c.query(
          `insert into medico_consultorio (medico_id, consultorio_id, activo, margen_minutos, precio_consulta_usd)
           values ($1, $2, $3, $4, $5)`,
          [usuario.id, nuevo[0].id, d.activo, d.margenMinutos, d.precioUsd],
        );
      }
    });
    return this.miDomicilio(usuario);
  }
}

function direccionNoEncontrada() {
  return new ErrorNegocio('direccion_no_encontrada', 'No encontramos esa dirección.', HttpStatus.NOT_FOUND);
}
