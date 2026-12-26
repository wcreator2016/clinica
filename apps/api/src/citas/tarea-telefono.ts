import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Telefono } from '../comun/telefono';
import { BaseDatos } from '../db/db.module';
import { EQUIPO_ID } from '../mensajes/soporte.service';
import { textoTelefono } from './avisos';

/** Cada cuántos segundos pasa la tarea. `TELEFONO_SEGUNDOS=0` la detiene (lo usan las pruebas). */
export function intervaloTelefono(): number {
  const valor = process.env.TELEFONO_SEGUNDOS;
  if (valor === undefined || valor.trim() === '') return 5;
  const segundos = Number(valor);
  return Number.isFinite(segundos) && segundos > 0 ? segundos : 0;
}

/** Entre un intento y otro se espera 1, 2, 3… minutos. */
const MAXIMO_INTENTOS = 5;
/** Una notificación más vieja que esto ya no sirve: sigue en la bandeja, pero no suena tarde. */
const HORAS_VIGENCIA = 12;
const POR_PASADA = 100;
const EN_PARALELO = 10;

type Tabla = 'envio_aviso' | 'envio_mensaje';

interface Envio {
  id: string;
  intentos: number;
  dispositivo_id: string;
  token_push: string;
  sesion_abierta: boolean;
  vigente: boolean;
  leido: boolean;
}
interface EnvioDeAviso extends Envio {
  aviso_id: string;
  clave_evento: string;
  destino: string;
  cita_cambio: boolean;
}
interface EnvioDeMensaje extends Envio {
  contraparte_id: string;
}

/**
 * Manda a los teléfonos los avisos (`envio_aviso`, canal app) y los «mensaje nuevo» (`envio_mensaje`). Es un
 * empujón para abrir la app: lo que ya se leyó, es viejo o cambió se descarta. La entrega es «al menos una vez»;
 * si se repite, la etiqueta hace que sustituya a la anterior en vez de mostrarse dos veces.
 */
