import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { ErrorNegocio } from '../comun/errores';

type Consultor = { query: <T = unknown>(texto: string, valores: unknown[]) => Promise<{ rows: T[] }> };

export const TIPOS_NEGOCIO = ['clinica', 'farmacia', 'laboratorio', 'imagen', 'traslados', 'tecnica'] as const;
export type TipoNegocio = (typeof TIPOS_NEGOCIO)[number];

/** Los proveedores (Sanu Traslados y Sanu Técnica): no tienen ficha en el directorio, sino una zona. */
export const TIPOS_PROVEEDOR = ['traslados', 'tecnica'] as const;
export type TipoProveedor = (typeof TIPOS_PROVEEDOR)[number];
export const esProveedor = (tipo: string): tipo is TipoProveedor => tipo === 'traslados' || tipo === 'tecnica';

/** La línea de Sanu de cada tipo, para avisos y textos. */
export const LINEA_NEGOCIO: Record<TipoNegocio, string> = {
  clinica: 'Sanu Clínica',
  farmacia: 'Sanu Farma',
  laboratorio: 'Sanu Lab',
  imagen: 'Sanu Lab',
  traslados: 'Sanu Traslados',
  tecnica: 'Sanu Técnica',
};

/** «j123456789», «J-12345678-9» o «j 12.345.678 9» → «J-12345678-9». */
export function normalizarRif(valor: string): string {
  const limpio = valor.toUpperCase().replace(/[\s.-]/g, '');
  const m = /^([JGVEPC])(\d{8})(\d)$/.exec(limpio);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : valor.trim().toUpperCase();
}

const rif = z
  .string()
  .trim()
  .transform(normalizarRif)
  .pipe(z.string().regex(/^[JGVEPC]-\d{8}-\d$/, 'Escribe el RIF completo, por ejemplo J-12345678-9.'));

const telefono = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'Escribe un teléfono válido.');

/** Un lugar en Venezuela con su dirección: la de un establecimiento o una sede. */
export const esquemaLugar = z.object({
  direccion: z.string().trim().min(5, 'Escribe la dirección.').max(300),
  ciudad: z.string().trim().min(2, 'Escribe la ciudad.').max(80),
  estadoRegion: z.string().trim().max(60).optional(),
  lat: z.number().min(0).max(13.5),
  lng: z.number().min(-73.5).max(-59.5),
});

/** Lo público de la ficha que edita el negocio. */
export const esquemaFicha = z.object({
  nombre: z.string().trim().min(2, 'Escribe el nombre del negocio.').max(120),
  descripcion: z.string().trim().max(600).optional(),
  telefono: telefono.optional(),
  whatsapp: telefono.optional(),
  /** Solo farmacias y laboratorios: el horario tal como lo dicen ellos. */
  horario: z.string().trim().max(200).optional(),
});

/** La zona que cubre un proveedor: desde dónde sale y hasta cuántos kilómetros llega. */
export const esquemaZona = z.object({
  ciudad: z.string().trim().min(2, 'Escribe la ciudad.').max(80),
  lat: z.number().min(0).max(13.5),
  lng: z.number().min(-73.5).max(-59.5),
  radioKm: z.number().int().min(5, 'La zona debe cubrir al menos 5 km.').max(500, 'La zona puede cubrir hasta 500 km.'),
});

export const esquemaDatosNegocio = esquemaFicha.extend({ tipo: z.enum(TIPOS_NEGOCIO), rif });

/**
 * Una clínica registra sus sedes después; una farmacia o un laboratorio es un lugar desde el alta; un
 * proveedor indica su zona.
 */
export const exigirLugarSegunTipo = <T extends { tipo: TipoNegocio; ubicacion?: unknown; zona?: unknown }>(d: T, ctx: z.RefinementCtx) => {
  if (esProveedor(d.tipo)) {
    if (!d.zona) ctx.addIssue({ code: 'custom', message: 'Marca en el mapa la zona que cubres.', path: ['zona'] });
  } else if (d.tipo !== 'clinica' && !d.ubicacion) {
    ctx.addIssue({ code: 'custom', message: 'Marca en el mapa dónde está.', path: ['ubicacion'] });
  }
};

