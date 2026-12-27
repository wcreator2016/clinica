import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { z } from 'zod';
import { BaseDatos } from '../db/db.module';
import { ErrorNegocio, PG_UNICO, codigoPg } from '../comun/errores';
import type { PerfilExterno } from './proveedores';
import { titulosDe } from '../registro/titulos';
import { crearNegocio, esquemaDatosNegocio, esquemaLugar, esquemaZona, exigirLugarSegunTipo } from '../registro/negocios';
import { Correo } from '../comun/correo';
import { HORAS_ENLACE, crearEnlaceClave } from './enlaces';

/** «19.083.945» → «V-19083945»; «e 1234567» → «E-1234567». Sin letra se asume venezolano (V). */
export function normalizarCedula(valor: string): string {
  const limpio = valor.toUpperCase().replace(/[\s.]/g, '');
  const m = /^([VE])?-?(\d+)$/.exec(limpio);
  return m ? `${m[1] ?? 'V'}-${m[2]}` : limpio;
}

export const esquemaRegistro = z.object({
  nombre: z.string().trim().min(2, 'Escribe tu nombre completo.').max(120),
  correo: z.email('Escribe un correo válido.').max(200),
  telefono: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, 'Escribe un teléfono válido.')
    .optional(),
  clave: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(200),
  // Se acepta como la escribe la gente («19083945», «V19.083.945», «e-1234567») y se guarda como «V-19083945».
  cedula: z
    .string()
    .trim()
    .transform(normalizarCedula)
    .pipe(z.string().regex(/^[VE]-\d{5,9}$/, 'Escribe la cédula con 5 a 9 números, por ejemplo V-12345678.'))
    .optional(),
  fechaNacimiento: z.iso.date().optional(),
});

/** Alta de un profesional de salud (Sanu Pro): sus datos y con qué se verifica su registro. */
export const esquemaRegistroProfesional = esquemaRegistro.extend({
  telefono: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, 'Escribe un teléfono válido.'),
  cedula: z
    .string()
    .trim()
    .transform(normalizarCedula)
    .pipe(z.string().regex(/^[VE]-\d{5,9}$/, 'Escribe la cédula con 5 a 9 números, por ejemplo V-12345678.')),
  profesion: z.string().regex(/^[a-z-]{1,40}$/, 'Elige tu profesión.'),
  titulo: z.string().trim().min(2).max(60),
  /** Número de registro del MPPS o de colegiatura. */
  matricula: z.string().trim().min(3, 'Escribe tu número de registro (MPPS o colegio).').max(40),
});

/** Alta de un negocio (Sanu Clínica, Farma o Lab): quién lo registra, el negocio y, si no es clínica, dónde está. */
export const esquemaRegistroNegocio = esquemaRegistro
  .omit({ cedula: true, fechaNacimiento: true })
  .extend({
    telefono: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ()-]{7,20}$/, 'Escribe un teléfono válido.'),
    negocio: esquemaDatosNegocio,
    ubicacion: esquemaLugar.optional(),
    zona: esquemaZona.optional(),
  })
  .superRefine((d, ctx) => exigirLugarSegunTipo({ tipo: d.negocio.tipo, ubicacion: d.ubicacion, zona: d.zona }, ctx));

export const esquemaGoogle = z.object({ idToken: z.string().min(20).max(8000) });
export const esquemaFacebook = z.object({ accessToken: z.string().min(20).max(4000) });

export const esquemaOlvido = z.object({ correo: z.email('Escribe un correo válido.').max(200) });
export const esquemaNuevaClave = z.object({
  token: z.string().min(20).max(200),
  clave: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(200),
});

/** Token nativo de FCM. iPhone (APNs) se añadirá con su cuenta de desarrollador. */
export const esquemaTelefono = z.object({ plataforma: z.literal('android'), token: z.string().trim().min(20).max(4096) });

