import { HttpStatus, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';
import { ErrorNegocio, PG_EXCLUSION, codigoPg } from '../comun/errores';
import { conIdempotencia, Resultado } from '../comun/idempotencia';
import { crearAviso, fechaHora } from './avisos';
import { completarCiudadPaciente } from './ciudad-paciente';
import { liberarCaducadasQueSolapan } from './vencimientos';
import { sqlHoyCaracas, sqlSuscripcionVigente } from '../comun/suscripcion';

const HORA = 60 * 60 * 1000;
/** Máximo de citas activas por paciente (decisión 2 de la sección 10). */
export const MAXIMO_CITAS_ACTIVAS = 3;

export const esquemaReserva = z.object({
  medicoConsultorioId: z.uuid('Consultorio no válido.'),
  inicio: z.iso.datetime({ offset: true, message: 'Hora no válida.' }),
  motivoConsulta: z.string().trim().max(500).optional(),
  /** A domicilio: una de las direcciones guardadas del paciente. */
  direccionId: z.uuid('Dirección no válida.').optional(),
  /** Reprogramar: la cita propia, con el mismo profesional, que esta sustituye. O cambian las dos cosas o ninguna. */
  reemplaza: z.uuid('Cita no válida.').optional(),
});

export const esquemaCancelacion = z.object({
  motivo: z.string().trim().max(300).optional(),
});

export const esquemaDisponibilidad = z.object({
  desde: z.iso.date().optional(),
  dias: z.coerce.number().int().min(1).max(14).default(7),
});

export interface CitaRespuesta {
  id: string;
  estado: string;
  tipo: 'automatica' | 'flexible';
  inicio: string;
  fin: string;
  venceEn: string | null;
  medicoConsultorioId: string;
  version: number;
}

/**
 * Condición SQL: la ocupación de la cita `ci` sigue vigente en el instante `$ahora`. Una cita que
 * conserva su hora mientras el paciente decide un cambio sigue vigente aunque la propuesta venza.
 */
const sqlCitaVigente = (ci: string, ahora: string) => `
  not (${ci}.estado = 'pendiente' and ${ci}.vence_en <= ${ahora})
  and not (${ci}.estado = 'cambio_propuesto' and exists (
    select 1 from cambio_cita cc
     where cc.cita_id = ${ci}.id and cc.estado = 'pendiente' and cc.vence_en <= ${ahora} and not cc.conserva_original))`;

/** Condición SQL: la hora apartada por la propuesta `cx` sigue vigente en el instante `$ahora`. */
const sqlApartadoVigente = (cx: string, ahora: string) => `(${cx}.estado = 'pendiente' and ${cx}.vence_en > ${ahora})`;

/**
 * Condición SQL: un turno del médico choca con el tiempo de traslado de otra cita suya vigente.
 * - Una visita a domicilio necesita `margen` minutos libres antes, para llegar desde el consultorio
 *   o desde lo que el médico tenga bloqueado. Si lo anterior es otra visita, esa ya ocupa su margen.
 * - Una cita en consultorio no puede terminar a menos del margen de una visita a domicilio ya
 *   reservada: hace falta ese tiempo para llegar a la casa.
 * El margen después de una visita ya va en su propia ocupación de la agenda.
 */
export const sqlChocaTraslado = (p: {
  medico: string;
  inicio: string;
  fin: string;
  modalidad: string;
  margen: string;
  ahora: string;
  /** Una cita que no cuenta (la que se está cambiando). */
  excluirCita?: string;
}) => `exists (
  select 1 from ocupacion_agenda o
    left join cita ci on ci.id = o.cita_id
    left join cambio_cita cx on cx.id = o.cambio_id
    left join medico_consultorio omc on omc.id = coalesce(cx.medico_consultorio_propuesto_id, ci.medico_consultorio_id)
    left join consultorio oco on oco.id = omc.consultorio_id
   where o.medico_id = ${p.medico}
     ${p.excluirCita ? `and (${p.excluirCita} is null or coalesce(o.cita_id, cx.cita_id) is distinct from ${p.excluirCita})` : ''}
     and (o.bloqueo_id is not null
          or (o.cita_id is not null and ${sqlCitaVigente('ci', p.ahora)})
          or (o.cambio_id is not null and ${sqlApartadoVigente('cx', p.ahora)}))
     and ((${p.modalidad} = 'domicilio' and oco.modalidad is distinct from 'domicilio'
           and o.intervalo && tstzrange(${p.inicio} - make_interval(mins => ${p.margen}), ${p.inicio}, '[)'))
       or (${p.modalidad} = 'consultorio' and oco.modalidad = 'domicilio'
           and lower(o.intervalo) >= ${p.fin} and lower(o.intervalo) < ${p.fin} + make_interval(mins => omc.margen_minutos))))`;

/**
 * Comprueba, ya dentro de la transacción, que el turno deja tiempo de traslado (ver `sqlChocaTraslado`).
 * Bloquea antes al médico: dos reservas suyas a la vez se comprueban una detrás de otra, porque esta
 * regla no la puede vigilar la restricción de la agenda.
 */
export async function exigirTiempoDeTraslado(
  c: PoolClient,
  turno: { medicoId: string; fin: Date; modalidad: 'consultorio' | 'domicilio'; margenMinutos: number },
  inicio: Date,
  excluirCita: string | null = null,
) {
  await c.query(`select 1 from medico where usuario_id = $1 for update`, [turno.medicoId]);
  const { rows } = await c.query<{ choca: boolean }>(
    `select ${sqlChocaTraslado({
      medico: '$1',
      inicio: '$2::timestamptz',
      fin: '$3::timestamptz',
      modalidad: '$4::text',
      margen: '$5::int',
      ahora: 'clock_timestamp()',
      excluirCita: '$6::uuid',
    })} as choca`,
    [turno.medicoId, inicio, turno.fin, turno.modalidad, turno.margenMinutos, excluirCita],
  );
  if (rows[0].choca) {
    throw new ErrorNegocio(
      'sin_tiempo_traslado',
      turno.modalidad === 'domicilio'
        ? 'A esa hora no da tiempo de llegar a la casa desde la cita anterior. Elige otra hora, por favor.'
        : 'A esa hora no da tiempo de llegar a la visita a domicilio siguiente. Elige otra hora, por favor.',
    );
  }
}

/**
 * Horas flexibles (las confirma el médico, que puede aceptarlas, declinarlas o proponer otra hora).
 * Apagadas por defecto; se encienden con CITAS_FLEXIBLES=activas.
 */
export const flexiblesActivas = () => process.env.CITAS_FLEXIBLES === 'activas';

@Injectable()
export class CitasService {
  constructor(private readonly base: BaseDatos) {}

  /**
   * Reservar (hora automática → confirmada) o solicitar (hora flexible →
   * pendiente). Reglas: 10.1 y 10.4.
   */
  reservar(
    pacienteId: string,
    clave: string,
    datos: z.infer<typeof esquemaReserva>,
  ): Promise<Resultado<CitaRespuesta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, pacienteId, clave, 'reservar', datos, async () => {
        // 1. Bloquear al paciente: sus reservas simultáneas pasan de una en una (cupo).
        const paciente = await c.query(`select usuario_id from paciente where usuario_id = $1 for update`, [
          pacienteId,
        ]);
        if (paciente.rowCount === 0) {
          throw new ErrorNegocio('solo_pacientes', 'Solo los pacientes pueden pedir citas.', HttpStatus.FORBIDDEN);
        }

        // 2. La hora pedida debe ser un turno del horario de un médico disponible.
        const turno = await buscarTurno(c, datos.medicoConsultorioId, datos.inicio);
        const domicilio = turno.modalidad === 'domicilio' ? await direccionEnZona(c, pacienteId, datos) : null;
        if (turno.tipo === 'flexible' && !flexiblesActivas()) {
          throw new ErrorNegocio(
            'flexible_no_disponible',
            'Por ahora solo se reservan horas que se confirman al instante. Elige otra hora, por favor.',
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }

        // 3. Reloj de la base, leído tras los bloqueos.
        const ahora = await reloj(c);
        const inicio = new Date(datos.inicio);
        let venceEn: Date | null = null;
        if (turno.tipo === 'automatica') {
          if (inicio.getTime() < ahora.getTime() + HORA) {
            throw new ErrorNegocio(
              'antelacion_insuficiente',
              'Las horas de reserva inmediata se piden con al menos 1 hora de antelación.',
              HttpStatus.UNPROCESSABLE_ENTITY,
            );
          }
        } else {
          venceEn = new Date(Math.min(ahora.getTime() + 24 * HORA, inicio.getTime() - 2 * HORA));
          if (venceEn.getTime() < ahora.getTime() + HORA) {
            throw new ErrorNegocio(
              'antelacion_insuficiente',
              'Las horas que confirma el médico se piden con al menos 3 horas de antelación.',
              HttpStatus.UNPROCESSABLE_ENTITY,
            );
          }
        }

        // Si es un cambio de hora, la cita anterior se suelta antes de contar el cupo.
        const anterior = datos.reemplaza
          ? await this.liberarCita(c, pacienteId, datos.reemplaza, 'Cambiada de hora por el paciente')
          : null;
        if (anterior && anterior.medicoId !== turno.medicoId) {
          throw new ErrorNegocio('otro_profesional', 'Solo puedes cambiar la hora con el mismo profesional.', HttpStatus.UNPROCESSABLE_ENTITY);
        }

        // 4. Cupo de citas activas (10.4), con el paciente ya bloqueado.
        const activas = await contarActivas(c, pacienteId, ahora);
        if (activas >= MAXIMO_CITAS_ACTIVAS) {
          throw new ErrorNegocio(
            'limite_citas',
            `Ya tienes ${MAXIMO_CITAS_ACTIVAS} citas activas. Cancela una o espera a que pase para pedir otra.`,
          );
        }

        // 5. Vencimiento perezoso de lo que bloquea este intervalo (10.1), y tiempo de traslado
        //    entre el consultorio y las visitas a domicilio.
        await liberarCaducadasQueSolapan(c, turno.medicoId, inicio, turno.ocupaHasta);
        await exigirTiempoDeTraslado(c, turno, inicio);

        // 6. Crear la cita y ocupar la agenda. La restricción de exclusión decide quién gana.
        //    A domicilio, la ocupación incluye el margen de traslado tras la visita.
        const estado = turno.tipo === 'automatica' ? 'confirmada' : 'pendiente';
        const { rows } = await c.query<{ id: string; version: number }>(
          `insert into cita (paciente_id, medico_id, medico_consultorio_id, inicio, fin, tipo, estado, vence_en, motivo_consulta,
                             domicilio_direccion, domicilio_referencia, domicilio_ubicacion, familiar_id)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::geography, $13) returning id, version`,
          [
            pacienteId,
            turno.medicoId,
            datos.medicoConsultorioId,
            inicio,
            turno.fin,
            turno.tipo,
            estado,
            venceEn,
            datos.motivoConsulta || anterior?.motivoConsulta || null,
            domicilio?.direccion ?? null,
            domicilio?.referencia ?? null,
            domicilio?.ubicacion ?? null,
            anterior?.familiarId ?? null,
          ],
        );
        const cita = rows[0];
        // Si el paciente no dijo en qué ciudad vive, se toma la del lugar donde reserva (puede cambiarla en su perfil).
        await completarCiudadPaciente(c, pacienteId, datos.medicoConsultorioId);
        try {
          await c.query(
            `insert into ocupacion_agenda (medico_id, intervalo, cita_id) values ($1, tstzrange($2, $3, '[)'), $4)`,
            [turno.medicoId, inicio, turno.ocupaHasta, cita.id],
          );
        } catch (error) {
          if (codigoPg(error) === PG_EXCLUSION) {
            throw new ErrorNegocio('turno_ocupado', 'Esta hora acaba de ocuparse. Elige otra, por favor.');
          }
          throw error;
        }

        // 7. Avisos en la bandeja, en la misma transacción.
        const cuando = fechaHora(inicio);
        if (anterior && datos.reemplaza) {
          await crearAviso(c, {
            usuarioId: turno.medicoId,
            claveEvento: `cita:${datos.reemplaza}:cancelada`,
            tipo: 'cita',
            destino: 'cita',
            citaId: cita.id,
            titulo: 'Un paciente cambió su cita',
            cuerpo: `Pasó del ${fechaHora(anterior.desde)} al ${cuando}.`,
          });
        }
        if (estado === 'confirmada') {
          await crearAviso(c, {
            usuarioId: pacienteId,
            claveEvento: `cita:${cita.id}:v${cita.version}:confirmada`,
            tipo: 'cita',
            destino: 'cita',
            citaId: cita.id,
            versionCita: cita.version,
            titulo: 'Tu cita está confirmada',
            cuerpo: `${cuando} con ${turno.nombreMedico}.`,
          });
        } else {
          await crearAviso(c, {
            usuarioId: pacienteId,
            claveEvento: `cita:${cita.id}:solicitada`,
            tipo: 'cita',
            destino: 'cita',
            citaId: cita.id,
            titulo: 'Solicitud enviada',
            cuerpo: `Te avisaremos cuando ${turno.nombreMedico} confirme tu cita del ${cuando}.`,
          });
          await crearAviso(c, {
            usuarioId: turno.medicoId,
            claveEvento: `cita:${cita.id}:solicitud`,
            tipo: 'cita',
            destino: 'cita',
            citaId: cita.id,
            titulo: 'Nueva solicitud de cita',
            cuerpo: `Para el ${cuando}. Responde antes del ${fechaHora(venceEn as Date)}.`,
          });
        }

        return {
          estadoHttp: HttpStatus.CREATED,
          cuerpo: {
            id: cita.id,
            estado,
            tipo: turno.tipo,
            inicio: inicio.toISOString(),
            fin: turno.fin.toISOString(),
            venceEn: venceEn?.toISOString() ?? null,
            medicoConsultorioId: datos.medicoConsultorioId,
            version: cita.version,
          },
        };
      }),
    );
  }

  /**
   * Deja sin efecto una cita del paciente y libera su hora, dentro de la transacción de quien llama:
   * para cancelarla o para cambiarla por otra.
   */
  private async liberarCita(c: PoolClient, pacienteId: string, citaId: string, motivo: string) {
    // Orden de bloqueo único: cita, después su propuesta pendiente; luego el reloj.
    const { rows } = await c.query<{
      id: string;
      estado: string;
      paciente_id: string;
      medico_id: string;
      inicio: Date;
      familiar_id: string | null;
      motivo_consulta: string | null;
    }>(`select id, estado, paciente_id, medico_id, inicio, familiar_id, motivo_consulta from cita where id = $1 for update`, [citaId]);
    const cita = rows[0];
    if (!cita || cita.paciente_id !== pacienteId) {
      throw new ErrorNegocio('cita_no_encontrada', 'No encontramos esa cita.', HttpStatus.NOT_FOUND);
    }
    const { rows: cambios } = await c.query<{ id: string }>(
      `select id from cambio_cita where cita_id = $1 and estado = 'pendiente' for update`,
      [citaId],
    );
    const ahora = await reloj(c);

    if (!['pendiente', 'confirmada', 'cambio_propuesto'].includes(cita.estado)) {
      throw new ErrorNegocio('estado_no_permite', 'Esta cita ya no se puede cancelar.');
    }
    const { rows: ocupaciones } = await c.query<{ desde: Date }>(
      `select lower(intervalo) as desde from ocupacion_agenda where cita_id = $1`,
      [citaId],
    );
    const desde = ocupaciones[0]?.desde ?? cita.inicio;
    if (desde.getTime() - ahora.getTime() < 2 * HORA) {
      throw new ErrorNegocio(
        'fuera_de_plazo',
        'Ya no se puede cancelar esta cita: faltan menos de 2 horas.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    if (cambios[0]) {
      await c.query(`update cambio_cita set estado = 'retirado', respondido_en = $2 where id = $1`, [
        cambios[0].id,
        ahora,
      ]);
      await c.query(`delete from ocupacion_agenda where cambio_id = $1`, [cambios[0].id]);
    }
    await c.query(
      `update cita set estado = 'cancelada', actor_final = 'paciente', motivo_final = $2, actualizada_en = $3
        where id = $1`,
      [citaId, motivo, ahora],
    );
    await c.query(`delete from ocupacion_agenda where cita_id = $1`, [citaId]);
    return { medicoId: cita.medico_id, desde, familiarId: cita.familiar_id, motivoConsulta: cita.motivo_consulta };
  }

  /** El paciente cancela su cita, hasta 2 horas antes (4.1). */
  cancelarPorPaciente(
    pacienteId: string,
    citaId: string,
    clave: string,
    datos: z.infer<typeof esquemaCancelacion>,
  ): Promise<Resultado<{ id: string; estado: 'cancelada' }>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, pacienteId, clave, `cancelar:${citaId}`, datos, async () => {
        const { medicoId, desde } = await this.liberarCita(c, pacienteId, citaId, datos.motivo || 'Cancelada por el paciente');
        await crearAviso(c, {
          usuarioId: medicoId,
          claveEvento: `cita:${citaId}:cancelada`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          titulo: 'Un paciente canceló su cita',
          cuerpo: `La cita del ${fechaHora(desde)} quedó libre.`,
        });
        return { estadoHttp: HttpStatus.OK, cuerpo: { id: citaId, estado: 'cancelada' as const } };
      }),
    );
  }

  /** Citas del paciente, próximas primero. */
  async misCitas(pacienteId: string) {
    const { rows } = await this.base.pool.query(
      `select ci.id, ci.estado, ci.tipo, ci.inicio, ci.fin, ci.vence_en as "venceEn", ci.version,
              ci.motivo_consulta as "motivoConsulta", ci.motivo_final as "motivoFinal",
              ci.medico_id as "medicoId", ci.medico_consultorio_id as "medicoConsultorioId",
              u.nombre as "medicoNombre", co.nombre as "consultorioNombre", co.direccion as "consultorioDireccion",
              co.modalidad, ci.domicilio_direccion as "domicilioDireccion", ci.domicilio_referencia as "domicilioReferencia",
              st_y(co.ubicacion::geometry) as lat, st_x(co.ubicacion::geometry) as lng,
              cc.inicio_propuesto as "inicioPropuesto", cc.fin_propuesto as "finPropuesto",
              cc.vence_en as "propuestaVenceEn", cc.motivo as "motivoPropuesta", cc.conserva_original as "conservaHora",
              cop.nombre as "consultorioPropuesto", cop.direccion as "direccionPropuesta"
         from cita ci
         join usuario u on u.id = ci.medico_id
         join medico_consultorio mc on mc.id = ci.medico_consultorio_id
         join consultorio co on co.id = mc.consultorio_id
         left join cambio_cita cc on cc.cita_id = ci.id and cc.estado = 'pendiente'
         left join medico_consultorio mcp on mcp.id = cc.medico_consultorio_propuesto_id
         left join consultorio cop on cop.id = mcp.consultorio_id
        where ci.paciente_id = $1
        order by (ci.estado in ('pendiente', 'confirmada', 'cambio_propuesto')) desc, ci.inicio
        limit 100`,
      [pacienteId],
    );
    return rows;
  }

  /**
   * Turnos libres de un médico en un consultorio (10.1). Trata como libres los
   * turnos cuyas solicitudes o propuestas ya vencieron, aunque la tarea
   * programada no haya pasado.
   */
  async disponibilidad(medicoConsultorioId: string, consulta: z.infer<typeof esquemaDisponibilidad>) {
    const filas = await this.turnosLibres([medicoConsultorioId], consulta.desde ?? null, consulta.dias);
    return filas.map((r) => ({ inicio: r.inicio.toISOString(), fin: r.fin.toISOString(), tipo: r.tipo }));
  }

  /**
   * Primera hora libre de cada consultorio en los próximos 14 días, para las
   * tarjetas del directorio. Los que no tienen ninguna no aparecen en el mapa.
   */
  async proximasHoras(medicoConsultorioIds: string[]) {
    const resultado = new Map<string, { inicio: string; tipo: 'automatica' | 'flexible' }>();
    if (medicoConsultorioIds.length === 0) return resultado;
    const filas = await this.turnosLibres(medicoConsultorioIds, null, 14, true);
    for (const f of filas) resultado.set(f.medicoConsultorioId, { inicio: f.inicio.toISOString(), tipo: f.tipo });
    return resultado;
  }

  /**
   * Horas que el médico puede proponer como cambio (10.2): turnos libres de cualquiera
   * de sus consultorios, automáticos o flexibles, con al menos 2 horas de antelación.
   */
  async horasParaProponer(medicoId: string, consulta: z.infer<typeof esquemaDisponibilidad>) {
    const { rows: consultorios } = await this.base.pool.query<{ id: string; nombre: string; modalidad: 'consultorio' | 'domicilio' }>(
      `select mc.id, co.nombre, co.modalidad from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id
        where mc.medico_id = $1 and mc.activo`,
      [medicoId],
    );
    const nombres = new Map(consultorios.map((c) => [c.id, c.nombre]));
    const modalidades = new Map(consultorios.map((c) => [c.id, c.modalidad]));
    const filas = await this.turnosLibres([...nombres.keys()], consulta.desde ?? null, consulta.dias, false, true);
    return filas.map((r) => ({
      medicoConsultorioId: r.medicoConsultorioId,
      consultorioNombre: nombres.get(r.medicoConsultorioId) ?? '',
      /** La app solo ofrece horas de la misma modalidad que la cita (el servidor también lo exige). */
      modalidad: modalidades.get(r.medicoConsultorioId) ?? 'consultorio',
      inicio: r.inicio.toISOString(),
      fin: r.fin.toISOString(),
      tipo: r.tipo,
    }));
  }

  /**
   * Turnos libres calculados al vuelo desde los bloques de horario (10.1),
   * con la antelación mínima (1 h automáticas, 3 h flexibles) y sin las
   * ocupaciones vigentes. Con `soloPrimera`, una fila por consultorio.
   * Con `paraPropuesta`, las del médico al proponer un cambio: de los dos tipos,
   * con 2 horas de antelación y aunque su suscripción haya vencido (4.2).
   */
  private async turnosLibres(ids: string[], desde: string | null, dias: number, soloPrimera = false, paraPropuesta = false) {
    const { rows } = await this.base.pool.query<{
      medicoConsultorioId: string;
      inicio: Date;
      fin: Date;
      tipo: 'automatica' | 'flexible';
    }>(
      `with params as (
         select coalesce($2::date, (now() at time zone '${ZONA_HORARIA}')::date) as desde,
                $3::int as dias, clock_timestamp() as ahora
       ),
       bloques as (
         select mc.id as mc_id, d.dia, h.inicio as h_inicio, h.fin as h_fin, h.duracion_minutos, h.tipo, mc.medico_id,
                mc.margen_minutos, co.modalidad::text as modalidad
           from params p
           cross join lateral (select (p.desde + g)::date as dia from generate_series(0, p.dias - 1) g) d
           join medico_consultorio mc on mc.id = any($1::uuid[]) and mc.activo
           join consultorio co on co.id = mc.consultorio_id
           join medico m on m.usuario_id = mc.medico_id and m.estado = 'aprobado'
           cross join lateral ${sqlBloquesDelDia('mc', 'd.dia')} h
          where true
            and ($5::boolean or ${sqlSuscripcionVigente('mc.medico_id', sqlHoyCaracas('p.ahora'))})
       ),
       turnos as (
         select b.mc_id, ((b.dia + b.h_inicio + make_interval(mins => n * b.duracion_minutos)) at time zone '${ZONA_HORARIA}') as inicio,
                b.duracion_minutos, b.tipo, b.medico_id, b.margen_minutos, b.modalidad
           from bloques b
           cross join lateral generate_series(
             0, floor(extract(epoch from (b.h_fin - b.h_inicio)) / 60 / b.duracion_minutos)::int - 1) n
       )
       select ${soloPrimera ? 'distinct on (t.mc_id)' : ''} t.mc_id as "medicoConsultorioId", t.inicio,
              t.inicio + make_interval(mins => t.duracion_minutos) as fin, t.tipo
         from turnos t, params p
        where (($5::boolean and t.inicio >= p.ahora + interval '2 hours')
            or (not $5::boolean and t.tipo = 'automatica' and t.inicio >= p.ahora + interval '1 hour')
            or (not $5::boolean and $4::boolean and t.tipo = 'flexible' and t.inicio >= p.ahora + interval '3 hours'))
          and not exists (
                select 1 from ocupacion_agenda o
                  left join cita ci on ci.id = o.cita_id
                  left join cambio_cita cx on cx.id = o.cambio_id
                 where o.medico_id = t.medico_id
                   and o.intervalo && tstzrange(t.inicio, t.inicio + make_interval(mins => t.duracion_minutos + t.margen_minutos), '[)')
                   and (o.bloqueo_id is not null
                        or (o.cita_id is not null and ${sqlCitaVigente('ci', 'p.ahora')})
                        or (o.cambio_id is not null and ${sqlApartadoVigente('cx', 'p.ahora')})))
          and not ${sqlChocaTraslado({
            medico: 't.medico_id',
            inicio: 't.inicio',
            fin: 't.inicio + make_interval(mins => t.duracion_minutos)',
            modalidad: 't.modalidad',
            margen: 't.margen_minutos',
            ahora: 'p.ahora',
          })}
        order by ${soloPrimera ? 't.mc_id, ' : ''}t.inicio`,
      [ids, desde, dias, flexiblesActivas(), paraPropuesta],
    );
    return rows;
  }
}

