import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import argon2 from 'argon2';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Publica, tokenDe, Usuario } from '../auth/auth.guard';
import { hashToken, normalizarCedula, type UsuarioSesion } from '../auth/auth.service';
import { Almacen } from '../comun/almacen';
import { codigoPg, ErrorNegocio, PG_RESTRICCION } from '../comun/errores';
import { limpiarJpeg } from '../comun/jpeg';
import { LimitePeticiones } from '../comun/limite';
import { BaseDatos } from '../db/db.module';

/** Tamaño máximo de la foto ya recortada por la app (la app la envía en 512 × 512). */
export const MAXIMO_FOTO = 2 * 1024 * 1024;

const vacioANulo = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

const cedula = z.preprocess(
  vacioANulo,
  z
    .string()
    .trim()
    .transform(normalizarCedula)
    .pipe(z.string().regex(/^[VE]-\d{5,9}$/, 'Escribe la cédula con 5 a 9 números, por ejemplo V-12345678.'))
    .nullable(),
);

const fechaNacimiento = z.preprocess(
  vacioANulo,
  z.iso
    .date('Escribe una fecha válida.')
    .refine((f) => f <= new Date().toISOString().slice(0, 10) && f >= '1900-01-01', 'Escribe una fecha de nacimiento real.')
    .nullable(),
);

const textoCorto = (max: number) => z.preprocess(vacioANulo, z.string().trim().max(max).nullable());

const esquemaPerfil = z
  .object({
    nombre: z.string().trim().min(2, 'Escribe tu nombre completo.').max(120),
    telefono: z.preprocess(
      vacioANulo,
      z
        .string()
        .trim()
        .regex(/^\+?[0-9 ()-]{7,20}$/, 'Escribe un teléfono válido, por ejemplo +58 412 123 4567.')
        .nullable(),
    ),
    cedula,
    fechaNacimiento,
    sexo: z.preprocess(vacioANulo, z.enum(['femenino', 'masculino']).nullable()),
    estadoRegion: textoCorto(60),
    ciudad: textoCorto(80),
    avisosCorreo: z.boolean(),
  })
  .partial()
  .strict();

const esquemaClave = z.object({
  actual: z.string().max(200).optional(),
  nueva: z.string().min(8, 'La contraseña nueva debe tener al menos 8 caracteres.').max(200),
});

const esquemaFamiliar = z
  .object({
    nombre: z.string().trim().min(2, 'Escribe el nombre completo.').max(120),
    parentesco: z.string().trim().min(2, 'Elige el parentesco.').max(40),
    cedula: cedula.optional(),
    fechaNacimiento: fechaNacimiento.optional(),
  })
  .strict();

const SELECT_FAMILIAR = `select id, nombre, parentesco, cedula, to_char(fecha_nacimiento, 'YYYY-MM-DD') as "fechaNacimiento"
                           from familiar`;

/**
 * Perfil de la cuenta: datos personales, foto, contraseña y familiares por los que se
 * pide cita. Cada ruta trabaja solo con la cuenta de la sesión: nunca recibe un id de usuario.
 */
@Controller()
export class PerfilController {
  constructor(
    private readonly base: BaseDatos,
    private readonly almacen: Almacen,
  ) {}

  private readonly limiteClave = new LimitePeticiones(10, 15 * 60 * 1000);

  @Get('perfil')
  async perfil(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query<{
      nombre: string;
      correo: string;
      telefono: string | null;
      foto: string | null;
      tieneClave: boolean;
      cedula: string | null;
      fechaNacimiento: string | null;
      sexo: string | null;
      estadoRegion: string | null;
      ciudad: string | null;
      vinculadas: string[];
      avisosCorreo: boolean;
    }>(
      `select u.nombre, u.correo, u.telefono, u.foto, u.clave_hash is not null as "tieneClave", u.avisos_correo as "avisosCorreo",
              p.cedula, to_char(p.fecha_nacimiento, 'YYYY-MM-DD') as "fechaNacimiento", p.sexo,
              p.estado_region as "estadoRegion", p.ciudad,
              coalesce((select array_agg(distinct ie.proveedor::text) from identidad_externa ie where ie.usuario_id = u.id), '{}') as vinculadas
         from usuario u left join paciente p on p.usuario_id = u.id
        where u.id = $1`,
      [usuario.id],
    );
    const { foto, ...datos } = rows[0];
    return { rol: usuario.rol, ...datos, fotoUrl: foto ? this.almacen.url(foto) : null };
  }

