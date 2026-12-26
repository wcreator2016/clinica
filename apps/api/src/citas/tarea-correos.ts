import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { urlWeb } from '../auth/enlaces';
import { Correo, esDireccionDePrueba } from '../comun/correo';
import { ZONA_HORARIA } from '../config';
import { BaseDatos } from '../db/db.module';
import { crearAviso, fechaHora } from './avisos';

/** Cada cuántos segundos pasa la tarea. `CORREOS_SEGUNDOS=0` la detiene (lo usan las pruebas). */
export function intervaloCorreos(): number {
  const valor = process.env.CORREOS_SEGUNDOS;
  if (valor === undefined || valor.trim() === '') return 20;
  const segundos = Number(valor);
  return Number.isFinite(segundos) && segundos > 0 ? segundos : 0;
}

/** Intentos antes de dar un correo por fallido. Entre uno y otro se espera 2, 4, 6… minutos. */
const MAXIMO_INTENTOS = 5;
/** Un correo de un aviso más viejo que esto ya no sirve: se descarta en vez de enviarlo tarde. */
const HORAS_VIGENCIA = 48;
const POR_PASADA = 25;
/** Desde esta hora de Caracas se recuerda al médico cerrar las citas del día. */
const HORA_CIERRE = 20;

interface Envio {
  id: string;
  aviso_id: string;
  intentos: number;
  titulo: string;
  cuerpo: string;
  destino: string;
  clave_evento: string;
  version_cita: number | null;
  vigente: boolean;
  correo: string;
  nombre: string;
  rol: string;
  avisos_correo: boolean;
  cita_estado: string | null;
  cita_version: number | null;
  cita_futura: boolean | null;
}

const diaCaracas = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA }).format(d);

/** A qué pantalla lleva el botón del correo, según el aviso y quién lo recibe. */
function rutaDe(destino: string, rol: string): string {
  if (destino === 'cita') return rol === 'medico' ? '/agenda' : '/citas';
  if (destino === 'perfil') return rol === 'negocio' ? '/negocio' : '/perfil';
  if (destino === 'horarios') return '/horarios';
  if (destino === 'servicio') return rol === 'negocio' ? '/negocio' : '/servicios';
  return '/avisos';
}

/**
 * Avisos por correo (4.4): crea el recordatorio del día antes de cada cita confirmada y envía los
 * correos pendientes de `envio_aviso`. Cada envío pasa a `enviando` antes de llamar al proveedor y
 * lleva su id como clave de idempotencia, así que un reintento no lo duplica. Se descarta si la
 * persona desactivó los correos, si el aviso ya es viejo o si es un recordatorio de una cita que
 * cambió de hora o ya no está confirmada.
 */
