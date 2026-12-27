import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ErrorApi, pedir } from '@/api/cliente';

/** Una conversación tal como la devuelve la API (`GET /conversaciones`). */
export interface Conversacion {
  contraparteId: string;
  nombre: string;
  fotoUrl: string | null;
  /** Especialidad del médico o «Paciente». */
  detalle: string;
  ultimoMensaje: { texto: string; deMi: boolean; creadoEn: string } | null;
  noLeidos: number;
  cerrada: boolean;
  puedeEscribir: boolean;
  motivoBloqueo: string | null;
  proximaCita: string | null;
  /** `cita`: con un médico o un paciente; `soporte`: con el equipo de Sanu. */
  tipo: 'cita' | 'soporte';
}

/** Con quién habla un paciente, profesional o negocio cuando escribe al equipo de Sanu. */
export const EQUIPO_ID = '00000000-0000-4000-8000-000000000000';

export interface Mensaje {
  id: string;
  texto: string;
  deMi: boolean;
  creadoEn: string;
  /** Solo en la app: mientras se envía o si falló. */
  estado?: 'enviando' | 'fallido';
}

/** Cada cuánto se busca lo nuevo con la conversación abierta, y con la lista. */
const CADA_CONVERSACION_MS = 4_000;
const CADA_LISTA_MS = 15_000;
const CADA_INSIGNIA_MS = 30_000;

function nuevoId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const mensajeError = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.message : porDefecto);

/** Repite `tarea` cada `ms` mientras la pestaña del navegador está visible, y al volver a ella. */
function useCadaTanto(tarea: () => void, ms: number, activo = true) {
  const ultima = useRef(tarea);
  useLayoutEffect(() => {
    ultima.current = tarea;
  });
  useEffect(() => {
    if (!activo) return;
    const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible';
    const id = setInterval(() => visible() && ultima.current(), ms);
    const alVolver = () => visible() && ultima.current();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(id);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', alVolver);
    };
  }, [ms, activo]);
}

// ---------------------------------------------------------------------------
// Insignia de no leídos (menú)
// ---------------------------------------------------------------------------

const oyentesInsignia = new Set<() => void>();

/** Pide a la insignia del menú que se actualice ya (p. ej. al leer una conversación). */
export function refrescarInsignia() {
  for (const o of oyentesInsignia) o();
}

export function useNoLeidos(token: string | null) {
  const [cuenta, setCuenta] = useState({ mensajes: 0, avisos: 0 });
  const cargar = useCallback(async () => {
    if (!token) return;
    try {
      const nueva = await pedir<{ mensajes: number; avisos: number } | null>('/bandeja/no-leidos', { token });
      if (nueva) setCuenta(nueva);
    } catch {
      // La insignia no es crítica: se reintenta en la siguiente vuelta.
    }
  }, [token]);
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );
  useEffect(() => {
    const oyente = () => void cargar();
    oyentesInsignia.add(oyente);
    return () => {
      oyentesInsignia.delete(oyente);
    };
  }, [cargar]);
  useCadaTanto(() => void cargar(), CADA_INSIGNIA_MS, !!token);
  return token ? cuenta : { mensajes: 0, avisos: 0 };
}

// ---------------------------------------------------------------------------
// Lista de conversaciones
// ---------------------------------------------------------------------------

export function useConversaciones(token: string) {
  const [lista, setLista] = useState<Conversacion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setLista(await pedir<Conversacion[]>('/conversaciones', { token }));
      setError(null);
    } catch (e) {
      setError(mensajeError(e, 'No pudimos cargar tus mensajes.'));
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );
  useCadaTanto(() => void cargar(), CADA_LISTA_MS);

  /**
   * Actualiza una conversación en la lista sin esperar a la siguiente vuelta. Si aún no estaba (el
   * equipo escribe por primera vez a alguien), se vuelve a pedir la lista.
   */
  const actualizar = useCallback(
    (id: string, cambio: Partial<Conversacion>) => {
      if (lista && !lista.some((c) => c.contraparteId === id)) {
        if (cambio.ultimoMensaje) void cargar();
        return;
      }
      setLista((l) => l?.map((c) => (c.contraparteId === id ? { ...c, ...cambio } : c)) ?? null);
    },
    [lista, cargar],
  );

  return { lista, error, cargar, actualizar };
}

// ---------------------------------------------------------------------------
// Una conversación abierta
// ---------------------------------------------------------------------------