  @Patch('perfil')
  async actualizar(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    const d = esquemaPerfil.parse(cuerpo);
    const datosPaciente = ['cedula', 'fechaNacimiento', 'sexo', 'estadoRegion', 'ciudad'] as const;
    const tocaPaciente = datosPaciente.some((k) => k in d);
    if (tocaPaciente && usuario.rol !== 'paciente') {
      throw new ErrorNegocio('solo_pacientes', 'Esos datos solo se guardan en cuentas de paciente.', HttpStatus.BAD_REQUEST);
    }
    await this.base.transaccion(async (c) => {
      if ('avisosCorreo' in d) {
        await c.query(`update usuario set avisos_correo = $2 where id = $1`, [usuario.id, d.avisosCorreo]);
      }
      if ('nombre' in d || 'telefono' in d) {
        await c.query(
          `update usuario set nombre = coalesce($2, nombre), telefono = case when $3 then $4 else telefono end where id = $1`,
          [usuario.id, d.nombre ?? null, 'telefono' in d, d.telefono ?? null],
        );
      }
      if (tocaPaciente) {
        // Solo se cambia lo que llega; lo que no viene se deja como está.
        const columnas = { cedula: 'cedula', fechaNacimiento: 'fecha_nacimiento', sexo: 'sexo', estadoRegion: 'estado_region', ciudad: 'ciudad' };
        const presentes = datosPaciente.filter((k) => k in d);
        const sets = presentes.map((k, i) => `${columnas[k]} = $${i + 2}`).join(', ');
        await c.query(`update paciente set ${sets} where usuario_id = $1`, [usuario.id, ...presentes.map((k) => d[k] ?? null)]);
      }
    });
    return this.perfil({ ...usuario, nombre: d.nombre ?? usuario.nombre });
  }