@Injectable()
export class TareaCorreos implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Correos');
  private temporizador?: NodeJS.Timeout;
  private enCurso?: Promise<{ recordatorios: number; enviados: number }>;

  constructor(
    private readonly bd: BaseDatos,
    private readonly correo: Correo,
  ) {}

  onApplicationBootstrap(): void {
    const segundos = intervaloCorreos();
    if (!segundos) return;
    this.temporizador = setInterval(() => void this.pasarSinErrores(), segundos * 1000);
    this.temporizador.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.temporizador);
    await this.enCurso?.catch(() => undefined);
  }

  /** Una pasada completa. Nunca hay dos a la vez. */
  pasar(): Promise<{ recordatorios: number; enviados: number }> {
    this.enCurso ??= this.pasada().finally(() => {
      this.enCurso = undefined;
    });
    return this.enCurso;
  }

  private async pasarSinErrores(): Promise<void> {
    try {
      const r = await this.pasar();
      if (r.enviados) this.log.log(`${r.enviados} correo(s) enviado(s).`);
    } catch (error) {
      this.log.error('No se pudo completar la pasada de correos.', error instanceof Error ? error.stack : String(error));
    }
  }

  private async pasada() {
    const recordatorios = await this.crearRecordatorios();
    await this.crearCierres();
    // En producción sin proveedor los envíos esperan: se mandan cuando se configure (si siguen vigentes).
    if (!this.correo.configurado && process.env.NODE_ENV === 'production') return { recordatorios, enviados: 0 };
    return { recordatorios, enviados: await this.enviarPendientes() };
  }

  /**
   * Recordatorio 24 h antes de cada cita confirmada, para su versión actual. No se manda si la cita
   * se reservó con menos de un día de antelación: la persona la acaba de pedir.
   */
  async crearRecordatorios(): Promise<number> {
    const { rows } = await this.bd.pool.query<{
      id: string;
      paciente_id: string;
      version: number;
      inicio: Date;
      medico: string;
      lugar: string | null;
      direccion: string | null;
      domicilio: boolean;
    }>(
      `select ci.id, ci.paciente_id, ci.version, ci.inicio, um.nombre as medico, co.nombre as lugar, co.direccion,
              co.modalidad = 'domicilio' as domicilio
         from cita ci
         join usuario um on um.id = ci.medico_id
         join medico_consultorio mc on mc.id = ci.medico_consultorio_id
         join consultorio co on co.id = mc.consultorio_id
        where ci.estado = 'confirmada'
          and ci.inicio > now() + interval '2 hours' and ci.inicio <= now() + interval '24 hours'
          and ci.creada_en <= ci.inicio - interval '24 hours'
          and not exists (select 1 from aviso a
                           where a.usuario_id = ci.paciente_id
                             and a.clave_evento = 'cita:' || ci.id || ':v' || ci.version || ':recordatorio:24h')
        order by ci.inicio
        limit 200`,
    );
    for (const r of rows) {
      const manana = diaCaracas(r.inicio) !== diaCaracas(new Date());
      const donde = r.domicilio ? 'en tu dirección' : `en ${r.lugar}${r.direccion ? ` (${r.direccion})` : ''}`;
      await this.bd.transaccion((c) =>
        crearAviso(c, {
          usuarioId: r.paciente_id,
          claveEvento: `cita:${r.id}:v${r.version}:recordatorio:24h`,
          tipo: 'cita',
          destino: 'cita',
          citaId: r.id,
          versionCita: r.version,
          titulo: manana ? 'Mañana tienes cita' : 'Hoy tienes cita',
          cuerpo: `${fechaHora(r.inicio)} con ${r.medico}, ${donde}. Si no puedes ir, cancélala en Sanu para liberar la hora.`,
        }),
      );
    }
    return rows.length;
  }

  /**
   * Al final del día, un solo aviso al médico si le quedan citas de hoy sin marcar como «Atendida» o «No
   * asistió». Solo bandeja y teléfono, sin correo. Los días sin citas por cerrar no se le escribe.
   */
  async crearCierres(desdeHora = HORA_CIERRE): Promise<number> {
    const { rows } = await this.bd.pool.query<{ medico_id: string; dia: string; n: number }>(
      `with hoy as (select (now() at time zone $1)::date as dia, extract(hour from now() at time zone $1)::int as hora)
       select ci.medico_id, to_char(h.dia, 'YYYY-MM-DD') as dia, count(*)::int as n
         from hoy h
         join cita ci on ci.estado = 'confirmada' and ci.fin <= now()
                     and ci.inicio >= (h.dia::timestamp at time zone $1)
        where h.hora >= $2
          and not exists (select 1 from aviso a
                           where a.usuario_id = ci.medico_id and a.clave_evento = 'cierre:' || to_char(h.dia, 'YYYY-MM-DD'))
        group by ci.medico_id, h.dia
        limit 500`,
      [ZONA_HORARIA, desdeHora],
    );
    for (const r of rows) {
      const una = r.n === 1;
      await this.bd.transaccion((c) =>
        crearAviso(c, {
          usuarioId: r.medico_id,
          claveEvento: `cierre:${r.dia}`,
          tipo: 'cita',
          destino: 'cita',
          titulo: una ? 'Tienes una cita de hoy sin cerrar' : `Tienes ${r.n} citas de hoy sin cerrar`,
          cuerpo: `Marca en tu Agenda si ${una ? 'el paciente fue atendido' : 'los pacientes fueron atendidos'} o no ${una ? 'asistió' : 'asistieron'}.`,
        }),
      );
    }
    return rows.length;
  }

  async enviarPendientes(): Promise<number> {
    // Un envío que se quedó en «enviando» (la API se reinició a mitad) vuelve a la cola.
    await this.bd.pool.query(
      `update envio_aviso set estado = 'pendiente'
        where canal = 'correo' and estado = 'enviando' and ultimo_intento_en < now() - interval '10 minutes'`,
    );
    const { rows } = await this.bd.pool.query<Envio>(
      `with tomados as (
         update envio_aviso e set estado = 'enviando', intentos = e.intentos + 1, ultimo_intento_en = now()
          where e.id in (select e2.id from envio_aviso e2 join aviso a2 on a2.id = e2.aviso_id
                          where e2.canal = 'correo' and e2.estado = 'pendiente'
                            and (e2.ultimo_intento_en is null or e2.ultimo_intento_en < now() - make_interval(mins => e2.intentos * 2))
                          order by a2.creado_en
                          limit ${POR_PASADA}
                          for update of e2 skip locked)
          returning e.id, e.aviso_id, e.intentos)
       select t.id, t.aviso_id, t.intentos, a.titulo, a.cuerpo, a.destino::text as destino, a.clave_evento, a.version_cita,
              a.creado_en > now() - make_interval(hours => ${HORAS_VIGENCIA}) as vigente,
              u.correo, u.nombre, u.rol::text as rol, u.avisos_correo,
              ci.estado::text as cita_estado, ci.version as cita_version, ci.inicio > now() as cita_futura
         from tomados t
         join aviso a on a.id = t.aviso_id
         join usuario u on u.id = a.usuario_id
         left join cita ci on ci.id = a.cita_id`,
    );
    let enviados = 0;
    for (const e of rows) {
      const descarte = this.motivoDescarte(e);
      if (descarte) {
        await this.marcar(e.id, 'descartado', descarte);
        continue;
      }
      const ok = await this.correo.enviar(this.mensaje(e));
      if (ok) {
        enviados++;
        await this.marcar(e.id, 'enviado', null);
      } else if (!this.correo.configurado) {
        // Fuera de producción sin proveedor: el mensaje quedó en el registro local; no se reintenta.
        await this.marcar(e.id, 'descartado', 'correo sin configurar');
      } else {
        await this.marcar(e.id, e.intentos >= MAXIMO_INTENTOS ? 'fallido' : 'pendiente', 'el proveedor no lo aceptó');
      }
    }
    return enviados;
  }

  private motivoDescarte(e: Envio): string | null {
    if (!e.avisos_correo) return 'desactivado por la persona';
    if (this.correo.configurado && esDireccionDePrueba(e.correo)) return 'dirección de demostración';
    if (!e.vigente) return 'aviso demasiado viejo';
    if (e.clave_evento.endsWith(':recordatorio:24h')) {
      if (e.cita_estado !== 'confirmada' || e.cita_version !== e.version_cita || !e.cita_futura) return 'la cita cambió';
    }
    return null;
  }

  private mensaje(e: Envio): Parameters<Correo['enviar']>[0] {
    const web = urlWeb();
    const nombre = e.nombre.trim().split(/\s+/)[0] || e.nombre;
    return {
      para: e.correo,
      asunto: e.titulo,
      parrafos: [`Hola, ${nombre}:`, e.cuerpo],
      boton: { texto: 'Abrir en Sanu', url: `${web}${rutaDe(e.destino, e.rol)}` },
      pie: `Recibes este correo por tu cuenta de Sanu. Si prefieres ver estos avisos solo en la app, desactívalos en tu perfil: ${web}/perfil`,
      idempotencia: `aviso-${e.aviso_id}`,
    };
  }

  private async marcar(id: string, estado: 'enviado' | 'pendiente' | 'fallido' | 'descartado', error: string | null) {
    await this.bd.pool.query(`update envio_aviso set estado = $2, error = $3 where id = $1`, [id, estado, error]);
  }
}
