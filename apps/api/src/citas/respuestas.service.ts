import { HttpStatus, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';
import { ErrorNegocio, PG_EXCLUSION, codigoPg } from '../comun/errores';
import { conIdempotencia, Resultado } from '../comun/idempotencia';
import { crearAviso, fechaHora } from './avisos';
import { buscarTurno, exigirTiempoDeTraslado, reloj } from './citas.service';
import { liberarCaducadasQueSolapan, vencerSiCaducada } from './vencimientos';

const HORA = 60 * 60 * 1000;

export const esquemaDeclinar = z.object({
  motivo: z.string().trim().max(300).optional(),
});

export const esquemaCancelarMedico = z.object({
  motivo: z
    .string({ message: 'Escribe el motivo de la cancelación.' })
    .trim()
    .min(3, 'Escribe el motivo de la cancelación.')
    .max(300),
});

export const esquemaResultado = z.object({
  resultado: z.enum(['atendida', 'no_asistio'], { message: 'Resultado no válido.' }),
});

export const esquemaAgenda = z.object({
  desde: z.iso.date().optional(),
  dias: z.coerce.number().int().min(1).max(14).default(1),
});

/** Columnas de una cita vista por el médico (lista de solicitudes y agenda). */
const SELECT_CITA_MEDICO = `
  select ci.id, ci.estado, ci.tipo, ci.inicio, ci.fin, ci.vence_en as "venceEn", ci.version,
         ci.motivo_consulta as "motivoConsulta", ci.medico_consultorio_id as "medicoConsultorioId",
         ci.motivo_final as "motivoFinal",
         ci.paciente_id as "pacienteId",
         coalesce(f.nombre, u.nombre) as "pacienteNombre", f.parentesco as "parentesco",
         co.nombre as "consultorioNombre", co.modalidad,
         -- A domicilio, la dirección exacta solo en citas confirmadas o ya atendidas: no en solicitudes ni canceladas.
         case when (ci.estado in ('confirmada', 'atendida', 'no_asistio') or (ci.estado = 'cambio_propuesto' and cc.conserva_original)) then ci.domicilio_direccion end as "domicilioDireccion",
         case when (ci.estado in ('confirmada', 'atendida', 'no_asistio') or (ci.estado = 'cambio_propuesto' and cc.conserva_original)) then ci.domicilio_referencia end as "domicilioReferencia",
         case when (ci.estado in ('confirmada', 'atendida', 'no_asistio') or (ci.estado = 'cambio_propuesto' and cc.conserva_original)) then st_y(ci.domicilio_ubicacion::geometry) end as "domicilioLat",
         case when (ci.estado in ('confirmada', 'atendida', 'no_asistio') or (ci.estado = 'cambio_propuesto' and cc.conserva_original)) then st_x(ci.domicilio_ubicacion::geometry) end as "domicilioLng",
         cc.inicio_propuesto as "inicioPropuesto", cc.vence_en as "propuestaVenceEn", cc.motivo as "motivoPropuesta",
         cc.conserva_original as "conservaHora", cop.nombre as "consultorioPropuesto"
    from cita ci
    join usuario u on u.id = ci.paciente_id
    left join familiar f on f.id = ci.familiar_id
    join medico_consultorio mc on mc.id = ci.medico_consultorio_id
    join consultorio co on co.id = mc.consultorio_id
    left join cambio_cita cc on cc.cita_id = ci.id and cc.estado = 'pendiente'
    left join medico_consultorio mcp on mcp.id = cc.medico_consultorio_propuesto_id
    left join consultorio cop on cop.id = mcp.consultorio_id`;

/** La hora en que la cita ocupa la agenda: la propuesta solo si la cita no conserva la suya. */
const HORA_QUE_OCUPA = `coalesce(case when not cc.conserva_original then cc.inicio_propuesto end, ci.inicio)`;

/** Solicitudes y propuestas cuyo plazo ya terminó: ya no cuentan, aunque la tarea no haya pasado. */
const SIN_CADUCADAS = `
  not (ci.estado = 'pendiente' and ci.vence_en <= clock_timestamp())
  and not (ci.estado = 'cambio_propuesto' and cc.vence_en <= clock_timestamp() and not cc.conserva_original)`;

export const esquemaProponer = z.object({
  medicoConsultorioId: z.uuid('Consultorio no válido.'),
  inicio: z.iso.datetime({ offset: true, message: 'Hora no válida.' }),
  motivo: z.string().trim().max(300).optional(),
});

interface CitaBloqueada {
  id: string;
  estado: string;
  tipo: 'automatica' | 'flexible';
  paciente_id: string;
  medico_id: string;
  medico_consultorio_id: string;
  inicio: Date;
  fin: Date;
  vence_en: Date | null;
  version: number;
}

interface CambioBloqueado {
  id: string;
  inicio_propuesto: Date;
  fin_propuesto: Date;
  medico_consultorio_propuesto_id: string;
  vence_en: Date;
  conserva_original: boolean;
}

/** Resultado de una respuesta: la cita en su nuevo estado, o el error de plazo terminado. */
export type CitaResuelta =
  | { id: string; estado: string; inicio?: string; venceEn?: string }
  | { error: 'plazo_terminado'; mensaje: string };

/** Respuesta guardada cuando el plazo ya terminó: la cita queda vencida y la transacción se confirma. */
const PLAZO_TERMINADO: { estadoHttp: number; cuerpo: CitaResuelta } = {
  estadoHttp: HttpStatus.CONFLICT,
  cuerpo: { error: 'plazo_terminado', mensaje: 'El plazo para responder terminó.' },
};

const noEncontrada = () => new ErrorNegocio('cita_no_encontrada', 'No encontramos esa cita.', HttpStatus.NOT_FOUND);

/**
 * Respuestas del médico y del paciente sobre una cita (4.1 y 10.2):
 * - el médico propone otra hora para una cita confirmada (la cita conserva la suya mientras
 *   el paciente decide) o la cancela; las solicitudes pendientes de antes también las acepta o declina;
 * - el paciente acepta o rechaza el cambio propuesto.
 *
 * Todas siguen el orden de bloqueo único: primero la cita, después su propuesta
 * pendiente, y solo entonces leen el reloj de la base y comprueban estado y plazo.
 */
@Injectable()
export class RespuestasService {
  constructor(private readonly base: BaseDatos) {}

  /** El médico acepta una solicitud pendiente: queda confirmada. */
  aceptarSolicitud(medicoId: string, citaId: string, clave: string): Promise<Resultado<CitaResuelta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, medicoId, clave, `aceptar:${citaId}`, {}, async (): Promise<{ estadoHttp: number; cuerpo: CitaResuelta }> => {
        const { cita, ahora } = await bloquear(c, citaId, (ci) => ci.medico_id === medicoId);
        if (cita.estado !== 'pendiente') throw yaRespondida();
        if (cita.vence_en && cita.vence_en <= ahora) {
          await vencerSiCaducada(c, citaId);
          return PLAZO_TERMINADO;
        }
        await c.query(
          `update cita set estado = 'confirmada', vence_en = null, actualizada_en = $2 where id = $1`,
          [citaId, ahora],
        );
        await crearAviso(c, {
          usuarioId: cita.paciente_id,
          claveEvento: `cita:${citaId}:v${cita.version}:confirmada`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          versionCita: cita.version,
          titulo: 'Tu cita está confirmada',
          cuerpo: `El médico confirmó tu cita del ${fechaHora(cita.inicio)}.`,
        });
        return { estadoHttp: HttpStatus.OK, cuerpo: { id: citaId, estado: 'confirmada' } };
      }),
    );
  }

  /** El médico declina una solicitud pendiente: queda rechazada y la hora se libera. */
  declinarSolicitud(
    medicoId: string,
    citaId: string,
    clave: string,
    datos: z.infer<typeof esquemaDeclinar>,
  ): Promise<Resultado<CitaResuelta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, medicoId, clave, `declinar:${citaId}`, datos, async (): Promise<{ estadoHttp: number; cuerpo: CitaResuelta }> => {
        const { cita, ahora } = await bloquear(c, citaId, (ci) => ci.medico_id === medicoId);
        if (cita.estado !== 'pendiente') throw yaRespondida();
        if (cita.vence_en && cita.vence_en <= ahora) {
          await vencerSiCaducada(c, citaId);
          return PLAZO_TERMINADO;
        }
        const motivo = datos.motivo || 'El médico no puede atender a esa hora';
        await c.query(
          `update cita set estado = 'rechazada', actor_final = 'medico', motivo_final = $2, actualizada_en = $3
            where id = $1`,
          [citaId, motivo, ahora],
        );
        await c.query(`delete from ocupacion_agenda where cita_id = $1`, [citaId]);
        await crearAviso(c, {
          usuarioId: cita.paciente_id,
          claveEvento: `cita:${citaId}:rechazada`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          titulo: 'El médico no pudo aceptar tu solicitud',
          cuerpo: `Tu solicitud del ${fechaHora(cita.inicio)} no fue aceptada: ${motivo}. Puedes pedir otra hora.`,
        });
        return { estadoHttp: HttpStatus.OK, cuerpo: { id: citaId, estado: 'rechazada' } };
      }),
    );
  }

  /**
   * El médico propone otra hora (10.2) para una cita confirmada o una solicitud pendiente.
   * - Cita confirmada: conserva su hora mientras el paciente decide; la hora propuesta queda
   *   apartada aparte. Si el paciente la rechaza o no responde, la cita sigue como estaba.
   * - Solicitud pendiente (de cuando había horas flexibles): la ocupación se mueve a la hora propuesta.
   * Todo en una sola transacción: si la hora ya no está libre, no cambia nada.
   */
  proponerHora(
    medicoId: string,
    citaId: string,
    clave: string,
    datos: z.infer<typeof esquemaProponer>,
  ): Promise<Resultado<CitaResuelta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, medicoId, clave, `proponer:${citaId}`, datos, async (): Promise<{ estadoHttp: number; cuerpo: CitaResuelta }> => {
        const { cita, ahora } = await bloquear(c, citaId, (ci) => ci.medico_id === medicoId);
        if (cita.estado !== 'pendiente' && cita.estado !== 'confirmada') {
          throw new ErrorNegocio('estado_no_permite', 'Esta cita ya no admite cambios de hora.');
        }
        const conserva = cita.estado === 'confirmada';
        if (cita.estado === 'pendiente' && cita.vence_en && cita.vence_en <= ahora) {
          await vencerSiCaducada(c, citaId);
          return PLAZO_TERMINADO;
        }

        const turno = await buscarTurno(c, datos.medicoConsultorioId, datos.inicio, false);
        if (turno.medicoId !== medicoId) throw noEncontrada();
        // Una cita a domicilio solo se mueve a otra hora a domicilio, y una en consultorio a otro consultorio:
        // la dirección del paciente no se puede inventar ni perder por el camino.
        const { rows: actual } = await c.query<{ modalidad: string }>(
          `select co.modalidad from medico_consultorio mc join consultorio co on co.id = mc.consultorio_id where mc.id = $1`,
          [cita.medico_consultorio_id],
        );
        if (actual[0]?.modalidad !== turno.modalidad) {
          throw new ErrorNegocio(
            'otra_modalidad',
            turno.modalidad === 'domicilio'
              ? 'Esta cita es en consultorio: propón una hora de consultorio.'
              : 'Esta cita es a domicilio: propón otra hora a domicilio.',
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
        const inicio = new Date(datos.inicio);
        if (inicio.getTime() === cita.inicio.getTime() && datos.medicoConsultorioId === cita.medico_consultorio_id) {
          throw new ErrorNegocio('misma_hora', 'Elige una hora distinta de la actual.', HttpStatus.UNPROCESSABLE_ENTITY);
        }
        // Plazo del paciente: el menor entre 12 h y 1 h antes de la nueva hora, con al menos 1 h para responder.
        // Si la cita conserva su hora, el paciente también debe responder 1 h antes de ella.
        const limites = [ahora.getTime() + 12 * HORA, inicio.getTime() - HORA];
        if (conserva) limites.push(cita.inicio.getTime() - HORA);
        const venceEn = new Date(Math.min(...limites));
        if (venceEn.getTime() < ahora.getTime() + HORA) {
          throw new ErrorNegocio(
            'antelacion_insuficiente',
            conserva && cita.inicio.getTime() - ahora.getTime() < 2 * HORA
              ? 'La cita es en menos de 2 horas: ya no da tiempo a que el paciente responda. Si no puedes atenderla, cancélala.'
              : 'Propón una hora con al menos 2 horas de antelación, para que el paciente tenga tiempo de responder.',
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }

        // Vencimiento perezoso de lo que bloquee la hora nueva, y tiempo de traslado
        // entre el consultorio y las visitas a domicilio (sin contar esta misma cita).
        await liberarCaducadasQueSolapan(c, medicoId, inicio, turno.ocupaHasta);
        await exigirTiempoDeTraslado(c, turno, inicio, citaId);
        const { rows } = await c.query<{ id: string }>(
          `insert into cambio_cita (cita_id, medico_id, inicio_anterior, fin_anterior, medico_consultorio_anterior_id,
                                    inicio_propuesto, fin_propuesto, medico_consultorio_propuesto_id, motivo, vence_en,
                                    conserva_original)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
          [
            citaId,
            medicoId,
            cita.inicio,
            cita.fin,
            cita.medico_consultorio_id,
            inicio,
            turno.fin,
            datos.medicoConsultorioId,
            datos.motivo || null,
            venceEn,
            conserva,
          ],
        );
        // Apartar la hora propuesta: aparte (la cita conserva la suya) o moviendo la de la solicitud.
        try {
          if (conserva) {
            await c.query(`insert into ocupacion_agenda (medico_id, intervalo, cambio_id) values ($1, tstzrange($2, $3, '[)'), $4)`, [
              medicoId,
              inicio,
              turno.ocupaHasta,
              rows[0].id,
            ]);
          } else {
            await c.query(`update ocupacion_agenda set intervalo = tstzrange($2, $3, '[)') where cita_id = $1`, [
              citaId,
              inicio,
              turno.ocupaHasta,
            ]);
          }
        } catch (error) {
          if (codigoPg(error) === PG_EXCLUSION) {
            throw new ErrorNegocio('hora_no_libre', 'Esa hora ya no está libre. Elige otra, por favor.');
          }
          throw error;
        }
        await c.query(`update cita set estado = 'cambio_propuesto', actualizada_en = $2 where id = $1`, [citaId, ahora]);
        await crearAviso(c, {
          usuarioId: cita.paciente_id,
          claveEvento: `cambio:${rows[0].id}:propuesto`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          titulo: 'El médico propone otra hora',
          cuerpo: conserva
            ? `Propone el ${fechaHora(inicio)} en lugar del ${fechaHora(cita.inicio)}. Responde antes del ${fechaHora(venceEn)}; si no te viene bien, conservas tu hora.`
            : `Propone el ${fechaHora(inicio)} en lugar del ${fechaHora(cita.inicio)}. Responde antes del ${fechaHora(venceEn)}.`,
        });
        return {
          estadoHttp: HttpStatus.OK,
          cuerpo: { id: citaId, estado: 'cambio_propuesto', inicio: inicio.toISOString(), venceEn: venceEn.toISOString() },
        };
      }),
    );
  }

  /** El paciente acepta el cambio: la cita queda confirmada en la nueva hora (y sube su versión). */
  aceptarCambio(pacienteId: string, citaId: string, clave: string): Promise<Resultado<CitaResuelta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, pacienteId, clave, `aceptar-cambio:${citaId}`, {}, async (): Promise<{ estadoHttp: number; cuerpo: CitaResuelta }> => {
        const { cita, cambio, ahora } = await bloquear(c, citaId, (ci) => ci.paciente_id === pacienteId);
        if (cita.estado !== 'cambio_propuesto' || !cambio) throw yaRespondida();
        if (cambio.vence_en <= ahora) {
          await vencerSiCaducada(c, citaId);
          return PLAZO_TERMINADO;
        }
        await c.query(`update cambio_cita set estado = 'aceptado', respondido_en = $2 where id = $1`, [cambio.id, ahora]);
        if (cambio.conserva_original) {
          // La cita pasa a la hora que estaba apartada: primero se suelta el apartado, después se mueve.
          await c.query(`delete from ocupacion_agenda where cambio_id = $1`, [cambio.id]);
          // A domicilio, con el margen de traslado del consultorio propuesto.
          await c.query(
            `update ocupacion_agenda
                set intervalo = tstzrange($2::timestamptz, $3::timestamptz + make_interval(mins => (select margen_minutos from medico_consultorio where id = $4)), '[)')
              where cita_id = $1`,
            [citaId, cambio.inicio_propuesto, cambio.fin_propuesto, cambio.medico_consultorio_propuesto_id],
          );
        }
        const { rows } = await c.query<{ version: number }>(
          `update cita set estado = 'confirmada', inicio = $2, fin = $3, medico_consultorio_id = $4,
                  version = version + 1, vence_en = null, actualizada_en = $5
            where id = $1 returning version`,
          [citaId, cambio.inicio_propuesto, cambio.fin_propuesto, cambio.medico_consultorio_propuesto_id, ahora],
        );
        const version = rows[0].version;
        const cuando = fechaHora(cambio.inicio_propuesto);
        await crearAviso(c, {
          usuarioId: cita.paciente_id,
          claveEvento: `cita:${citaId}:v${version}:confirmada`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          versionCita: version,
          titulo: 'Tu cita está confirmada',
          cuerpo: `Nueva hora: ${cuando}.`,
        });
        await crearAviso(c, {
          usuarioId: cita.medico_id,
          claveEvento: `cambio:${cambio.id}:aceptado`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          titulo: 'El paciente aceptó el cambio',
          cuerpo: `La cita queda para el ${cuando}.`,
        });
        return {
          estadoHttp: HttpStatus.OK,
          cuerpo: { id: citaId, estado: 'confirmada', inicio: cambio.inicio_propuesto.toISOString() },
        };
      }),
    );
  }

  /**
   * El paciente rechaza el cambio, siempre dentro del plazo. Si la cita conservaba su hora, sigue
   * confirmada como estaba y se suelta la hora propuesta; si no (solicitud de antes), queda cancelada.
   */
  rechazarCambio(pacienteId: string, citaId: string, clave: string): Promise<Resultado<CitaResuelta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, pacienteId, clave, `rechazar-cambio:${citaId}`, {}, async (): Promise<{ estadoHttp: number; cuerpo: CitaResuelta }> => {
        const { cita, cambio, ahora } = await bloquear(c, citaId, (ci) => ci.paciente_id === pacienteId);
        if (cita.estado !== 'cambio_propuesto' || !cambio) throw yaRespondida();
        if (cambio.vence_en <= ahora) {
          await vencerSiCaducada(c, citaId);
          return PLAZO_TERMINADO;
        }
        await c.query(`update cambio_cita set estado = 'rechazado', respondido_en = $2 where id = $1`, [cambio.id, ahora]);
        if (cambio.conserva_original) {
          await c.query(`delete from ocupacion_agenda where cambio_id = $1`, [cambio.id]);
          await c.query(`update cita set estado = 'confirmada', actualizada_en = $2 where id = $1`, [citaId, ahora]);
          await crearAviso(c, {
            usuarioId: cita.medico_id,
            claveEvento: `cambio:${cambio.id}:rechazado`,
            tipo: 'cita',
            destino: 'cita',
            citaId,
            titulo: 'El paciente mantiene su hora',
            cuerpo: `No aceptó el cambio: la cita sigue el ${fechaHora(cita.inicio)} y la hora del ${fechaHora(cambio.inicio_propuesto)} vuelve a estar libre.`,
          });
          return { estadoHttp: HttpStatus.OK, cuerpo: { id: citaId, estado: 'confirmada' } };
        }
        await c.query(
          `update cita set estado = 'cancelada', actor_final = 'paciente', motivo_final = 'Cambio de hora no aceptado',
                  actualizada_en = $2
            where id = $1`,
          [citaId, ahora],
        );
        await c.query(`delete from ocupacion_agenda where cita_id = $1`, [citaId]);
        await crearAviso(c, {
          usuarioId: cita.medico_id,
          claveEvento: `cita:${citaId}:cancelada`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          titulo: 'El paciente no aceptó el cambio',
          cuerpo: `La cita queda cancelada y la hora del ${fechaHora(cambio.inicio_propuesto)} vuelve a estar libre.`,
        });
        return { estadoHttp: HttpStatus.OK, cuerpo: { id: citaId, estado: 'cancelada' } };
      }),
    );
  }

  /**
   * El médico cancela una cita (4.1): en cualquier momento y siempre con motivo, que ve el paciente.
   * Si había una propuesta pendiente, queda retirada. La hora se libera.
   */
  cancelarPorMedico(
    medicoId: string,
    citaId: string,
    clave: string,
    datos: z.infer<typeof esquemaCancelarMedico>,
  ): Promise<Resultado<CitaResuelta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, medicoId, clave, `cancelar-medico:${citaId}`, datos, async (): Promise<{ estadoHttp: number; cuerpo: CitaResuelta }> => {
        const { cita, cambio, ahora } = await bloquear(c, citaId, (ci) => ci.medico_id === medicoId);
        if (!['pendiente', 'confirmada', 'cambio_propuesto'].includes(cita.estado)) {
          throw new ErrorNegocio('estado_no_permite', 'Esta cita ya no se puede cancelar.');
        }
        // Una solicitud o propuesta cuyo plazo ya terminó se vence en lugar de cancelarse; si la cita
        // conservaba su hora, al vencer la propuesta sigue confirmada y se cancela igual.
        let propuesta = cambio;
        if ((cita.estado === 'pendiente' && cita.vence_en && cita.vence_en <= ahora) || (cambio && cambio.vence_en <= ahora)) {
          await vencerSiCaducada(c, citaId);
          if (!cambio?.conserva_original) return PLAZO_TERMINADO;
          propuesta = undefined;
        }
        const { rows } = await c.query<{ desde: Date }>(`select lower(intervalo) as desde from ocupacion_agenda where cita_id = $1`, [
          citaId,
        ]);
        const cuando = rows[0]?.desde ?? cita.inicio;
        if (propuesta) {
          await c.query(`update cambio_cita set estado = 'retirado', respondido_en = $2 where id = $1`, [propuesta.id, ahora]);
          await c.query(`delete from ocupacion_agenda where cambio_id = $1`, [propuesta.id]);
        }
        await c.query(
          `update cita set estado = 'cancelada', actor_final = 'medico', motivo_final = $2, actualizada_en = $3 where id = $1`,
          [citaId, datos.motivo, ahora],
        );
        await c.query(`delete from ocupacion_agenda where cita_id = $1`, [citaId]);
        await crearAviso(c, {
          usuarioId: cita.paciente_id,
          claveEvento: `cita:${citaId}:cancelada`,
          tipo: 'cita',
          destino: 'cita',
          citaId,
          titulo: 'El médico canceló tu cita',
          cuerpo: `Tu cita del ${fechaHora(cuando)} quedó cancelada: ${datos.motivo}. Puedes pedir otra hora.`,
        });
        return { estadoHttp: HttpStatus.OK, cuerpo: { id: citaId, estado: 'cancelada' } };
      }),
    );
  }

  /** El médico marca una cita confirmada como atendida o no asistió, una vez llegada su hora (4.1). */
  marcarResultado(
    medicoId: string,
    citaId: string,
    clave: string,
    datos: z.infer<typeof esquemaResultado>,
  ): Promise<Resultado<CitaResuelta>> {
    return this.base.transaccion((c) =>
      conIdempotencia(c, medicoId, clave, `resultado:${citaId}`, datos, async (): Promise<{ estadoHttp: number; cuerpo: CitaResuelta }> => {
        const { cita, ahora } = await bloquear(c, citaId, (ci) => ci.medico_id === medicoId);
        if (cita.estado !== 'confirmada') {
          throw new ErrorNegocio('estado_no_permite', 'Solo se marca el resultado de una cita confirmada.');
        }
        if (cita.inicio > ahora) {
          throw new ErrorNegocio(
            'antes_de_tiempo',
            'Podrás marcar el resultado cuando llegue la hora de la cita.',
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
        await c.query(`update cita set estado = $2, actor_final = 'medico', actualizada_en = $3 where id = $1`, [
          citaId,
          datos.resultado,
          ahora,
        ]);
        return { estadoHttp: HttpStatus.OK, cuerpo: { id: citaId, estado: datos.resultado } };
      }),
    );
  }

  /** Citas activas del médico: solicitudes por responder, cambios esperando al paciente y próximas confirmadas. */
  async citasDelMedico(medicoId: string) {
    const { rows } = await this.base.pool.query(
      `${SELECT_CITA_MEDICO}
         join ocupacion_agenda o on o.cita_id = ci.id
        where ci.medico_id = $1
          and ci.estado in ('pendiente', 'confirmada', 'cambio_propuesto')
          and upper(o.intervalo) > clock_timestamp()
          and ${SIN_CADUCADAS}
        order by (ci.estado = 'pendiente') desc, ${HORA_QUE_OCUPA}
        limit 200`,
      [medicoId],
    );
    return rows;
  }

  /**
   * Agenda del médico (8.3): sus citas de uno o varios días (hora de Caracas), con las ya
   * atendidas o no asistidas. Una cita en cambio propuesto aparece en la hora que ocupa: la suya
   * si la conserva mientras el paciente decide, o la propuesta (solicitudes de antes). Las canceladas,
   * rechazadas y vencidas no se muestran.
   */
  async agenda(medicoId: string, consulta: z.infer<typeof esquemaAgenda>) {
    const { rows } = await this.base.pool.query(
      `with rango as (
         select (d::timestamp at time zone '${ZONA_HORARIA}') as desde,
                ((d + $3::int)::timestamp at time zone '${ZONA_HORARIA}') as hasta
           from (select coalesce($2::date, (now() at time zone '${ZONA_HORARIA}')::date) as d) x
       )
       ${SELECT_CITA_MEDICO}
         cross join rango r
        where ci.medico_id = $1
          and ci.estado in ('pendiente', 'confirmada', 'cambio_propuesto', 'atendida', 'no_asistio')
          and ${HORA_QUE_OCUPA} >= r.desde
          and ${HORA_QUE_OCUPA} < r.hasta
          and ${SIN_CADUCADAS}
        order by ${HORA_QUE_OCUPA}
        limit 500`,
      [medicoId, consulta.desde ?? null, consulta.dias],
    );
    return rows;
  }
}

function yaRespondida() {
  return new ErrorNegocio('estado_no_permite', 'Esta cita ya fue respondida o cambió de estado. Actualiza la lista.');
}

/** Bloquea la cita y después su propuesta pendiente (orden único, 10.2); solo entonces lee el reloj. */
async function bloquear(c: PoolClient, citaId: string, esSuya: (cita: CitaBloqueada) => boolean) {
  const { rows } = await c.query<CitaBloqueada>(
    `select id, estado, tipo, paciente_id, medico_id, medico_consultorio_id, inicio, fin, vence_en, version
       from cita where id = $1 for update`,
    [citaId],
  );
  const cita = rows[0];
  if (!cita || !esSuya(cita)) throw noEncontrada();
  const { rows: cambios } = await c.query<CambioBloqueado>(
    `select id, inicio_propuesto, fin_propuesto, medico_consultorio_propuesto_id, vence_en, conserva_original
       from cambio_cita where cita_id = $1 and estado = 'pendiente' for update`,
    [citaId],
  );
  const ahora = await reloj(c);
  return { cita, cambio: cambios[0] as CambioBloqueado | undefined, ahora };
}