@Injectable()
export class TareaTelefono implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Telefono');
  private temporizador?: NodeJS.Timeout;
  private enCurso?: Promise<number>;

  constructor(
    private readonly bd: BaseDatos,
    private readonly telefono: Telefono,
  ) {}

  onApplicationBootstrap(): void {
    const segundos = intervaloTelefono();
    if (!segundos) return;
    this.temporizador = setInterval(() => void this.pasarSinErrores(), segundos * 1000);
    this.temporizador.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.temporizador);
    await this.enCurso?.catch(() => undefined);
  }

  /** Una pasada completa; devuelve cuántas notificaciones salieron. Nunca hay dos a la vez. */
  pasar(): Promise<number> {
    this.enCurso ??= this.pasada().finally(() => {
      this.enCurso = undefined;
    });
    return this.enCurso;
  }

  private async pasarSinErrores(): Promise<void> {
    try {
      await this.pasar();
    } catch (error) {
      this.log.error('No se pudo completar la pasada de notificaciones.', error instanceof Error ? error.stack : String(error));
    }
  }

  private async pasada(): Promise<number> {
    if (!this.telefono.configurado) return 0;
    return (await this.avisos()) + (await this.mensajes());
  }

  private async avisos(): Promise<number> {
    await this.recuperar('envio_aviso', `canal = 'app' and`);
    const { rows } = await this.bd.pool.query<EnvioDeAviso>(
      `with tomados as (
         update envio_aviso e set estado = 'enviando', intentos = e.intentos + 1, ultimo_intento_en = now()
          where e.id in (select e2.id from envio_aviso e2 join aviso a2 on a2.id = e2.aviso_id
                          where e2.canal = 'app' and e2.estado = 'pendiente'
                            and (e2.ultimo_intento_en is null or e2.ultimo_intento_en < now() - make_interval(mins => e2.intentos))
                          order by a2.creado_en limit ${POR_PASADA}
                          for update of e2 skip locked)
          returning e.id, e.aviso_id, e.dispositivo_id, e.intentos)
       select t.*, d.token_push, a.clave_evento, a.destino::text as destino,
              s.revocada_en is null and s.expira_en > now() and d.usuario_id = a.usuario_id as sesion_abierta,
              a.creado_en > now() - make_interval(hours => ${HORAS_VIGENCIA}) as vigente,
              a.leido_en is not null as leido,
              a.clave_evento like '%:recordatorio:24h'
                and (ci.estado <> 'confirmada' or ci.version is distinct from a.version_cita or ci.inicio <= now()) as cita_cambio
         from tomados t
         join aviso a on a.id = t.aviso_id
         join dispositivo d on d.id = t.dispositivo_id
         join sesion s on s.id = d.sesion_id
         left join cita ci on ci.id = a.cita_id`,
    );
    return this.repartir('envio_aviso', rows, (e) => ({
      descarte: e.cita_cambio ? 'la cita cambió' : null,
      ...textoTelefono(e.clave_evento),
      datos: { aviso: e.aviso_id, destino: e.destino },
      etiqueta: `aviso-${e.aviso_id}`,
    }));
  }

  private async mensajes(): Promise<number> {
    await this.recuperar('envio_mensaje', '');
    const { rows } = await this.bd.pool.query<EnvioDeMensaje>(
      `with tomados as (
         update envio_mensaje e set estado = 'enviando', intentos = e.intentos + 1, ultimo_intento_en = now()
          where e.id in (select e2.id from envio_mensaje e2
                          where e2.estado = 'pendiente'
                            and (e2.ultimo_intento_en is null or e2.ultimo_intento_en < now() - make_interval(mins => e2.intentos))
                          order by e2.creado_en limit ${POR_PASADA}
                          for update skip locked)
          returning e.id, e.dispositivo_id, e.contraparte_id, e.intentos, e.creado_en)
       select t.*, d.token_push,
              s.revocada_en is null and s.expira_en > now() as sesion_abierta,
              t.creado_en > now() - make_interval(hours => ${HORAS_VIGENCIA}) as vigente,
              not exists (select 1 from conversacion cv join mensaje m on m.conversacion_id = cv.id
                           where m.autor_id = t.contraparte_id
                             and ((cv.paciente_id = d.usuario_id and cv.medico_id = t.contraparte_id
                                   and m.creado_en > coalesce(cv.leido_paciente_en, '-infinity'))
                               or (cv.medico_id = d.usuario_id and cv.paciente_id = t.contraparte_id
                                   and m.creado_en > coalesce(cv.leido_medico_en, '-infinity'))))
              and not (t.contraparte_id = $1 and exists (
                    select 1 from conversacion_soporte cs join mensaje_soporte m on m.conversacion_id = cs.id
                     where cs.usuario_id = d.usuario_id and m.del_equipo
                       and m.creado_en > coalesce(cs.leido_usuario_en, '-infinity'))) as leido
         from tomados t
         join dispositivo d on d.id = t.dispositivo_id
         join sesion s on s.id = d.sesion_id`,
      [EQUIPO_ID],
    );
    return this.repartir('envio_mensaje', rows, (e) => ({
      descarte: null,
      titulo: 'Tienes un mensaje nuevo',
      cuerpo: 'Toca para leerlo en Sanu.',
      datos: { conversacion: e.contraparte_id },
      etiqueta: `conversacion-${e.contraparte_id}`,
    }));
  }

  /** Lo que se quedó en «enviando» (la API se reinició a mitad) vuelve a la cola. */
  private async recuperar(tabla: Tabla, filtro: string): Promise<void> {
    await this.bd.pool.query(
      `update ${tabla} e set estado = 'pendiente'
        where ${filtro} estado = 'enviando' and ultimo_intento_en < now() - interval '10 minutes'
        ${tabla === 'envio_mensaje' ? `and not exists (select 1 from envio_mensaje o where o.dispositivo_id = e.dispositivo_id and o.contraparte_id = e.contraparte_id and o.id <> e.id and (o.estado = 'pendiente' or (o.estado = 'enviando' and o.id > e.id)))` : ''}`,
    );
  }

  private async repartir<E extends Envio>(
    tabla: Tabla,
    envios: E[],
    armar: (e: E) => { descarte: string | null; titulo: string; cuerpo: string; datos: Record<string, string>; etiqueta: string },
  ): Promise<number> {
    let enviados = 0;
    const uno = async (e: E) => {
      const { descarte, ...n } = armar(e);
      const motivo = !e.sesion_abierta ? 'sesión cerrada' : e.leido ? 'ya leído' : !e.vigente ? 'demasiado viejo' : descarte;
      if (motivo) return this.marcar(tabla, e.id, 'descartado', motivo);
      const r = await this.telefono.enviar({ token: e.token_push, ...n });
      if (r === 'enviado') {
        enviados++;
        return this.marcar(tabla, e.id, 'enviado', null);
      }
      // Al olvidar el teléfono se van con él sus envíos.
      if (r === 'sin_telefono') return void (await this.bd.pool.query(`delete from dispositivo where id = $1`, [e.dispositivo_id]));
      const fin = r === 'rechazado' || e.intentos >= MAXIMO_INTENTOS;
      return this.marcar(tabla, e.id, fin ? 'fallido' : 'pendiente', 'FCM no la aceptó');
    };
    for (let i = 0; i < envios.length; i += EN_PARALELO) await Promise.all(envios.slice(i, i + EN_PARALELO).map(uno));
    return enviados;
  }

  private async marcar(tabla: Tabla, id: string, estado: 'enviado' | 'pendiente' | 'fallido' | 'descartado', error: string | null) {
    if (tabla === 'envio_mensaje' && estado === 'pendiente') {
      // Si entre tanto llegó otro mensaje de la misma conversación, su notificación ya cubre a esta.
      await this.bd.pool.query(
        `update envio_mensaje e set error = $2, estado = case when exists (
            select 1 from envio_mensaje o where o.dispositivo_id = e.dispositivo_id and o.contraparte_id = e.contraparte_id and o.estado = 'pendiente')
          then 'descartado'::estado_envio else 'pendiente' end where id = $1`,
        [id, error],
      );
      return;
    }
    await this.bd.pool.query(`update ${tabla} set estado = $2, error = $3 where id = $1`, [id, estado, error]);
  }
}
