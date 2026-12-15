import { z } from 'zod';

/**
 * Sanu Traslados y Sanu Técnica: quien necesita un traslado programado o un servicio técnico publica
 * una solicitud; los proveedores aprobados cuya zona la alcanza mandan su presupuesto; quien pidió elige
 * uno y entonces se intercambian los datos de contacto. Sanu no cobra el servicio.
 */

export const LINEAS = ['traslados', 'tecnica'] as const;
export type Linea = (typeof LINEAS)[number];

/** Qué se puede pedir en cada línea (la app tiene los mismos textos). */
export const CATEGORIAS: Record<Linea, Record<string, string>> = {
  traslados: {
    ambulancia_basica: 'Ambulancia básica',
    ambulancia_avanzada: 'Ambulancia con soporte avanzado',
    silla_ruedas: 'Unidad para silla de ruedas',
    acompanado: 'Traslado con acompañante',
  },
  tecnica: {
    imagen: 'Equipos de imagen',
    monitoreo: 'Monitores y equipos de cuidados',
    esterilizacion: 'Esterilización y autoclaves',
    laboratorio: 'Equipos de laboratorio',
    odontologia: 'Equipos de odontología',
    rehabilitacion: 'Equipos de rehabilitación',
    otro: 'Otro equipo',
  },
};

/** Una solicitud abierta se ofrece a los proveedores durante este tiempo (o hasta su fecha, si es antes). */
export const DIAS_SOLICITUD_ABIERTA = 14;
/** Solicitudes abiertas a la vez por persona: evita que alguien inunde la zona. */
export const MAXIMO_ABIERTAS = 5;

/** Condición SQL: la solicitud `s` sigue recibiendo presupuestos. */
export const sqlSolicitudVigente = (s: string) =>
  `(${s}.estado = 'abierta' and ${s}.creado_en > now() - interval '${DIAS_SOLICITUD_ABIERTA} days'
    and (${s}.fecha_deseada is null or ${s}.fecha_deseada > now()))`;

const telefono = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'Escribe un teléfono válido.');

const lugar = z.object({
  direccion: z.string().trim().min(5, 'Escribe la dirección.').max(300),
  ciudad: z.string().trim().min(2, 'Escribe la ciudad.').max(80),
  lat: z.number().min(0).max(13.5),
  lng: z.number().min(-73.5).max(-59.5),
});

export const esquemaSolicitud = z
  .object({
    linea: z.enum(LINEAS),
    categoria: z.string(),
    descripcion: z.string().trim().min(10, 'Cuéntales un poco más: al menos 10 caracteres.').max(1000),
    lugar,
    destino: lugar.optional(),
    idaYVuelta: z.boolean().default(false),
    fechaDeseada: z.iso.datetime({ offset: true, message: 'Elige una fecha válida.' }).optional(),
    telefono,
  })
  .superRefine((d, ctx) => {
    if (!(d.categoria in CATEGORIAS[d.linea])) ctx.addIssue({ code: 'custom', message: 'Elige qué necesitas.', path: ['categoria'] });
    if (d.linea === 'traslados') {
      if (!d.destino) ctx.addIssue({ code: 'custom', message: 'Indica a dónde es el traslado.', path: ['destino'] });
      if (!d.fechaDeseada) ctx.addIssue({ code: 'custom', message: 'Indica el día y la hora del traslado.', path: ['fechaDeseada'] });
    }
    if (d.fechaDeseada) {
      const t = Date.parse(d.fechaDeseada);
      if (t < Date.now() + 30 * 60_000) ctx.addIssue({ code: 'custom', message: 'La fecha debe ser al menos media hora más tarde.', path: ['fechaDeseada'] });
      if (t > Date.now() + 90 * 86_400_000) ctx.addIssue({ code: 'custom', message: 'Solo se puede pedir con hasta 90 días de antelación.', path: ['fechaDeseada'] });
    }
  });

export const esquemaPresupuesto = z.object({
  monto: z.number().positive('El monto debe ser mayor que cero.').max(1_000_000),
  moneda: z.enum(['USD', 'VES']),
  mensaje: z.string().trim().max(600).optional(),
});

export const esquemaElegir = z.object({ presupuestoId: z.uuid() });

/** Cancelar: con presupuesto ya elegido el motivo es obligatorio, porque se le cuenta al proveedor. */
export const esquemaCancelar = z.object({
  motivo: z.string().trim().max(300).optional(),
});