export function useConversacion(
  token: string,
  contraparteId: string | null,
  alCambiar?: (id: string, cambio: Partial<Conversacion>) => void,
) {
  const [datos, setDatos] = useState<{ id: string; conversacion: Conversacion; mensajes: Mensaje[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pendientes = useRef(new Map<string, Mensaje>());
  const ultimoAjeno = useRef<string | null>(null);
  const avisar = useRef(alCambiar);
  useLayoutEffect(() => {
    avisar.current = alCambiar;
  });

  const cargar = useCallback(async () => {
    if (!contraparteId) return;
    try {
      const r = await pedir<{ conversacion: Conversacion; mensajes: Mensaje[] }>(`/conversaciones/${contraparteId}`, { token });
      // Lo que aún se está enviando (o falló) se queda al final hasta que la API lo confirme.
      const recibidos = new Set(r.mensajes.map((m) => m.id));
      for (const id of recibidos) pendientes.current.delete(id);
      setDatos({ id: contraparteId, conversacion: r.conversacion, mensajes: [...r.mensajes, ...pendientes.current.values()] });
      setError(null);
      avisar.current?.(contraparteId, r.conversacion);
      // Si llegó algo del otro, la API lo acaba de marcar como leído: la insignia del menú baja.
      const ajeno = r.mensajes.filter((m) => !m.deMi).at(-1)?.id ?? null;
      if (ajeno !== ultimoAjeno.current) {
        ultimoAjeno.current = ajeno;
        refrescarInsignia();
      }
    } catch (e) {
      setError(mensajeError(e, 'No pudimos abrir la conversación.'));
    }
  }, [token, contraparteId]);

  // Quien la usa le pone `key` por conversación, así que el estado empieza limpio en cada una.
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );
  useCadaTanto(() => void cargar(), CADA_CONVERSACION_MS, !!contraparteId);

  const mandar = useCallback(
    async (m: Mensaje) => {
      if (!contraparteId) return;
      pendientes.current.set(m.id, { ...m, estado: 'enviando' });
      setDatos((d) => d && { ...d, mensajes: [...d.mensajes.filter((x) => x.id !== m.id), { ...m, estado: 'enviando' }] });
      try {
        const guardado = await pedir<Mensaje>(`/conversaciones/${contraparteId}/mensajes`, {
          metodo: 'POST',
          token,
          cuerpo: { id: m.id, texto: m.texto },
        });
        pendientes.current.delete(m.id);
        setDatos((d) => d && { ...d, mensajes: d.mensajes.map((x) => (x.id === m.id ? guardado : x)) });
        setError(null);
        avisar.current?.(contraparteId, { ultimoMensaje: { texto: guardado.texto, deMi: true, creadoEn: guardado.creadoEn } });
      } catch (e) {
        const fallido = { ...m, estado: 'fallido' as const };
        pendientes.current.set(m.id, fallido);
        setDatos((d) => d && { ...d, mensajes: d.mensajes.map((x) => (x.id === m.id ? fallido : x)) });
        setError(mensajeError(e, 'No se pudo enviar el mensaje. Revisa tu conexión.'));
      }
    },
    [token, contraparteId],
  );

  /** Envía un texto nuevo; devuelve false si está vacío. */
  const enviar = useCallback(
    (texto: string) => {
      const limpio = texto.trim();
      if (!limpio) return false;
      void mandar({ id: nuevoId(), texto: limpio, deMi: true, creadoEn: new Date().toISOString() });
      return true;
    },
    [mandar],
  );

  /** Reintenta un mensaje que falló, con el mismo id para no duplicarlo. */
  const reintentar = useCallback((m: Mensaje) => void mandar(m), [mandar]);

  /** El médico cierra o reabre la conversación. */
  const cerrar = useCallback(
    async (cerrar: boolean) => {
      if (!contraparteId) return;
      try {
        await pedir(`/conversaciones/${contraparteId}/${cerrar ? 'cerrar' : 'reabrir'}`, { metodo: 'POST', token });
        await cargar();
      } catch (e) {
        setError(mensajeError(e, 'No pudimos cambiar la conversación.'));
      }
    },
    [token, contraparteId, cargar],
  );

  const actual = datos && datos.id === contraparteId ? datos : null;
  return { conversacion: actual?.conversacion ?? null, mensajes: actual?.mensajes ?? null, error, enviar, reintentar, cerrar };
}
