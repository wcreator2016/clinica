import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { registrarPasadaTarea } from '../comun/observabilidad';
import { BaseDatos } from '../db/db.module';
import { avisarSolicitudesVencidas } from '../servicios/vencidas';
import { vencerSiCaducada } from './vencimientos';

/** Cada cuántos segundos pasa la tarea. `CITAS_VENCIMIENTOS_SEGUNDOS=0` la detiene (lo usan las pruebas). */
export function intervaloVencimientos(): number {
  const valor = process.env.CITAS_VENCIMIENTOS_SEGUNDOS;
  if (valor === undefined || valor.trim() === '') return 60;
  const segundos = Number(valor);
  return Number.isFinite(segundos) && segundos > 0 ? segundos : 0;
}

/**
 * Tarea programada de vencimientos (10.1 y 10.2): vence a tiempo las solicitudes y
 * propuestas de cambio cuyo plazo terminó, aunque nadie intente ocupar ese turno.
 * Libera la hora y avisa al paciente (y al médico, en un cambio propuesto).
 *
 * Cada cita se vence en su propia transacción con `vencerSiCaducada`, que bloquea y
 * vuelve a comprobar el plazo: si una reserva ya la venció al vuelo, aquí no pasa nada,
 * y el aviso tiene clave de evento única, así que nunca se repite.
 */
@Injectable()
export class TareaVencimientos implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Vencimientos');
  private temporizador?: NodeJS.Timeout;
  private enCurso?: Promise<number>;

  constructor(private readonly bd: BaseDatos) {}

  onApplicationBootstrap(): void {
    const segundos = intervaloVencimientos();
    if (!segundos) return;
    this.temporizador = setInterval(() => void this.pasarSinErrores(), segundos * 1000);
    this.temporizador.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.temporizador);
    await this.enCurso?.catch(() => undefined);
  }

  /** Una pasada completa. Devuelve cuántas citas venció. Nunca hay dos pasadas a la vez. */
  pasar(): Promise<number> {
    this.enCurso ??= this.vencerCaducadas().finally(() => {
      this.enCurso = undefined;
    });
    return this.enCurso;
  }

  private async pasarSinErrores(): Promise<void> {
    try {
      const vencidas = await this.pasar();
      registrarPasadaTarea(true);
      if (vencidas) this.log.log(`${vencidas} cita(s) vencida(s).`);
    } catch (error) {
      registrarPasadaTarea(false);
      this.log.error('No se pudo completar la pasada de vencimientos.', error instanceof Error ? error.stack : String(error));
    }
  }

  private async vencerCaducadas(): Promise<number> {
    const { rows } = await this.bd.pool.query<{ id: string }>(
      `select ci.id
         from cita ci
        where (ci.estado = 'pendiente' and ci.vence_en <= clock_timestamp())
           or (ci.estado = 'cambio_propuesto' and exists (
                 select 1 from cambio_cita cc
                  where cc.cita_id = ci.id and cc.estado = 'pendiente' and cc.vence_en <= clock_timestamp()))
        order by ci.id
        limit 500`,
    );
    let vencidas = 0;
    for (const { id } of rows) {
      if (await this.bd.transaccion((c) => vencerSiCaducada(c, id))) vencidas++;
    }
    // Las solicitudes de Traslados y Técnica que cerraron sin elegir presupuesto: solo un aviso.
    const avisadas = await avisarSolicitudesVencidas(this.bd.pool);
    // Las búsquedas anónimas del directorio solo se guardan 180 días.
    await this.bd.pool.query(`delete from busqueda where creado_en < now() - interval '180 days'`);
    if (avisadas) this.log.log(`${avisadas} solicitud(es) de servicio vencida(s) avisada(s).`);
    return vencidas;
  }
}