export const esquemaInicio = z.object({
  correo: z.email('Escribe un correo válido.'),
  clave: z.string().min(1, 'Escribe tu contraseña.'),
});

export interface UsuarioSesion {
  id: string;
  rol: 'paciente' | 'medico' | 'admin' | 'negocio';
  nombre: string;
  /** Cuenta de prueba: ve en el directorio los datos de prueba (ver `comun/pruebas.ts`). */
  esPrueba?: boolean;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly base: BaseDatos,
    private readonly correo: Correo,
  ) {}

  private sesionDias = Number(process.env.SESION_DIAS ?? 30);

  /** Alta de paciente con sesión iniciada. */
  async registrarPaciente(datos: z.infer<typeof esquemaRegistro>) {
    const claveHash = await argon2.hash(datos.clave, { type: argon2.argon2id });
    try {
      return await this.base.transaccion(async (c) => {
        const { rows } = await c.query<{ id: string }>(
          `insert into usuario (rol, nombre, correo, telefono, clave_hash)
           values ('paciente', $1, $2, $3, $4) returning id`,
          [datos.nombre, datos.correo.toLowerCase(), datos.telefono ?? null, claveHash],
        );
        const id = rows[0].id;
        await c.query(
          `insert into paciente (usuario_id, cedula, fecha_nacimiento) values ($1, $2, $3)`,
          [id, datos.cedula?.toUpperCase() ?? null, datos.fechaNacimiento ?? null],
        );
        const token = await this.crearSesion(c, id);
        return { token, usuario: { id, rol: 'paciente' as const, nombre: datos.nombre } };
      });
    } catch (error) {
      if (codigoPg(error) === PG_UNICO) {
        throw new ErrorNegocio('correo_en_uso', 'Ya existe una cuenta con ese correo.', HttpStatus.CONFLICT);
      }
      throw error;
    }
  }

  /**
   * Alta de un profesional: la cuenta queda **pendiente** hasta que el equipo de Sanu revise su
   * registro. Ya puede entrar, subir la foto de su documento y preparar consultorios y horarios,
   * pero no aparece en el directorio ni recibe citas hasta que lo aprueben.
   */
  async registrarProfesional(datos: z.infer<typeof esquemaRegistroProfesional>) {
    const titulos = titulosDe(datos.profesion);
    if (!titulos.includes(datos.titulo)) {
      throw new ErrorNegocio('profesion_no_disponible', 'Elige una profesión y un título de la lista.', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const { rows: profesion } = await this.base.pool.query<{ id: string }>(
      `select id from profesion where slug = $1 and activa`,
      [datos.profesion],
    );
    if (!profesion[0]) {
      throw new ErrorNegocio('profesion_no_disponible', 'Esa profesión aún no está abierta en Sanu.', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const claveHash = await argon2.hash(datos.clave, { type: argon2.argon2id });
    try {
      return await this.base.transaccion(async (c) => {
        const { rows } = await c.query<{ id: string }>(
          `insert into usuario (rol, nombre, correo, telefono, clave_hash)
           values ('medico', $1, $2, $3, $4) returning id`,
          [datos.nombre, datos.correo.toLowerCase(), datos.telefono, claveHash],
        );
        const id = rows[0].id;
        await c.query(
          `insert into medico (usuario_id, estado, profesion, profesion_id, cedula, matricula)
           values ($1, 'pendiente', $2, $3, $4, $5)`,
          [id, datos.titulo, profesion[0].id, datos.cedula, datos.matricula],
        );
        const token = await this.crearSesion(c, id);
        return { token, usuario: { id, rol: 'medico' as const, nombre: datos.nombre } };
      });
    } catch (error) {
      if (codigoPg(error) === PG_UNICO) {
        throw new ErrorNegocio('correo_en_uso', 'Ya existe una cuenta con ese correo.', HttpStatus.CONFLICT);
      }
      throw error;
    }
  }

  /** Crea la cuenta de un negocio pendiente de revisión, con su ficha oculta, y devuelve la sesión. */
  async registrarNegocio(datos: z.infer<typeof esquemaRegistroNegocio>) {
    const claveHash = await argon2.hash(datos.clave, { type: argon2.argon2id });
    try {
      return await this.base.transaccion(async (c) => {
        const { rows } = await c.query<{ id: string }>(
          `insert into usuario (rol, nombre, correo, telefono, clave_hash)
           values ('negocio', $1, $2, $3, $4) returning id`,
          [datos.nombre, datos.correo.toLowerCase(), datos.telefono, claveHash],
        );
        const id = rows[0].id;
        await crearNegocio(c, id, { ...datos.negocio, ubicacion: datos.ubicacion, zona: datos.zona });
        const token = await this.crearSesion(c, id);
        return { token, usuario: { id, rol: 'negocio' as const, nombre: datos.nombre } };
      });
    } catch (error) {
      if (codigoPg(error) === PG_UNICO) {
        throw new ErrorNegocio('correo_en_uso', 'Ya existe una cuenta con ese correo.', HttpStatus.CONFLICT);
      }
      throw error;
    }
  }

  async iniciarSesion(datos: z.infer<typeof esquemaInicio>) {
    const { rows } = await this.base.pool.query<UsuarioSesion & { clave_hash: string | null }>(
      `select id, rol, nombre, es_prueba as "esPrueba", clave_hash from usuario where lower(correo) = lower($1)`,
      [datos.correo],
    );
    const usuario = rows[0];
    // Se verifica siempre un hash para no delatar qué correos existen por el tiempo de respuesta.
    // Las cuentas creadas con Google o Facebook no tienen contraseña: fallan igual que una incorrecta.
    const valida = usuario?.clave_hash
      ? await argon2.verify(usuario.clave_hash, datos.clave)
      : await argon2.verify(await hashFicticio(), datos.clave).then(() => false);
    if (!usuario || !valida) {
      throw new ErrorNegocio('credenciales_invalidas', 'Correo o contraseña incorrectos.', HttpStatus.UNAUTHORIZED);
    }
    const cliente = await this.base.pool.connect();
    try {
      const token = await this.crearSesion(cliente, usuario.id);
      return { token, usuario: { id: usuario.id, rol: usuario.rol, nombre: usuario.nombre, esPrueba: usuario.esPrueba } };
    } finally {
      cliente.release();
    }
  }

  /**
   * Entrar con Google o Facebook. Si la identidad ya existe, inicia sesión; si no, la enlaza a la
   * cuenta con el mismo correo (solo si el proveedor lo garantiza) o crea una cuenta de paciente.
   */
  async accesoExterno(perfil: PerfilExterno): Promise<{ token: string; usuario: UsuarioSesion; nueva: boolean }> {
    try {
      return await this.intentarAccesoExterno(perfil);
    } catch (error) {
      // Dos primeros accesos a la vez: el segundo choca con el índice único y, al repetir, encuentra la cuenta.
      if (codigoPg(error) === PG_UNICO) return this.intentarAccesoExterno(perfil);
      throw error;
    }
  }

  private intentarAccesoExterno(perfil: PerfilExterno) {
    return this.base.transaccion(async (c) => {
      const conocida = await c.query<UsuarioSesion>(
        `select u.id, u.rol, u.nombre
           from identidad_externa i join usuario u on u.id = i.usuario_id
          where i.proveedor = $1 and i.sujeto = $2`,
        [perfil.proveedor, perfil.sujeto],
      );
      if (conocida.rows[0]) {
        const usuario = conocida.rows[0];
        return { token: await this.crearSesion(c, usuario.id), usuario, nueva: false };
      }

      const nombreProveedor = perfil.proveedor === 'google' ? 'Google' : 'Facebook';
      if (!perfil.correo) {
        throw new ErrorNegocio(
          'correo_requerido',
          `Tu cuenta de ${nombreProveedor} no comparte un correo. Regístrate con tu correo o con otra opción.`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }

      const existente = await c.query<UsuarioSesion>(
        `select id, rol, nombre from usuario where lower(correo) = lower($1)`,
        [perfil.correo],
      );
      if (existente.rows[0]) {
        if (!perfil.correoVerificado) {
          throw new ErrorNegocio(
            'correo_en_uso',
            `Ya existe una cuenta con el correo de tu ${nombreProveedor}. Entra con tu correo y contraseña.`,
            HttpStatus.CONFLICT,
          );
        }
        const usuario = existente.rows[0];
        await this.enlazar(c, usuario.id, perfil);
        return { token: await this.crearSesion(c, usuario.id), usuario, nueva: false };
      }

      const nombre = perfil.nombre?.trim() || perfil.correo.split('@')[0];
      const { rows } = await c.query<{ id: string }>(
        `insert into usuario (rol, nombre, correo, clave_hash) values ('paciente', $1, $2, null) returning id`,
        [nombre, perfil.correo],
      );
      const id = rows[0].id;
      await c.query(`insert into paciente (usuario_id) values ($1)`, [id]);
      await this.enlazar(c, id, perfil);
      return { token: await this.crearSesion(c, id), usuario: { id, rol: 'paciente' as const, nombre }, nueva: true };
    });
  }

  private async enlazar(c: { query: (texto: string, valores: unknown[]) => Promise<unknown> }, usuarioId: string, perfil: PerfilExterno) {
    await c.query(
      `insert into identidad_externa (usuario_id, proveedor, sujeto, correo) values ($1, $2, $3, $4)`,
      [usuarioId, perfil.proveedor, perfil.sujeto, perfil.correo],
    );
  }

  /**
   * «Olvidé mi contraseña»: si el correo es de una cuenta, le manda un enlace de un solo uso. La
   * respuesta es la misma exista o no, para no delatar qué correos están registrados. Sirve también a
   * quien entró con Google o Facebook y quiere una contraseña.
   */
  async pedirEnlaceClave(correo: string): Promise<void> {
    const { rows } = await this.base.pool.query<{ id: string; nombre: string; correo: string }>(
      `select id, nombre, correo from usuario where lower(correo) = lower($1)`,
      [correo],
    );
    const u = rows[0];
    if (!u) return;
    const url = await crearEnlaceClave(this.base.pool, u.id, 'recuperar');
    await this.correo.enviar({
      para: u.correo,
      asunto: 'Cambia tu contraseña de Sanu',
      parrafos: [
        `Hola, ${u.nombre.split(' ')[0]}.`,
        `Pediste cambiar la contraseña de tu cuenta de Sanu. El enlace sirve una sola vez y vence en ${HORAS_ENLACE.recuperar === 1 ? 'una hora' : `${HORAS_ENLACE.recuperar} horas`}.`,
        'Si no lo pediste tú, ignora este correo: tu contraseña no cambia.',
      ],
      boton: { texto: 'Elegir contraseña nueva', url },
    });
  }

  /** Datos para la página del enlace: a quién pertenece y si sigue sirviendo. */
  async revisarEnlaceClave(token: string) {
    const { rows } = await this.base.pool.query<{ nombre: string; correo: string; motivo: 'recuperar' | 'invitacion' }>(
      `select u.nombre, u.correo, e.motivo
         from enlace_clave e join usuario u on u.id = e.usuario_id
        where e.token_hash = $1 and e.usado_en is null and e.expira_en > now()`,
      [hashToken(token)],
    );
    if (!rows[0]) throw enlaceNoValido();
    return rows[0];
  }

  /**
   * Fija la contraseña con un enlace válido y lo gasta. Cierra todas las sesiones abiertas (por si
   * alguien más tenía la cuenta) y abre una nueva para quien la acaba de elegir.
   */
  async fijarClave(datos: z.infer<typeof esquemaNuevaClave>) {
    const claveHash = await argon2.hash(datos.clave, { type: argon2.argon2id });
    return this.base.transaccion(async (c) => {
      const { rows } = await c.query<{ id: string; usuario_id: string }>(
        `select id, usuario_id from enlace_clave
          where token_hash = $1 and usado_en is null and expira_en > now()
          for update`,
        [hashToken(datos.token)],
      );
      const enlace = rows[0];
      if (!enlace) throw enlaceNoValido();
      await c.query(`update enlace_clave set usado_en = now() where usuario_id = $1 and usado_en is null`, [enlace.usuario_id]);
      const { rows: usuarios } = await c.query<UsuarioSesion>(
        `update usuario set clave_hash = $2 where id = $1 returning id, rol, nombre, es_prueba as "esPrueba"`,
        [enlace.usuario_id, claveHash],
      );
      await c.query(`update sesion set revocada_en = now() where usuario_id = $1 and revocada_en is null`, [enlace.usuario_id]);
      const token = await this.crearSesion(c, enlace.usuario_id);
      return { token, usuario: usuarios[0] };
    });
  }

  async cerrarSesion(token: string): Promise<void> {
    await this.base.pool.query(
      `with cerrada as (update sesion set revocada_en = now() where token_hash = $1 returning id)
       delete from dispositivo where sesion_id in (select id from cerrada)`,
      [hashToken(token)],
    );
  }

  /**
   * Une el teléfono a la sesión abierta para mandarle notificaciones. Un teléfono tiene un solo dueño: si
   * entró otra persona se crea de nuevo, así lo que estaba en cola para la anterior no le llega a ella.
   */
  async registrarTelefono(token: string, usuarioId: string, datos: z.infer<typeof esquemaTelefono>): Promise<void> {
    await this.base.transaccion(async (c) => {
      const { rows } = await c.query<{ id: string }>(`select id from sesion where token_hash = $1`, [hashToken(token)]);
      const sesionId = rows[0].id;
      await c.query(
        `delete from dispositivo where (token_push = $1 and usuario_id <> $2) or (sesion_id = $3 and token_push <> $1)`,
        [datos.token, usuarioId, sesionId],
      );
      await c.query(
        `insert into dispositivo (usuario_id, sesion_id, plataforma, token_push) values ($1, $2, $3, $4)
         on conflict (token_push) do update set usuario_id = excluded.usuario_id, sesion_id = excluded.sesion_id`,
        [usuarioId, sesionId, datos.plataforma, datos.token],
      );
    });
  }

  /** Devuelve el usuario de un token vigente, o `null`. */
  async usuarioDeToken(token: string): Promise<UsuarioSesion | null> {
    const { rows } = await this.base.pool.query<UsuarioSesion>(
      `select u.id, u.rol, u.nombre, u.es_prueba as "esPrueba"
         from sesion s join usuario u on u.id = s.usuario_id
        where s.token_hash = $1 and s.revocada_en is null and s.expira_en > now()`,
      [hashToken(token)],
    );
    return rows[0] ?? null;
  }

  private async crearSesion(
    c: { query: (texto: string, valores: unknown[]) => Promise<unknown> },
    usuarioId: string,
  ): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await c.query(
      `insert into sesion (usuario_id, token_hash, expira_en)
       values ($1, $2, now() + make_interval(days => $3))`,
      [usuarioId, hashToken(token), this.sesionDias],
    );
    return token;
  }
}

const enlaceNoValido = () =>
  new ErrorNegocio('enlace_no_valido', 'Este enlace ya se usó o venció. Pide uno nuevo.', HttpStatus.GONE);

/** Hash argon2id de una contraseña aleatoria, solo para igualar tiempos. */
let hashFicticioCache: Promise<string> | undefined;
function hashFicticio(): Promise<string> {
  hashFicticioCache ??= argon2.hash(randomBytes(16).toString('hex'), { type: argon2.argon2id });
  return hashFicticioCache;
}