/**
 * Bloques de consulta que valen un día para el consultorio `mc` (alias de `medico_consultorio`):
 * si el médico ajustó ese día en su calendario, los del ajuste (ninguno = día cerrado);
 * si no, los de su plantilla semanal.
 */
export function sqlBloquesDelDia(mc: string, dia: string): string {
  return `(
    select h.inicio, h.fin, h.duracion_minutos, h.tipo from horario h
     where h.medico_consultorio_id = ${mc}.id and h.dia_semana = extract(dow from ${dia})
       and not exists (select 1 from dia_ajustado da where da.medico_id = ${mc}.medico_id and da.fecha = ${dia})
    union all
    select hf.inicio, hf.fin, hf.duracion_minutos, hf.tipo from horario_fecha hf
     where hf.medico_consultorio_id = ${mc}.id and hf.fecha = ${dia})`;
}

export async function reloj(c: PoolClient): Promise<Date> {
  const { rows } = await c.query<{ ahora: Date }>(`select clock_timestamp() as ahora`);
  return rows[0].ahora;
}

/** Citas activas del paciente (10.4): estado activo, ocupación futura y plazo no vencido. */
async function contarActivas(c: PoolClient, pacienteId: string, ahora: Date): Promise<number> {
  const { rows } = await c.query<{ total: number }>(
    `select count(*)::int as total
       from cita ci
       join ocupacion_agenda o on o.cita_id = ci.id
      where ci.paciente_id = $1
        and ci.estado in ('pendiente', 'confirmada', 'cambio_propuesto')
        and upper(o.intervalo) > $2
        and ${sqlCitaVigente('ci', '$2')}`,
    [pacienteId, ahora],
  );
  return rows[0].total;
}

