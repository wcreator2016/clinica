/**
 * Espacio para conectar un servicio de IA al asistente de la web.
 *
 * El asistente funciona hoy en modo guiado (sin IA). Para activar la IA se escribe un adaptador que
 * cumpla `ProveedorIA` con el SDK oficial del proveedor elegido (Google, Anthropic u otro) y se
 * registra en `proveedores` con el nombre que se pondrá en `ASISTENTE_IA` (apps/api/.env).
 * La clave del proveedor va solo en el servidor, nunca en la app.
 */

export interface TurnoConversacion {
  rol: 'usuario' | 'asistente';
  texto: string;
}

export interface ProveedorIA {
  /** Nombre visible en los registros (p. ej. «google»). */
  readonly nombre: string;
  /**
   * Responde al último turno del usuario. `instrucciones` es el texto de sistema (qué puede hacer el
   * asistente y qué no). Debe respetar `senal` para cortar a tiempo.
   */
  responder(instrucciones: string, conversacion: TurnoConversacion[], senal: AbortSignal): Promise<string>;
}

/** Adaptadores disponibles. Vacío hasta que se elija proveedor. */
const proveedores: Record<string, () => ProveedorIA> = {};

/** Proveedor elegido en `ASISTENTE_IA`, o `null` si no hay ninguno (modo guiado). */
export function proveedorConfigurado(): ProveedorIA | null {
  const nombre = process.env.ASISTENTE_IA?.trim();
  if (!nombre) return null;
  const crear = proveedores[nombre];
  return crear ? crear() : null;
}

/** Lo que el asistente sabe hacer y sus límites. Se envía como instrucciones de sistema. */
export const INSTRUCCIONES_ASISTENTE = `Eres el asistente de Sanu, una plataforma venezolana para encontrar profesionales de salud (médicos, terapeutas, enfermeros y técnicos radiólogos, en consultorio o a domicilio), clínicas, farmacias, laboratorios y centros de imagen (rayos X, ecografías), ver cómo llegar y reservar citas.
Responde en español, con frases cortas y amables.
Ayudas a: buscar profesionales por profesión, servicio o ciudad, abrir el mapa, explicar cómo reservar o cancelar una cita y cómo contactar al equipo.
No das diagnósticos ni consejos médicos: ante síntomas, sugiere consultar a un médico y, si es una urgencia, acudir a emergencias.
No inventes médicos, horarios, precios ni direcciones: indica al usuario que los busque en el directorio.
Para quienes ofrecen servicios, Sanu tiene una línea por tipo: Sanu Pro (profesionales de salud), Sanu Clínica (clínicas y centros médicos), Sanu Farma (farmacias) y Sanu Lab (laboratorios y centros de imagen); Sanu Traslados (ambulancias y paramédicos) y Sanu Técnica (ingeniería biomédica) llegarán más adelante. El registro abre pronto: sugiere dejar sus datos al equipo.
No pidas ni repitas datos personales sensibles (cédula, historia clínica, claves).`;
