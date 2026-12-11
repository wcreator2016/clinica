import type { PoolClient } from 'pg';
import { crearAviso, fechaHora } from './avisos';

interface CitaBloqueada {
  id: string;
  estado: string;
  vence_en: Date | null;
  paciente_id: string;
  medico_id: string;
  inicio: Date;
}

/**
 * Vence una cita si su plazo terminó (10.1 y 10.2). Respeta el orden de bloqueo
 * único: primero la cita, después su propuesta pendiente; y solo entonces lee
 * el reloj y vuelve a comprobar estado y plazo.
 *
 * Devuelve `true` si la venció. La usan las reservas (vencimiento perezoso)
 * y la tarea programada de vencimientos.
 */
export async function vencerSiCaducada(c: PoolClient, citaId: string): Promise<boolean> {
  const { rows: citas } = await c.query<CitaBloqueada>(
    `select id, estado, vence_en, paciente_id, medico_id, inicio from cita where id = $1 for update`,
    [citaId],
  );
  const cita = citas[0];
  if (!cita) return false;

  const { rows: cambios } = await c.query<{ id: string; vence_en: Date; conserva_original: boolean; inicio_propuesto: Date }>(
    `select id, vence_en, conserva_original, inicio_propuesto from cambio_cita where cita_id = $1 and estado = 'pendiente' for update`,
    [citaId],
  );
  const cambio = cambios[0];

  const { rows: reloj } = await c.query<{ ahora: Date }>(`select clock_timestamp() as ahora`);
  const ahora = reloj[0].ahora;

  if (cita.estado === 'pendiente' && cita.vence_en && cita.vence_en <= ahora) {
    await c.query(
      `update cita set estado = 'vencida', actor_final = 'sistema',
              motivo_final = 'El médico no respondió a tiempo', actualizada_en = $2
        where id = $1`,
      [cita.id, ahora],
    );
    await c.query(`delete from ocupacion_agenda where cita_id = $1`, [cita.id]);
    await crearAviso(c, {
      usuarioId: cita.paciente_id,
      claveEvento: `cita:${cita.id}:vencida`,
      tipo: 'cita',
      destino: 'cita',
      citaId: cita.id,
      titulo: 'Tu solicitud venció',
      cuerpo: `El médico no respondió a tiempo a tu solicitud del ${fechaHora(cita.inicio)}. La hora quedó libre para pedir otra.`,
    });
    return true;
  }

  if (cita.estado === 'cambio_propuesto' && cambio && cambio.vence_en <= ahora && cambio.conserva_original) {
    // La cita conservaba su hora: sigue confirmada y la hora propuesta vuelve a estar libre.
    await c.query(`update cambio_cita set estado = 'vencido' where id = $1`, [cambio.id]);
    await c.query(`delete from ocupacion_agenda where cambio_id = $1`, [cambio.id]);
    await c.query(`update cita set estado = 'confirmada', actualizada_en = $2 where id = $1`, [cita.id, ahora]);
    const avisos = [
      { usuarioId: cita.paciente_id, cuerpo: `No respondiste al cambio de hora: tu cita sigue el ${fechaHora(cita.inicio)}.` },
      {
        usuarioId: cita.medico_id,
        cuerpo: `El paciente no respondió al cambio: la cita sigue el ${fechaHora(cita.inicio)} y la hora del ${fechaHora(cambio.inicio_propuesto)} vuelve a estar libre.`,
      },
    ];
    for (const a of avisos) {
      await crearAviso(c, {
        usuarioId: a.usuarioId,
        claveEvento: `cambio:${cambio.id}:vencido`,
        tipo: 'cita',
        destino: 'cita',
        citaId: cita.id,
        titulo: 'La cita sigue en su hora',
        cuerpo: a.cuerpo,
      });
    }
    return true;
  }

  if (cita.estado === 'cambio_propuesto' && cambio && cambio.vence_en <= ahora) {
    await c.query(`update cambio_cita set estado = 'vencido' where id = $1`, [cambio.id]);
    await c.query(
      `update cita set estado = 'vencida', actor_final = 'sistema',
              motivo_final = 'El paciente no respondió al cambio de hora', actualizada_en = $2
        where id = $1`,
      [cita.id, ahora],
    );
    await c.query(`delete from ocupacion_agenda where cita_id = $1`, [cita.id]);
    const cuerpo = `Nadie respondió a tiempo al cambio de hora de la cita del ${fechaHora(cita.inicio)}.`;
    for (const usuarioId of [cita.paciente_id, cita.medico_id]) {
      await crearAviso(c, {
        usuarioId,
        claveEvento: `cita:${cita.id}:vencida`,
        tipo: 'cita',
        destino: 'cita',
        citaId: cita.id,
        titulo: 'La cita venció',
        cuerpo,
      });
    }
    return true;
  }

  return false;
}

/**
 * Vencimiento perezoso (10.1, pasos 1 a 3): antes de ocupar un intervalo, vence
 * las solicitudes y propuestas caducadas del mismo médico que lo bloquean,
 * aunque la tarea programada no haya pasado todavía.
 */
export async function liberarCaducadasQueSolapan(
  c: PoolClient,
  medicoId: string,
  inicio: Date,
  fin: Date,
): Promise<number> {
  const { rows } = await c.query<{ cita_id: string }>(
    `select distinct ci.id as cita_id
       from ocupacion_agenda o
       left join cambio_cita cx on cx.id = o.cambio_id
       join cita ci on ci.id = coalesce(o.cita_id, cx.cita_id)
      where o.medico_id = $1
        and o.intervalo && tstzrange($2, $3, '[)')
        and (
          (ci.estado = 'pendiente' and ci.vence_en <= clock_timestamp())
          or (ci.estado = 'cambio_propuesto' and exists (
                select 1 from cambio_cita cc
                 where cc.cita_id = ci.id and cc.estado = 'pendiente' and cc.vence_en <= clock_timestamp()))
        )
      order by ci.id`,
    [medicoId, inicio, fin],
  );
  let vencidas = 0;
  for (const { cita_id } of rows) {
    if (await vencerSiCaducada(c, cita_id)) vencidas++;
  }
  return vencidas;
}
