/**
 * Cliente de la API de Clinic. La dirección se fija con EXPO_PUBLIC_API_URL
 * (ver apps/app/.env.example). En un teléfono físico, `localhost` no sirve:
 * hay que usar la IP del ordenador en la red local.
 */
export const URL_API = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/** Clave para reintentos seguros: una por intento de acción, no por petición. */
export function nuevaClave(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
}

export async function pedir<T>(
  ruta: string,
  opciones: { metodo?: string; token?: string | null; cuerpo?: unknown; clave?: string } = {},
): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: {
        ...(opciones.cuerpo !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(opciones.token ? { authorization: `Bearer ${opciones.token}` } : {}),
        ...(opciones.clave ? { 'idempotency-key': opciones.clave } : {}),
      },
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi(0, 'sin_conexion', 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
  }
  if (respuesta.status === 204) return undefined as T;
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    throw new ErrorApi(
      respuesta.status,
      datos?.error ?? 'error',
      datos?.mensaje ?? 'Algo salió mal. Inténtalo de nuevo en unos minutos.',
    );
  }
  return datos as T;
}

// ---------------------------------------------------------------------------
// Tipos de las respuestas
// ---------------------------------------------------------------------------
export interface Usuario {
  id: string;
  rol: 'paciente' | 'medico' | 'admin';
  nombre: string;
}

export interface MedicoListado {
  medicoConsultorioId: string;
  medicoId: string;
  nombre: string;
  consultorioId: string;
  consultorioNombre: string;
  direccion: string;
  lat: number;
  lng: number;
  distanciaMetros: number | null;
  especialidades: string[];
}

export interface Turno {
  inicio: string;
  fin: string;
  tipo: 'automatica' | 'flexible';
}

export interface MiCita {
  id: string;
  estado: import('@/tema/tokens').EstadoCita;
  tipo: 'automatica' | 'flexible';
  inicio: string;
  fin: string;
  venceEn: string | null;
  medicoNombre: string;
  consultorioNombre: string;
  consultorioDireccion: string;
  lat: number;
  lng: number;
  inicioPropuesto: string | null;
  propuestaVenceEn: string | null;
  motivoFinal: string | null;
}

export interface AvisoBandeja {
  id: string;
  tipo: string;
  destino: string;
  citaId: string | null;
  titulo: string;
  cuerpo: string;
  creadoEn: string;
  leidoEn: string | null;
}
