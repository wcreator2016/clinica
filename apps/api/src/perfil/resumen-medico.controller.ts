import { Body, Controller, Get, Put } from '@nestjs/common';
import { z } from 'zod';
import { Roles, Usuario } from '../auth/auth.guard';
import type { UsuarioSesion } from '../auth/auth.service';
import { BaseDatos } from '../db/db.module';

/** Quita repetidos (sin distinguir mayúsculas) y vacíos, conservando el orden. */
function sinRepetidos(lista: string[]): string[] {
  const vistos = new Set<string>();
  return lista.filter((t) => {
    const k = t.toLocaleLowerCase('es');
    if (!t || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

const etiquetas = (maximo: number, largo: number, mensaje: string) =>
  z
    .array(z.string().trim().max(largo, mensaje))
    .max(maximo)
    .transform(sinRepetidos);

export const esquemaResumen = z
  .object({
    presentacion: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
      z.string().trim().max(1200, 'La presentación puede tener hasta 1200 caracteres.').nullable(),
    ),
    habilidades: etiquetas(15, 50, 'Cada habilidad puede tener hasta 50 caracteres.'),
    idiomas: etiquetas(8, 30, 'Cada idioma puede tener hasta 30 caracteres.'),
    formacion: z
      .array(
        z
          .object({
            titulo: z.string().trim().min(2, 'Escribe el título o estudio.').max(120),
            institucion: z.string().trim().max(120).default(''),
            anio: z
              .number()
              .int()
              .min(1950)
              .max(new Date().getFullYear() + 6)
              .nullable()
              .default(null),
          })
          .strict(),
      )
      .max(10),
    ejerceDesde: z
      .number()
      .int()
      .min(1950, 'Escribe un año real.')
      .refine((a) => a <= new Date().getFullYear(), 'El año no puede ser futuro.')
      .nullable(),
  })
  .strict();

export type ResumenMedico = z.infer<typeof esquemaResumen>;

/** El resumen profesional que el médico enseña en su ficha pública: habilidades, formación e idiomas. */
@Controller('medico')
@Roles('medico')
export class ResumenMedicoController {
  constructor(private readonly base: BaseDatos) {}

  @Get('resumen')
  async resumen(@Usuario() usuario: UsuarioSesion): Promise<ResumenMedico> {
    const { rows } = await this.base.pool.query<ResumenMedico>(
      `select presentacion, habilidades, idiomas, formacion, ejerce_desde as "ejerceDesde" from medico where usuario_id = $1`,
      [usuario.id],
    );
    return rows[0];
  }

  @Put('resumen')
  async guardar(@Usuario() usuario: UsuarioSesion, @Body() cuerpo: unknown): Promise<ResumenMedico> {
    const d = esquemaResumen.parse(cuerpo);
    await this.base.pool.query(
      `update medico set presentacion = $2, habilidades = $3, idiomas = $4, formacion = $5, ejerce_desde = $6 where usuario_id = $1`,
      [usuario.id, d.presentacion, d.habilidades, d.idiomas, JSON.stringify(d.formacion), d.ejerceDesde],
    );
    return this.resumen(usuario);
  }
}
