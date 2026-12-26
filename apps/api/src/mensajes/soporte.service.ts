import { HttpStatus, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import type { UsuarioSesion } from '../auth/auth.service';
import { avisarMensaje } from '../citas/avisos';
import { Almacen } from '../comun/almacen';
import { cifrar, descifrar } from '../comun/cifrado';
import { ErrorNegocio } from '../comun/errores';
import { BaseDatos } from '../db/db.module';
import type { esquemaMensaje, MensajeVisible, ResumenConversacion } from './mensajes.service';

/**
 * Identificador con el que pacientes, profesionales y negocios ven al equipo de Sanu en su Bandeja: el
 * chat de la app lo trata como una conversación más.
 */
export const EQUIPO_ID = '00000000-0000-4000-8000-000000000000';
export const NOMBRE_EQUIPO = 'Equipo de Sanu';

const ROL: Record<string, string> = { paciente: 'Paciente', medico: 'Profesional', negocio: 'Negocio', admin: 'Equipo' };

interface Fila {
  usuario_id: string;
  nombre: string;
  rol: string;
  correo: string;
  foto: string | null;
  ultimo_cifrado: string | null;
  ultimo_equipo: boolean | null;
  ultimo_en: Date | null;
  no_leidos: number;
}

/**
 * Conversación de cada usuario con el equipo de Sanu. Del lado del usuario es una sola («Equipo de Sanu»);
 * del lado del equipo, una por usuario, compartida por todos los administradores.
 */
@Injectable()
export class SoporteService {
  constructor(
    private readonly base: BaseDatos,
    private readonly almacen: Almacen,
  ) {}

  // ---- Lado del usuario ----------------------------------------------------

  /** La conversación con el equipo, tal como la ve el usuario (aunque aún no tenga mensajes). */
  async resumenUsuario(usuario: UsuarioSesion): Promise<ResumenConversacion> {
    const [f] = await this.filas(usuario.id, 'usuario');
    return this.resumenDelUsuario(f);
  }

  async conversacionUsuario(usuario: UsuarioSesion) {
    const resumen = await this.resumenUsuario(usuario);
    const mensajes = await this.mensajes(usuario.id, false);
    if (resumen.noLeidos > 0) {
      await this.base.pool.query(`update conversacion_soporte set leido_usuario_en = now() where usuario_id = $1`, [usuario.id]);
    }
    return { conversacion: { ...resumen, noLeidos: 0 }, mensajes };
  }

  async enviarUsuario(usuario: UsuarioSesion, datos: z.infer<typeof esquemaMensaje>): Promise<MensajeVisible> {
    return this.guardar(usuario.id, usuario.id, false, datos);
  }

  // ---- Lado del equipo -----------------------------------------------------

  /** Conversaciones con mensajes, las más recientes primero. */
  async listaEquipo(): Promise<ResumenConversacion[]> {
    const filas = await this.filas(null, 'equipo');
    return filas.map((f) => this.resumenDelEquipo(f));
  }

  /** La conversación con un usuario (la crea vacía en la vista si aún no escribió nadie). */
  async conversacionEquipo(admin: UsuarioSesion, usuarioId: string) {
    const [f] = await this.filas(usuarioId, 'equipo');
    if (!f) throw this.noEncontrado();
    const mensajes = await this.mensajes(usuarioId, true);
    if (f.no_leidos > 0) {
      await this.base.pool.query(`update conversacion_soporte set leido_equipo_en = now() where usuario_id = $1`, [usuarioId]);
    }
    return { conversacion: { ...this.resumenDelEquipo(f), noLeidos: 0 }, mensajes };
  }

  async enviarEquipo(admin: UsuarioSesion, usuarioId: string, datos: z.infer<typeof esquemaMensaje>): Promise<MensajeVisible> {
    const [f] = await this.filas(usuarioId, 'equipo');
    if (!f) throw this.noEncontrado();
    return this.guardar(usuarioId, admin.id, true, datos);
  }

  /** No leídos: para el usuario, lo que escribió el equipo; para el equipo, lo que escribieron todos. */
  async noLeidos(usuario: UsuarioSesion): Promise<number> {
    const { rows } =
      usuario.rol === 'admin'
        ? await this.base.pool.query<{ n: number }>(
            `select count(*)::int as n from conversacion_soporte cs join mensaje_soporte m on m.conversacion_id = cs.id
              where not m.del_equipo and m.creado_en > coalesce(cs.leido_equipo_en, '-infinity')`,
          )
        : await this.base.pool.query<{ n: number }>(
            `select count(*)::int as n from conversacion_soporte cs join mensaje_soporte m on m.conversacion_id = cs.id
              where cs.usuario_id = $1 and m.del_equipo and m.creado_en > coalesce(cs.leido_usuario_en, '-infinity')`,
            [usuario.id],
          );
    return rows[0].n;
  }

  /** Mensaje del formulario de contacto de alguien con sesión: entra en su conversación con el equipo. */
  async desdeContacto(c: Pick<PoolClient, 'query'>, usuarioId: string, texto: string): Promise<void> {
    const { rows } = await c.query<{ id: string }>(`select gen_random_uuid() as id`);
    await this.insertar(c, usuarioId, usuarioId, false, rows[0].id, texto);
  }

  // -------------------------------------------------------------------------

  private async guardar(usuarioId: string, autorId: string, delEquipo: boolean, datos: z.infer<typeof esquemaMensaje>) {
    return this.base.transaccion(async (c) => {
      const previo = await c.query<{ autor_id: string | null; contenido_cifrado: string; creado_en: Date }>(
        `select autor_id, contenido_cifrado, creado_en from mensaje_soporte where id = $1`,
        [datos.id],
      );
      if (previo.rows[0]) {
        // Reenvío del mismo mensaje: se devuelve el guardado. Un id ajeno no se acepta.
        if (previo.rows[0].autor_id !== autorId) {
          throw new ErrorNegocio('mensaje_repetido', 'No pudimos enviar el mensaje. Inténtalo de nuevo.');
        }
        return { id: datos.id, texto: descifrar(previo.rows[0].contenido_cifrado), deMi: true, creadoEn: previo.rows[0].creado_en.toISOString() };
      }
      const creadoEn = await this.insertar(c, usuarioId, autorId, delEquipo, datos.id, datos.texto);
      return { id: datos.id, texto: datos.texto, deMi: true, creadoEn: creadoEn.toISOString() };
    });
  }

  private async insertar(c: Pick<PoolClient, 'query'>, usuarioId: string, autorId: string, delEquipo: boolean, id: string, texto: string) {
    const { rows } = await c.query<{ id: string }>(
      `insert into conversacion_soporte (usuario_id) values ($1)
       on conflict (usuario_id) do update set usuario_id = excluded.usuario_id returning id`,
      [usuarioId],
    );
    const conversacionId = rows[0].id;
    const insertado = await c.query<{ creado_en: Date }>(
      `insert into mensaje_soporte (id, conversacion_id, autor_id, del_equipo, contenido_cifrado)
       values ($1, $2, $3, $4, $5) returning creado_en`,
      [id, conversacionId, autorId, delEquipo, cifrar(texto)],
    );
    const creadoEn = insertado.rows[0].creado_en;
    // Quien escribe ya leyó lo anterior.
    await c.query(
      `update conversacion_soporte set ultimo_mensaje_en = $2, ${delEquipo ? 'leido_equipo_en' : 'leido_usuario_en'} = $2 where id = $1`,
      [conversacionId, creadoEn],
    );
    if (delEquipo) await avisarMensaje(c, usuarioId, EQUIPO_ID);
    return creadoEn;
  }

  private async mensajes(usuarioId: string, vistaEquipo: boolean): Promise<MensajeVisible[]> {
    const { rows } = await this.base.pool.query<{ id: string; del_equipo: boolean; contenido_cifrado: string; creado_en: Date }>(
      `select * from (
         select m.id, m.del_equipo, m.contenido_cifrado, m.creado_en
           from mensaje_soporte m join conversacion_soporte cs on cs.id = m.conversacion_id
          where cs.usuario_id = $1 order by m.creado_en desc limit 200
       ) t order by creado_en asc`,
      [usuarioId],
    );
    return rows.map((m) => ({
      id: m.id,
      texto: descifrar(m.contenido_cifrado),
      deMi: m.del_equipo === vistaEquipo,
      creadoEn: m.creado_en.toISOString(),
    }));
  }

  /**
   * Filas de conversación. `usuario`: la del usuario dado. `equipo`: la del usuario dado o, sin usuario,
   * todas las que tienen mensajes. Nunca la de un administrador.
   */
  private async filas(usuarioId: string | null, vista: 'usuario' | 'equipo'): Promise<Fila[]> {
    const leido = vista === 'equipo' ? 'cs.leido_equipo_en' : 'cs.leido_usuario_en';
    const ajeno = vista === 'equipo' ? 'not m.del_equipo' : 'm.del_equipo';
    const { rows } = await this.base.pool.query<Fila>(
      `select u.id as usuario_id, u.nombre, u.rol, u.correo, u.foto,
              ult.contenido_cifrado as ultimo_cifrado, ult.del_equipo as ultimo_equipo, ult.creado_en as ultimo_en,
              coalesce((select count(*)::int from mensaje_soporte m
                         where m.conversacion_id = cs.id and ${ajeno}
                           and m.creado_en > coalesce(${leido}, '-infinity')), 0) as no_leidos
         from usuario u
         left join conversacion_soporte cs on cs.usuario_id = u.id
         left join lateral (
           select m.contenido_cifrado, m.del_equipo, m.creado_en from mensaje_soporte m
            where m.conversacion_id = cs.id order by m.creado_en desc limit 1
         ) ult on true
        where u.rol <> 'admin'
          and ($1::uuid is not null and u.id = $1::uuid or $1::uuid is null and ult.creado_en is not null)
        order by ult.creado_en desc nulls last
        limit 300`,
      [usuarioId],
    );
    return rows;
  }

  private resumenDelUsuario(f: Fila): ResumenConversacion {
    return {
      contraparteId: EQUIPO_ID,
      nombre: NOMBRE_EQUIPO,
      fotoUrl: null,
      detalle: 'Soporte: dudas, problemas o sugerencias',
      ultimoMensaje: this.ultimo(f, false),
      noLeidos: f.no_leidos,
      cerrada: false,
      puedeEscribir: true,
      motivoBloqueo: null,
      proximaCita: null,
      tipo: 'soporte',
    };
  }

  private resumenDelEquipo(f: Fila): ResumenConversacion {
    return {
      contraparteId: f.usuario_id,
      nombre: f.nombre,
      fotoUrl: f.foto ? this.almacen.url(f.foto) : null,
      detalle: `${ROL[f.rol] ?? f.rol} · ${f.correo}`,
      ultimoMensaje: this.ultimo(f, true),
      noLeidos: f.no_leidos,
      cerrada: false,
      puedeEscribir: true,
      motivoBloqueo: null,
      proximaCita: null,
      tipo: 'soporte',
    };
  }

  private ultimo(f: Fila, vistaEquipo: boolean) {
    return f.ultimo_cifrado && f.ultimo_en
      ? { texto: descifrar(f.ultimo_cifrado), deMi: f.ultimo_equipo === vistaEquipo, creadoEn: f.ultimo_en.toISOString() }
      : null;
  }

  private noEncontrado() {
    return new ErrorNegocio('usuario_no_encontrado', 'No encontramos a esa persona.', HttpStatus.NOT_FOUND);
  }
}
