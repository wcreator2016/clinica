import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { Publica, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';

const esquemaBusqueda = z.object({
  q: z.string().trim().max(100).optional(),
  especialidad: z.uuid().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

/**
 * Directorio público: solo médicos aprobados con la suscripción vigente
 * (4.2: al vencer la suscripción dejan de aparecer).
 */
@Controller()
export class DirectorioController {
  constructor(private readonly base: BaseDatos) {}

  @Publica()
  @Get('especialidades')
  async especialidades() {
    const { rows } = await this.base.pool.query(`select id, nombre from especialidad order by nombre`);
    return rows;
  }

  @Publica()
  @Get('medicos')
  async medicos(@Query() consulta: unknown) {
    const { q, especialidad, lat, lng } = esquemaBusqueda.parse(consulta);
    const conUbicacion = lat !== undefined && lng !== undefined;
    const { rows } = await this.base.pool.query(
      `select mc.id as "medicoConsultorioId", u.id as "medicoId", u.nombre,
              co.id as "consultorioId", co.nombre as "consultorioNombre", co.direccion,
              st_y(co.ubicacion::geometry) as lat, st_x(co.ubicacion::geometry) as lng,
              ${conUbicacion ? `round(st_distance(co.ubicacion, st_makepoint($4, $3)::geography))::int` : 'null::int'} as "distanciaMetros",
              coalesce((select array_agg(e.nombre order by e.nombre)
                          from medico_especialidad me join especialidad e on e.id = me.especialidad_id
                         where me.medico_id = u.id), '{}') as especialidades
         from medico m
         join usuario u on u.id = m.usuario_id
         join medico_consultorio mc on mc.medico_id = m.usuario_id and mc.activo
         join consultorio co on co.id = mc.consultorio_id
        where m.estado = 'aprobado'
          and exists (select 1 from pago pa
                       where pa.medico_id = m.usuario_id and pa.concepto = 'suscripcion' and pa.anulado_en is null
                         and (now() at time zone '${ZONA_HORARIA}')::date between pa.periodo_desde and pa.periodo_hasta)
          and ($1::text is null or u.nombre ilike '%' || $1 || '%'
               or exists (select 1 from medico_especialidad me join especialidad e on e.id = me.especialidad_id
                           where me.medico_id = u.id and e.nombre ilike '%' || $1 || '%'))
          and ($2::uuid is null or exists (select 1 from medico_especialidad me
                                            where me.medico_id = u.id and me.especialidad_id = $2))
        order by ${conUbicacion ? '"distanciaMetros",' : ''} u.nombre
        limit 50`,
      conUbicacion ? [q ?? null, especialidad ?? null, lat, lng] : [q ?? null, especialidad ?? null],
    );
    return rows;
  }

  /** Bandeja de avisos: la fuente de verdad en las tres plataformas (4.4). */
  @Get('avisos')
  async avisos(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(
      `select id, tipo, destino, cita_id as "citaId", titulo, cuerpo, creado_en as "creadoEn", leido_en as "leidoEn"
         from aviso where usuario_id = $1 order by creado_en desc limit 100`,
      [usuario.id],
    );
    return rows;
  }

  @Post('avisos/:id/leido')
  @HttpCode(204)
  async marcarLeido(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string) {
    await this.base.pool.query(
      `update aviso set leido_en = coalesce(leido_en, now()) where id = $1 and usuario_id = $2`,
      [id, usuario.id],
    );
  }
}
