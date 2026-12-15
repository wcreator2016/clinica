import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { Roles } from '../auth/auth.guard';
import { sqlHoyCaracas, sqlSuscripcionVigente } from '../comun/suscripcion';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';
import { sqlMedicoVisible } from '../directorio/directorio.controller';
import { sqlSolicitudVigente } from '../servicios/servicios';

const esquema = z.object({
  /** La zona del piloto: una ciudad, tal como figura en los consultorios. Sin ella, todo el país. */
  ciudad: z.string().trim().min(2).max(80).optional(),
  semanas: z.coerce.number().int().min(4).max(26).default(8),
});

/** Lunes (en Caracas) de la semana del instante `columna`. */
const semanaDe = (columna: string) => `date_trunc('week', ${columna} at time zone '${ZONA_HORARIA}')::date`;

/**
 * Métricas del piloto (docs/piloto.md, sección 5) para el equipo de Sanu. Solo cuentas: ningún dato de
 * pacientes ni de citas concretas. La semana empieza el lunes, en hora de Caracas.
 */
@Controller('admin/metricas')
@Roles('admin')
export class MetricasController {
  constructor(private readonly base: BaseDatos) {}

  @Get()
  async metricas(@Query() consulta: unknown) {
    const { ciudad, semanas } = esquema.parse(consulta);
    const c = ciudad ?? null;
    const desde = `(date_trunc('week', now() at time zone '${ZONA_HORARIA}')::date - ($2::int - 1) * 7)`;
    // Citas de la zona: por la ciudad del consultorio (también para las de domicilio).
    const citasZona = `from cita ci join medico_consultorio mc on mc.id = ci.medico_consultorio_id join consultorio co on co.id = mc.consultorio_id
                        where ($1::text is null or co.ciudad = $1)`;

    const [porSemana, finales, oferta, suscripciones, servicios, sinOferta, ciudades] = await Promise.all([
      this.base.pool.query(
        `with semanas as (select generate_series(${desde}, ${desde} + ($2::int - 1) * 7, interval '7 days')::date as semana),
              atendidas as (select ${semanaDe('ci.inicio')} as semana,
                                   count(*) filter (where ci.estado = 'atendida')::int as atendidas,
                                   count(*) filter (where ci.estado = 'no_asistio')::int as "noAsistio"
                              ${citasZona} and ci.inicio >= ${desde} group by 1),
              reservas as (select ${semanaDe('ci.creada_en')} as semana, count(*)::int as reservas
                             ${citasZona} and ci.creada_en >= ${desde} group by 1),
              busquedas as (select ${semanaDe('b.creado_en')} as semana, count(*)::int as busquedas,
                                   count(*) filter (where b.con_hora = 0)::int as "sinDisponibilidad"
                              from busqueda b where ($1::text is null or b.ciudad = $1) and b.creado_en >= ${desde} group by 1)
         select to_char(s.semana, 'YYYY-MM-DD') as semana, coalesce(a.atendidas, 0) as atendidas, coalesce(a."noAsistio", 0) as "noAsistio",
                coalesce(r.reservas, 0) as reservas, coalesce(b.busquedas, 0) as busquedas,
                coalesce(b."sinDisponibilidad", 0) as "sinDisponibilidad"
           from semanas s left join atendidas a using (semana) left join reservas r using (semana) left join busquedas b using (semana)
          order by s.semana`,
        [c, semanas],
      ),
      // Cómo terminaron las citas que no se atendieron, y quién las cerró.
      this.base.pool.query(
        `select ci.estado::text as estado, coalesce(ci.actor_final::text, 'sistema') as actor, count(*)::int as n
           ${citasZona} and ci.inicio >= ${desde} and ci.estado in ('cancelada', 'rechazada', 'vencida', 'no_asistio')
          group by 1, 2 order by 3 desc`,
        [c, semanas],
      ),
      // Oferta: profesionales visibles y cuántos tienen horario publicado para las próximas 2 semanas.
      this.base.pool.query(
        `select count(distinct m.usuario_id)::int as visibles,
                count(distinct m.usuario_id) filter (where
                  exists (select 1 from horario h where h.medico_consultorio_id = mc.id)
                  or exists (select 1 from horario_fecha hf where hf.medico_consultorio_id = mc.id
                               and hf.fecha between ${sqlHoyCaracas()} and ${sqlHoyCaracas()} + 14))::int as "conHorario"
           from medico m
           join medico_consultorio mc on mc.medico_id = m.usuario_id and mc.activo
           join consultorio co on co.id = mc.consultorio_id
          where ${sqlMedicoVisible('m')} and ($1::text is null or co.ciudad = $1)`,
        [c],
      ),
      // Suscripciones: quién pagó alguna vez, quién renovó y a quién se le venció sin renovar.
      this.base.pool.query(
        `with pagos as (
           select pa.medico_id, count(*)::int as n
             from pago pa where pa.medico_id is not null and pa.concepto = 'suscripcion' and pa.anulado_en is null
              and ($1::text is null or exists (select 1 from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
                                                where mc.medico_id = pa.medico_id and co.ciudad = $1))
            group by 1)
         select count(*)::int as "conPago", count(*) filter (where n >= 2)::int as renovaron,
                count(*) filter (where not ${sqlSuscripcionVigente('medico_id', sqlHoyCaracas())})::int as vencidas
           from pagos`,
        [c],
      ),
      // Traslados y Técnica, por separado: respuesta, elección y cumplimiento.
      this.base.pool.query(
        `select s.linea::text as linea, count(*)::int as solicitudes,
                count(*) filter (where pr.primera is not null)::int as "conPresupuesto",
                round(percentile_cont(0.5) within group (order by extract(epoch from pr.primera - s.creado_en) / 3600)
                      filter (where pr.primera is not null)::numeric, 1)::float8 as "horasPrimeraRespuesta",
                count(*) filter (where pr.elegido)::int as asignadas,
                count(*) filter (where s.estado = 'cumplida')::int as cumplidas,
                count(*) filter (where s.estado = 'cancelada')::int as canceladas,
                count(*) filter (where s.estado = 'abierta' and not ${sqlSolicitudVigente('s')})::int as vencidas
           from solicitud s
           left join lateral (select min(p.creado_en) as primera, bool_or(p.estado = 'elegido') as elegido
                                from presupuesto p where p.solicitud_id = s.id) pr on true
          where s.creado_en >= ${desde} and ($1::text is null or s.ciudad = $1)
          group by 1 order by 1`,
        [c, semanas],
      ),
      // Dónde faltó oferta: lo más buscado sin ninguna hora libre en el período.
      this.base.pool.query(
        `select coalesce(pf.nombre, b.area, case when b.con_texto then 'Búsqueda por texto' else 'Cualquier profesional' end)
                  || case when b.modalidad = 'domicilio' then ' a domicilio' else '' end as que,
                coalesce(b.ciudad, 'Todo el país') as donde, count(*)::int as n
           from busqueda b left join profesion pf on pf.slug = b.profesion
          where b.con_hora = 0 and ($1::text is null or b.ciudad = $1) and b.creado_en >= ${desde}
          group by 1, 2 order by 3 desc limit 8`,
        [c, semanas],
      ),
      this.base.pool.query(
        `select co.ciudad as ciudad, count(distinct mc.medico_id)::int as n
           from consultorio co join medico_consultorio mc on mc.consultorio_id = co.id and mc.activo
          where co.ciudad is not null group by 1 order by 2 desc, 1 limit 40`,
      ),
    ]);

    return {
      ciudad: c,
      semanas: porSemana.rows,
      cierres: finales.rows,
      oferta: oferta.rows[0],
      suscripciones: suscripciones.rows[0],
      servicios: servicios.rows,
      sinOferta: sinOferta.rows,
      ciudades: ciudades.rows,
    };
  }
}
