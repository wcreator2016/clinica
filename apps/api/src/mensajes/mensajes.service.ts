import { HttpStatus, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { UsuarioSesion } from '../auth/auth.service';
import { avisarMensaje } from '../citas/avisos';
import { Almacen } from '../comun/almacen';
import { cifrar, descifrar } from '../comun/cifrado';
import { ErrorNegocio } from '../comun/errores';
import { BaseDatos } from '../db/db.module';

export const esquemaMensaje = z.object({
  /** Lo genera la app: si reenvía el mismo mensaje, no se duplica. */
  id: z.uuid(),
  texto: z
    .string()
    .trim()
    .min(1, 'Escribe un mensaje.')
    .max(2000, 'El mensaje puede tener como máximo 2000 caracteres.'),
});

/** Estados de cita que abren la conversación: la primera cita confirmada basta (aunque ya haya pasado). */
const ESTADOS_QUE_ABREN = `('confirmada', 'cambio_propuesto', 'atendida', 'no_asistio')`;

type Rol = 'paciente' | 'medico';

interface Pareja {
  pacienteId: string;
  medicoId: string;
}

export interface ResumenConversacion {
  contraparteId: string;
  nombre: string;
  fotoUrl: string | null;
  /** Especialidad del médico o, para el médico, «Paciente». */
  detalle: string;
  ultimoMensaje: { texto: string; deMi: boolean; creadoEn: string } | null;
  noLeidos: number;
  cerrada: boolean;
  puedeEscribir: boolean;
  /** Por qué no se puede escribir, listo para mostrar. */
  motivoBloqueo: string | null;
  proximaCita: string | null;
  /** `cita`: con un médico o un paciente; `soporte`: con el equipo de Sanu. */
  tipo: 'cita' | 'soporte';
}

export interface MensajeVisible {
  id: string;
  texto: string;
  deMi: boolean;
  creadoEn: string;
}

interface FilaResumen {
  contraparte_id: string;
  nombre: string;
  foto: string | null;
  especialidad: string | null;
  ultimo_cifrado: string | null;
  ultimo_autor: string | null;
  ultimo_en: Date | null;
  no_leidos: number;
  cerrada_en: Date | null;
  habilitada: boolean;
  cita_tras_cierre: boolean;
  proxima_cita: Date | null;
}

/** Columnas propias y de la otra parte según quién pregunta (nombres fijos, nunca del usuario). */
function lados(rol: Rol) {
  return rol === 'medico'
    ? { yo: 'medico_id', otro: 'paciente_id', leido: 'leido_medico_en', leidoOtro: 'leido_paciente_en' }
    : { yo: 'paciente_id', otro: 'medico_id', leido: 'leido_paciente_en', leidoOtro: 'leido_medico_en' };
}

function rolDe(usuario: UsuarioSesion): Rol {
  if (usuario.rol === 'medico' || usuario.rol === 'paciente') return usuario.rol;
  throw new ErrorNegocio('sin_mensajes', 'Los mensajes son entre pacientes y médicos.', HttpStatus.FORBIDDEN);
}

@Injectable()
export class MensajesService {
  constructor(
    private readonly base: BaseDatos,
    private readonly almacen: Almacen,
  ) {}

  /**
   * Conversaciones del usuario: las que ya tienen mensajes y las parejas con alguna cita confirmada,
   * aunque todavía nadie haya escrito. Las más recientes primero.
   */
  async lista(usuario: UsuarioSesion): Promise<ResumenConversacion[]> {
    const rol = rolDe(usuario);
    const filas = await this.consultarResumenes(rol, usuario.id, null);
    return filas.map((f) => this.resumen(rol, usuario.id, f));
  }

  /** Mensajes con una persona (los 200 últimos) y marca la conversación como leída. */
  async conversacion(usuario: UsuarioSesion, contraparteId: string) {
    const rol = rolDe(usuario);
    const [fila] = await this.consultarResumenes(rol, usuario.id, contraparteId);
    if (!fila) throw this.noEncontrada();
    const l = lados(rol);
    const { rows } = await this.base.pool.query<{ id: string; autor_id: string; contenido_cifrado: string; creado_en: Date }>(
      `select * from (
         select m.id, m.autor_id, m.contenido_cifrado, m.creado_en
           from mensaje m join conversacion cv on cv.id = m.conversacion_id
          where cv.${l.yo} = $1 and cv.${l.otro} = $2
          order by m.creado_en desc limit 200
       ) t order by creado_en asc`,
      [usuario.id, contraparteId],
    );
    if (fila.no_leidos > 0) {
      await this.base.pool.query(
        `update conversacion set ${l.leido} = now() where ${l.yo} = $1 and ${l.otro} = $2`,
        [usuario.id, contraparteId],
      );
    }
    const mensajes: MensajeVisible[] = rows.map((m) => ({
      id: m.id,
      texto: descifrar(m.contenido_cifrado),
      deMi: m.autor_id === usuario.id,
      creadoEn: m.creado_en.toISOString(),
    }));
    return { conversacion: { ...this.resumen(rol, usuario.id, fila), noLeidos: 0 }, mensajes };
  }

  /** Envía un mensaje. Si la app reenvía el mismo `id`, devuelve el ya guardado sin duplicarlo. */
  async enviar(usuario: UsuarioSesion, contraparteId: string, datos: z.infer<typeof esquemaMensaje>): Promise<MensajeVisible> {
    const rol = rolDe(usuario);
    const pareja: Pareja =
      rol === 'medico' ? { pacienteId: contraparteId, medicoId: usuario.id } : { pacienteId: usuario.id, medicoId: contraparteId };

    return this.base.transaccion(async (c) => {
      const repetido = await this.mensajeExistente(c, datos.id, usuario.id);
      if (repetido) return repetido;

      const estado = await this.estadoPareja(c, pareja);
      if (!estado.habilitada) throw this.noEncontrada();
      if (rol === 'paciente' && estado.cerradaEn && !estado.citaTrasCierre) {
        throw new ErrorNegocio(
          'conversacion_cerrada',
          'El médico cerró esta conversación. Podrás escribirle de nuevo cuando tengas otra cita con él.',
        );
      }

      // Crea la conversación con el primer mensaje y bloquea la fila para ordenar los envíos simultáneos.
      const { rows } = await c.query<{ id: string }>(
        `insert into conversacion (paciente_id, medico_id) values ($1, $2)
         on conflict (paciente_id, medico_id) do update set paciente_id = excluded.paciente_id
         returning id`,
        [pareja.pacienteId, pareja.medicoId],
      );
      const conversacionId = rows[0].id;
      await c.query(`select 1 from conversacion where id = $1 for update`, [conversacionId]);

      const l = lados(rol);
      const insertado = await c.query<{ creado_en: Date }>(
        `insert into mensaje (id, conversacion_id, autor_id, contenido_cifrado) values ($1, $2, $3, $4)
         on conflict (id) do nothing returning creado_en`,
        [datos.id, conversacionId, usuario.id, cifrar(datos.texto)],
      );
      if (!insertado.rowCount) {
        // El id ya existe en otra parte: no es un reenvío de este usuario.
        throw new ErrorNegocio('mensaje_repetido', 'No pudimos enviar el mensaje. Inténtalo de nuevo.');
      }
      const creadoEn = insertado.rows[0].creado_en;
      // Escribir reabre la conversación (el médico la reabre al escribir; el paciente, si tiene una cita nueva).
      await c.query(
        `update conversacion set ultimo_mensaje_en = $2, ${l.leido} = $2, cerrada_en = null where id = $1`,
        [conversacionId, creadoEn],
      );
      await avisarMensaje(c, contraparteId, usuario.id);
      return { id: datos.id, texto: datos.texto, deMi: true, creadoEn: creadoEn.toISOString() };
    });
  }

  /** El médico cierra o reabre la conversación con un paciente. */
  async cerrar(medico: UsuarioSesion, pacienteId: string, cerrar: boolean): Promise<void> {
    const estado = await this.estadoPareja(this.base.pool, { pacienteId, medicoId: medico.id });
    if (!estado.habilitada) throw this.noEncontrada();
    await this.base.pool.query(
      `insert into conversacion (paciente_id, medico_id, cerrada_en) values ($1, $2, case when $3 then now() end)
       on conflict (paciente_id, medico_id) do update set cerrada_en = case when $3 then now() end`,
      [pacienteId, medico.id, cerrar],
    );
  }

  /** Cuántos mensajes y avisos sin leer tiene el usuario (para la insignia del menú). */
  async noLeidos(usuario: UsuarioSesion): Promise<{ mensajes: number; avisos: number }> {
    const avisos = await this.base.pool.query<{ n: number }>(
      `select count(*)::int as n from aviso where usuario_id = $1 and leido_en is null`,
      [usuario.id],
    );
    if (usuario.rol !== 'medico' && usuario.rol !== 'paciente') return { mensajes: 0, avisos: avisos.rows[0].n };
    const l = lados(usuario.rol);
    const mensajes = await this.base.pool.query<{ n: number }>(
      `select count(*)::int as n
         from conversacion cv join mensaje m on m.conversacion_id = cv.id
        where cv.${l.yo} = $1 and m.autor_id <> $1 and m.creado_en > coalesce(cv.${l.leido}, '-infinity')`,
      [usuario.id],
    );
    return { mensajes: mensajes.rows[0].n, avisos: avisos.rows[0].n };
  }

  // -------------------------------------------------------------------------

  private async consultarResumenes(rol: Rol, yoId: string, contraparteId: string | null): Promise<FilaResumen[]> {
    const l = lados(rol);
    const { rows } = await this.base.pool.query<FilaResumen>(
      `with parejas as (
         select distinct ci.${l.otro} as otro from cita ci
          where ci.${l.yo} = $1 and ci.estado in ${ESTADOS_QUE_ABREN}
         union
         select cv.${l.otro} from conversacion cv where cv.${l.yo} = $1
       )
       select p.otro as contraparte_id, u.nombre, u.foto,
              (select e.nombre from medico_especialidad me join especialidad e on e.id = me.especialidad_id
                where me.medico_id = u.id order by e.nombre limit 1) as especialidad,
              ult.contenido_cifrado as ultimo_cifrado, ult.autor_id as ultimo_autor, ult.creado_en as ultimo_en,
              coalesce((select count(*)::int from mensaje m
                         where m.conversacion_id = cv.id and m.autor_id <> $1
                           and m.creado_en > coalesce(cv.${l.leido}, '-infinity')), 0) as no_leidos,
              cv.cerrada_en,
              exists (select 1 from cita ci where ci.${l.yo} = $1 and ci.${l.otro} = p.otro
                         and ci.estado in ${ESTADOS_QUE_ABREN}) as habilitada,
              exists (select 1 from cita ci where ci.${l.yo} = $1 and ci.${l.otro} = p.otro
                         and ci.estado in ${ESTADOS_QUE_ABREN} and ci.creada_en > cv.cerrada_en) as cita_tras_cierre,
              (select min(ci.inicio) from cita ci where ci.${l.yo} = $1 and ci.${l.otro} = p.otro
                  and ci.estado in ('pendiente', 'confirmada', 'cambio_propuesto') and ci.inicio > now()) as proxima_cita
         from parejas p
         join usuario u on u.id = p.otro
         left join conversacion cv on cv.${l.yo} = $1 and cv.${l.otro} = p.otro
         left join lateral (
           select m.contenido_cifrado, m.autor_id, m.creado_en from mensaje m
            where m.conversacion_id = cv.id order by m.creado_en desc limit 1
         ) ult on true
        where ($2::uuid is null or p.otro = $2::uuid)
        order by coalesce(ult.creado_en, cv.creada_en) desc nulls last, u.nombre`,
      [yoId, contraparteId],
    );
    // Sin cita confirmada y sin mensajes previos no hay conversación que mostrar.
    return rows.filter((f) => f.habilitada || f.ultimo_en);
  }

  private resumen(rol: Rol, yoId: string, f: FilaResumen): ResumenConversacion {
    const cerrada = !!f.cerrada_en;
    let motivoBloqueo: string | null = null;
    if (!f.habilitada) motivoBloqueo = 'Ya no tienes citas con esta persona.';
    else if (rol === 'paciente' && cerrada && !f.cita_tras_cierre) {
      motivoBloqueo = 'El médico cerró esta conversación. Podrás escribirle cuando tengas otra cita con él.';
    }
    return {
      contraparteId: f.contraparte_id,
      nombre: f.nombre,
      fotoUrl: f.foto ? this.almacen.url(f.foto) : null,
      detalle: rol === 'paciente' ? (f.especialidad ?? 'Médico') : 'Paciente',
      ultimoMensaje:
        f.ultimo_cifrado && f.ultimo_en
          ? { texto: descifrar(f.ultimo_cifrado), deMi: f.ultimo_autor === yoId, creadoEn: f.ultimo_en.toISOString() }
          : null,
      noLeidos: f.no_leidos,
      cerrada: rol === 'paciente' ? cerrada && !f.cita_tras_cierre : cerrada,
      puedeEscribir: motivoBloqueo === null,
      motivoBloqueo,
      proximaCita: f.proxima_cita ? f.proxima_cita.toISOString() : null,
      tipo: 'cita',
    };
  }

  private async estadoPareja(c: Pick<PoolClient, 'query'>, p: Pareja) {
    const { rows } = await c.query<{ habilitada: boolean; cerrada_en: Date | null; cita_tras_cierre: boolean }>(
      `select exists (select 1 from cita ci where ci.paciente_id = $1 and ci.medico_id = $2
                         and ci.estado in ${ESTADOS_QUE_ABREN}) as habilitada,
              cv.cerrada_en,
              exists (select 1 from cita ci where ci.paciente_id = $1 and ci.medico_id = $2
                         and ci.estado in ${ESTADOS_QUE_ABREN} and ci.creada_en > cv.cerrada_en) as cita_tras_cierre
         from (select 1) x left join conversacion cv on cv.paciente_id = $1 and cv.medico_id = $2`,
      [p.pacienteId, p.medicoId],
    );
    return { habilitada: rows[0].habilitada, cerradaEn: rows[0].cerrada_en, citaTrasCierre: rows[0].cita_tras_cierre };
  }

  private async mensajeExistente(c: PoolClient, id: string, autorId: string): Promise<MensajeVisible | null> {
    const { rows } = await c.query<{ autor_id: string; contenido_cifrado: string; creado_en: Date }>(
      `select autor_id, contenido_cifrado, creado_en from mensaje where id = $1`,
      [id],
    );
    const m = rows[0];
    if (!m) return null;
    if (m.autor_id !== autorId) throw new ErrorNegocio('mensaje_repetido', 'No pudimos enviar el mensaje. Inténtalo de nuevo.');
    return { id, texto: descifrar(m.contenido_cifrado), deMi: true, creadoEn: m.creado_en.toISOString() };
  }

  private noEncontrada() {
    return new ErrorNegocio(
      'conversacion_no_disponible',
      'Solo hay conversación cuando existe una cita confirmada entre ustedes.',
      HttpStatus.NOT_FOUND,
    );
  }
}