  /** La app envía la foto ya recortada como JPEG; aquí se comprueba y se le quitan los metadatos. */
  @Put('perfil/foto')
  async subirFoto(@Usuario() usuario: UsuarioSesion, @Req() peticion: FastifyRequest, @Body() cuerpo: unknown) {
    if (peticion.headers['content-type'] !== 'image/jpeg' || !Buffer.isBuffer(cuerpo)) {
      throw new ErrorNegocio('foto_invalida', 'La foto debe enviarse como imagen JPEG.', HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }
    const limpia = limpiarJpeg(cuerpo);
    if (!limpia) throw new ErrorNegocio('foto_invalida', 'No pudimos leer la imagen. Prueba con otra foto.', HttpStatus.BAD_REQUEST);
    const nombre = await this.almacen.guardarJpeg(limpia);
    const { rows } = await this.base.pool.query<{ anterior: string | null }>(
      `update usuario u set foto = $2 from (select foto as anterior from usuario where id = $1) a where u.id = $1 returning a.anterior`,
      [usuario.id, nombre],
    );
    if (rows[0]?.anterior) await this.almacen.borrar(rows[0].anterior);
    return { fotoUrl: this.almacen.url(nombre) };
  }

  @Delete('perfil/foto')
  @HttpCode(204)
  async quitarFoto(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query<{ anterior: string | null }>(
      `update usuario u set foto = null from (select foto as anterior from usuario where id = $1) a where u.id = $1 returning a.anterior`,
      [usuario.id],
    );
    if (rows[0]?.anterior) await this.almacen.borrar(rows[0].anterior);
  }

  /** Cambia la contraseña (o la crea si la cuenta solo entraba con Google o Facebook) y cierra las demás sesiones. */
  @Post('perfil/clave')
  @HttpCode(204)
  async cambiarClave(@Usuario() usuario: UsuarioSesion, @Req() peticion: FastifyRequest, @Body() cuerpo: unknown) {
    if (!this.limiteClave.permitir(usuario.id)) {
      throw new ErrorNegocio('demasiados_intentos', 'Demasiados intentos. Espera unos minutos.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const { actual, nueva } = esquemaClave.parse(cuerpo);
    const { rows } = await this.base.pool.query<{ claveHash: string | null }>(
      `select clave_hash as "claveHash" from usuario where id = $1`,
      [usuario.id],
    );
    const guardada = rows[0]?.claveHash;
    if (guardada) {
      const correcta = actual ? await argon2.verify(guardada, actual).catch(() => false) : false;
      if (!correcta) {
        throw new ErrorNegocio('clave_incorrecta', 'La contraseña actual no es correcta.', HttpStatus.BAD_REQUEST, [
          { campo: 'actual', problema: 'La contraseña actual no es correcta.' },
        ]);
      }
    }
    const hash = await argon2.hash(nueva, { type: argon2.argon2id });
    const token = tokenDe(peticion) ?? '';
    await this.base.transaccion(async (c) => {
      await c.query(`update usuario set clave_hash = $2 where id = $1`, [usuario.id, hash]);
      await c.query(
        `update sesion set revocada_en = now() where usuario_id = $1 and token_hash <> $2 and revocada_en is null`,
        [usuario.id, hashToken(token)],
      );
    });
  }

  @Get('familiares')
  async familiares(@Usuario() usuario: UsuarioSesion) {
    const { rows } = await this.base.pool.query(`${SELECT_FAMILIAR} where paciente_id = $1 order by creado_en`, [usuario.id]);
    return rows;
  }

  @Post('familiares')
  async agregarFamiliar(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown) {
    this.soloPaciente(usuario);
    const d = esquemaFamiliar.parse(cuerpo);
    const { rows: cuenta } = await this.base.pool.query<{ n: number }>(
      `select count(*)::int as n from familiar where paciente_id = $1`,
      [usuario.id],
    );
    if (cuenta[0].n >= 15) throw new ErrorNegocio('demasiados_familiares', 'Puedes tener hasta 15 familiares.');
    const { rows } = await this.base.pool.query<{ id: string }>(
      `insert into familiar (paciente_id, nombre, parentesco, cedula, fecha_nacimiento) values ($1, $2, $3, $4, $5) returning id`,
      [usuario.id, d.nombre, d.parentesco, d.cedula ?? null, d.fechaNacimiento ?? null],
    );
    return this.familiar(usuario.id, rows[0].id);
  }

  @Put('familiares/:id')
  async editarFamiliar(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: unknown) {
    const d = esquemaFamiliar.parse(cuerpo);
    const { rowCount } = await this.base.pool.query(
      `update familiar set nombre = $3, parentesco = $4, cedula = $5, fecha_nacimiento = $6 where id = $1 and paciente_id = $2`,
      [id, usuario.id, d.nombre, d.parentesco, d.cedula ?? null, d.fechaNacimiento ?? null],
    );
    if (!rowCount) throw this.noEncontrado();
    return this.familiar(usuario.id, id);
  }

  @Delete('familiares/:id')
  @HttpCode(204)
  async quitarFamiliar(@Usuario() usuario: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string) {
    try {
      const { rowCount } = await this.base.pool.query(`delete from familiar where id = $1 and paciente_id = $2`, [id, usuario.id]);
      if (!rowCount) throw this.noEncontrado();
    } catch (error) {
      if (codigoPg(error) === PG_RESTRICCION) {
        throw new ErrorNegocio('familiar_con_citas', 'No se puede quitar: tiene citas guardadas a su nombre.');
      }
      throw error;
    }
  }

  /** Fotos de perfil. El nombre es aleatorio (no se puede adivinar) y la imagen no lleva metadatos. */
  @Publica()
  @Get('archivos/:nombre')
  async archivo(@Param('nombre') nombre: string, @Res() respuesta: FastifyReply) {
    const datos = await this.almacen.leer(nombre);
    if (!datos) return respuesta.status(404).send({ error: 'no_encontrado', mensaje: 'Archivo no encontrado.' });
    return respuesta
      .header('content-type', 'image/jpeg')
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'public, max-age=31536000, immutable')
      .header('cross-origin-resource-policy', 'cross-origin')
      .send(datos);
  }

  private async familiar(pacienteId: string, id: string) {
    const { rows } = await this.base.pool.query(`${SELECT_FAMILIAR} where id = $1 and paciente_id = $2`, [id, pacienteId]);
    return rows[0];
  }

  private soloPaciente(usuario: UsuarioSesion) {
    if (usuario.rol !== 'paciente') {
      throw new ErrorNegocio('solo_pacientes', 'Solo las cuentas de paciente tienen familiares.', HttpStatus.FORBIDDEN);
    }
  }

  private noEncontrado() {
    return new ErrorNegocio('familiar_no_encontrado', 'No encontramos a ese familiar.', HttpStatus.NOT_FOUND);
  }
}
