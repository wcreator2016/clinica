import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { z } from 'zod';
import { BaseDatos } from '../db/db.module';
import { ErrorNegocio, PG_UNICO, codigoPg } from '../comun/errores';

export const esquemaRegistro = z.object({
  nombre: z.string().trim().min(2, 'Escribe tu nombre completo.').max(120),
  correo: z.email('Escribe un correo válido.').max(200),
  telefono: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, 'Escribe un teléfono válido.')
    .optional(),
  clave: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(200),
  cedula: z
    .string()
    .trim()
    .regex(/^[VEve]-?\d{5,9}$/, 'Escribe la cédula como V-12345678 o E-12345678.')
    .optional(),
  fechaNacimiento: z.iso.date().optional(),
});

export const esquemaInicio = z.object({
  correo: z.email('Escribe un correo válido.'),
  clave: z.string().min(1, 'Escribe tu contraseña.'),
});

export interface UsuarioSesion {
  id: string;
  rol: 'paciente' | 'medico' | 'admin';
  nombre: string;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(private readonly base: BaseDatos) {}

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

  async iniciarSesion(datos: z.infer<typeof esquemaInicio>) {
    const { rows } = await this.base.pool.query<UsuarioSesion & { clave_hash: string }>(
      `select id, rol, nombre, clave_hash from usuario where lower(correo) = lower($1)`,
      [datos.correo],
    );
    const usuario = rows[0];
    // Se verifica siempre un hash para no delatar qué correos existen por el tiempo de respuesta.
    const valida = usuario
      ? await argon2.verify(usuario.clave_hash, datos.clave)
      : await argon2.verify(await hashFicticio(), datos.clave).then(() => false);
    if (!usuario || !valida) {
      throw new ErrorNegocio('credenciales_invalidas', 'Correo o contraseña incorrectos.', HttpStatus.UNAUTHORIZED);
    }
    const cliente = await this.base.pool.connect();
    try {
      const token = await this.crearSesion(cliente, usuario.id);
      return { token, usuario: { id: usuario.id, rol: usuario.rol, nombre: usuario.nombre } };
    } finally {
      cliente.release();
    }
  }

  async cerrarSesion(token: string): Promise<void> {
    await this.base.pool.query(`update sesion set revocada_en = now() where token_hash = $1`, [hashToken(token)]);
  }

  /** Devuelve el usuario de un token vigente, o `null`. */
  async usuarioDeToken(token: string): Promise<UsuarioSesion | null> {
    const { rows } = await this.base.pool.query<UsuarioSesion>(
      `select u.id, u.rol, u.nombre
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

/** Hash argon2id de una contraseña aleatoria, solo para igualar tiempos. */
let hashFicticioCache: Promise<string> | undefined;
function hashFicticio(): Promise<string> {
  hashFicticioCache ??= argon2.hash(randomBytes(16).toString('hex'), { type: argon2.argon2id });
  return hashFicticioCache;
}