/**
 * Comprueba que `inicio` es un turno del horario y devuelve sus datos. Para reservar, el médico
 * debe tener la suscripción vigente; al proponer un cambio no hace falta (4.2).
 */
export async function buscarTurno(c: PoolClient, medicoConsultorioId: string, inicio: string, exigirSuscripcion = true) {
  const { rows } = await c.query<{
    medico_id: string;
    tipo: 'automatica' | 'flexible';
    fin: Date;
    ocupa_hasta: Date;
    nombre_medico: string;
    modalidad: 'consultorio' | 'domicilio';
    margen_minutos: number;
  }>(
    `with pedido as (select $2::timestamptz as t, ($2::timestamptz at time zone '${ZONA_HORARIA}') as local)
     select mc.medico_id, h.tipo, p.t + make_interval(mins => h.duracion_minutos) as fin,
            p.t + make_interval(mins => h.duracion_minutos + mc.margen_minutos) as ocupa_hasta,
            u.nombre as nombre_medico, co.modalidad, mc.margen_minutos
       from pedido p
       join medico_consultorio mc on mc.id = $1 and mc.activo
       join consultorio co on co.id = mc.consultorio_id
       join medico m on m.usuario_id = mc.medico_id and m.estado = 'aprobado'
       join usuario u on u.id = mc.medico_id
       cross join lateral ${sqlBloquesDelDia('mc', 'p.local::date')} h
      where p.local::time >= h.inicio
        and (p.local::time - h.inicio) + make_interval(mins => h.duracion_minutos) <= (h.fin - h.inicio)
        and (extract(epoch from (p.local::time - h.inicio))::bigint % (h.duracion_minutos * 60)) = 0
        and (not $3::boolean or ${sqlSuscripcionVigente('mc.medico_id', sqlHoyCaracas())})
      limit 1`,
    [medicoConsultorioId, inicio, exigirSuscripcion],
  );
  const turno = rows[0];
  if (!turno) {
    throw new ErrorNegocio(
      'hora_no_disponible',
      'Esa hora no está en el horario disponible del médico.',
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
  return {
    medicoId: turno.medico_id,
    tipo: turno.tipo,
    fin: turno.fin,
    /** Hasta dónde ocupa la agenda: el fin más el margen de traslado (solo a domicilio). */
    ocupaHasta: turno.ocupa_hasta,
    nombreMedico: turno.nombre_medico,
    modalidad: turno.modalidad,
    margenMinutos: turno.margen_minutos,
  };
}

/**
 * A domicilio: la dirección elegida debe ser del paciente y estar dentro de la zona de cobertura
 * del profesional. Devuelve la copia que se guarda en la cita.
 */
async function direccionEnZona(c: PoolClient, pacienteId: string, datos: z.infer<typeof esquemaReserva>) {
  if (!datos.direccionId) {
    throw new ErrorNegocio('falta_direccion', 'Elige la dirección donde te atenderán.', HttpStatus.UNPROCESSABLE_ENTITY);
  }
  const { rows } = await c.query<{ direccion: string; referencia: string; ubicacion: string; dentro: boolean }>(
    `select d.direccion, d.referencia, d.ubicacion::text as ubicacion,
            st_dwithin(d.ubicacion, co.ubicacion, co.radio_km * 1000) as dentro
       from direccion_paciente d
       join medico_consultorio mc on mc.id = $3
       join consultorio co on co.id = mc.consultorio_id
      where d.id = $1 and d.paciente_id = $2`,
    [datos.direccionId, pacienteId, datos.medicoConsultorioId],
  );
  const d = rows[0];
  if (!d) throw new ErrorNegocio('direccion_no_encontrada', 'No encontramos esa dirección.', HttpStatus.NOT_FOUND);
  if (!d.dentro) {
    throw new ErrorNegocio(
      'fuera_de_zona',
      'Esa dirección queda fuera de la zona donde atiende este profesional. Elige otra dirección u otro profesional.',
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
  return d;
}