/** «Farmacia San José (Maracay)» → «farmacia-san-jose-maracay». */
export function aSlug(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'negocio'
  );
}

/** Un slug que aún no use otra ficha de la tabla (añade -2, -3… si hace falta). */
export async function slugLibre(c: Consultor, tabla: 'clinica' | 'establecimiento', base: string): Promise<string> {
  const { rows } = await c.query<{ slug: string }>(`select slug from ${tabla} where slug = $1 or slug like $1 || '-%'`, [base]);
  const usados = new Set(rows.map((r) => r.slug));
  if (!usados.has(base)) return base;
  for (let i = 2; ; i++) if (!usados.has(`${base}-${i}`)) return `${base}-${i}`;
}

/**
 * Crea la ficha pública (pendiente) y la cuenta del negocio para el usuario `usuarioId`.
 * La ficha queda oculta hasta que el equipo apruebe el negocio.
 */
export async function crearNegocio(
  c: Consultor,
  usuarioId: string,
  d: z.infer<typeof esquemaDatosNegocio> & { ubicacion?: z.infer<typeof esquemaLugar>; zona?: z.infer<typeof esquemaZona> },
): Promise<void> {
  if (esProveedor(d.tipo)) {
    const z = d.zona;
    if (!z) throw new ErrorNegocio('sin_zona', 'Marca en el mapa la zona que cubres.', HttpStatus.UNPROCESSABLE_ENTITY);
    await c.query(`insert into negocio (usuario_id, tipo, rif) values ($1, $2, $3)`, [usuarioId, d.tipo, d.rif]);
    await c.query(
      `insert into proveedor (usuario_id, nombre, descripcion, telefono, whatsapp, ciudad, base, radio_km)
       values ($1, $2, $3, $4, $5, $6, st_makepoint($7, $8)::geography, $9)`,
      [usuarioId, d.nombre, d.descripcion || null, d.telefono || null, d.whatsapp || null, z.ciudad, z.lng, z.lat, z.radioKm],
    );
    return;
  }
  if (d.tipo === 'clinica') {
    const slug = await slugLibre(c, 'clinica', aSlug(d.nombre));
    const { rows } = await c.query<{ id: string }>(
      `insert into clinica (slug, nombre, descripcion, telefono, whatsapp, estado)
       values ($1, $2, $3, $4, $5, 'pendiente') returning id`,
      [slug, d.nombre, d.descripcion || null, d.telefono || null, d.whatsapp || null],
    );
    await c.query(`insert into negocio (usuario_id, tipo, clinica_id, rif) values ($1, 'clinica', $2, $3)`, [usuarioId, rows[0].id, d.rif]);
    return;
  }
  const u = d.ubicacion;
  if (!u) throw new ErrorNegocio('sin_ubicacion', 'Marca en el mapa dónde está.', HttpStatus.UNPROCESSABLE_ENTITY);
  const slug = await slugLibre(c, 'establecimiento', aSlug(`${d.nombre} ${u.ciudad}`));
  const { rows } = await c.query<{ id: string }>(
    `insert into establecimiento (tipo, slug, nombre, descripcion, telefono, whatsapp, horario, direccion, ciudad, estado_region, ubicacion, estado)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, st_makepoint($11, $12)::geography, 'pendiente') returning id`,
    [d.tipo, slug, d.nombre, d.descripcion || null, d.telefono || null, d.whatsapp || null, d.horario || null, u.direccion, u.ciudad, u.estadoRegion || null, u.lng, u.lat],
  );
  await c.query(`insert into negocio (usuario_id, tipo, establecimiento_id, rif) values ($1, $2, $3, $4)`, [usuarioId, d.tipo, rows[0].id, d.rif]);
}

/** Pone a la ficha pública el mismo estado que la cuenta del negocio. */
export async function sincronizarFicha(c: Consultor, usuarioId: string): Promise<void> {
  await c.query(
    `update clinica cl set estado = n.estado from negocio n where n.usuario_id = $1 and n.clinica_id = cl.id`,
    [usuarioId],
  );
  await c.query(
    `update establecimiento e set estado = n.estado from negocio n where n.usuario_id = $1 and n.establecimiento_id = e.id`,
    [usuarioId],
  );
}
