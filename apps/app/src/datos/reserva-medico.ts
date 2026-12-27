import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Direccion, ErrorApi, nuevaClave, type PerfilMedico, pedir, type Turno } from '@/api/cliente';
import { useTasa } from '@/datos/tasa';
import { consultorioVigente, dentroDeZona, direccionVigente, soltarPedido as soltar } from '@/datos/reserva-logica';
import { useDatos } from '@/datos/usar-datos';
import { useSesion } from '@/sesion/sesion';
import { ES_APP } from '@/tema/tokens';
import { claveDia } from '@/util/fechas';

export interface CitaCreada {
  id: string;
  estado: 'confirmada' | 'pendiente';
  inicio: string;
  venceEn: string | null;
}

/**
 * El motivo escrito antes de iniciar sesión, para recuperarlo al volver a la misma hora. Nunca va en
 * la dirección: se guarda en memoria y, en la web, en `sessionStorage` (solo esa pestaña), por si el
 * acceso recarga la página. Se borra una vez montada la ficha.
 */
const CLAVE_MOTIVO = 'sanu:motivo-pendiente';
let motivoEnMemoria: { clave: string; texto: string } | null = null;

const almacen = () => {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

function guardarMotivo(clave: string, texto: string) {
  motivoEnMemoria = { clave, texto };
  almacen()?.setItem(CLAVE_MOTIVO, JSON.stringify(motivoEnMemoria));
}

function leerMotivo(clave: string): string {
  let guardado = motivoEnMemoria;
  if (!guardado) {
    try {
      guardado = JSON.parse(almacen()?.getItem(CLAVE_MOTIVO) ?? 'null');
    } catch {
      guardado = null;
    }
  }
  return guardado?.clave === clave ? guardado.texto : '';
}

function borrarMotivo() {
  motivoEnMemoria = null;
  almacen()?.removeItem(CLAVE_MOTIVO);
}

/**
 * La hora que un invitado confirmó en la app antes de entrar: al volver con su cuenta se reserva sola. Vive solo en
 * memoria y se gasta al leerla, así que un enlace a la ficha nunca puede reservar por la persona.
 */
let confirmadaSinCuenta: string | null = null;
function tomarConfirmada(clave: string) {
  if (confirmadaSinCuenta !== clave) return false;
  confirmadaSinCuenta = null;
  return true;
}

/**
 * Todo lo que necesita la ficha pública del médico para reservar: el perfil, el consultorio,
 * los días y horas libres, la hora elegida y la reserva. La usan la pantalla nativa y la web.
 * `mc` y `hora` llegan al volver del acceso: la hora que la persona eligió antes de entrar.
 * `cambia` es la cita que se reprograma: al confirmar, la nueva la sustituye.
 */
export function useReservaMedico(id: string, mc?: string, hora?: string, cambia?: string) {
  const perfil = useDatos<PerfilMedico>(`/medicos/${id}`, 'No pudimos cargar el perfil.');
  const tasa = useTasa();
  const { token } = useSesion();

  const [mcElegido, setMcId] = useState<string | null>(null);
  const [diaElegido, setDia] = useState<string | null>(null);
  const [horaElegida, setElegido] = useState<Turno | null>(null);
  // Mientras la persona no toque nada, se respeta lo que eligió antes de iniciar sesión.
  const [usarPedido, setUsarPedido] = useState(true);
  // Si se vuelve del acceso a la misma hora, el motivo que se había escrito.
  const [motivo, setMotivo] = useState(() => (mc && hora ? leerMotivo(`${id}|${mc}|${hora}`) : ''));
  // Ya está en el campo: no se vuelve a usar.
  useEffect(() => borrarMotivo(), []);
  // Confirmó antes de entrar: falta reservar sin que toque otra vez.
  const [sola, setSola] = useState(() => ES_APP && !!mc && !!hora && tomarConfirmada(`${id}|${mc}|${hora}`));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecha, setHecha] = useState<CitaCreada | null>(null);
  // Una clave por intento de reserva: si se reintenta por mala conexión, no se duplica.
  const [clave, setClave] = useState(nuevaClave);
  // Mientras el paciente no elija, se usa el consultorio con la hora más próxima.
  const mcId = consultorioVigente({ elegido: mcElegido, usarPedido }, mc, perfil.datos?.consultorios ?? null);

  // Horas del consultorio vigente; mientras cambian de consultorio no se muestran las anteriores.
  const consultaHoras = useDatos<Turno[]>(mcId ? `/consultorios-medico/${mcId}/disponibilidad?dias=14` : null, 'No pudimos cargar las horas.');
  const turnos = consultaHoras.cargando ? null : consultaHoras.datos;
  const cargarHoras = consultaHoras.recargar;
  const horaPedida = usarPedido && hora ? (turnos?.find((t) => t.inicio === hora) ?? null) : null;
  const elegido = horaElegida ?? horaPedida;
  // La hora elegida antes de entrar ya no está libre (otra persona la tomó mientras tanto).
  const horaPerdida = usarPedido && !!hora && !horaElegida && turnos !== null && !horaPedida;

  const dias = useMemo(() => {
    const mapa = new Map<string, Turno[]>();
    for (const t of turnos ?? []) {
      const k = claveDia(t.inicio);
      mapa.set(k, [...(mapa.get(k) ?? []), t]);
    }
    return [...mapa.entries()];
  }, [turnos]);
  // Si el día elegido ya no tiene horas (u otro consultorio), se muestra el primero disponible.
  const diaBuscado = diaElegido ?? (elegido ? claveDia(elegido.inicio) : null);
  const dia = diaBuscado && dias.some(([k]) => k === diaBuscado) ? diaBuscado : (dias[0]?.[0] ?? null);
  const delDia = dias.find(([k]) => k === dia)?.[1] ?? [];

  const consultorio = perfil.datos?.consultorios.find((c) => c.medicoConsultorioId === mcId) ?? null;
  const aDomicilio = consultorio?.modalidad === 'domicilio';

  // A domicilio: las direcciones guardadas del paciente (solo con sesión) y la elegida.
  // Si no se pudieron cargar, se dice así (no como una cuenta sin direcciones) y se ofrece reintentar.
  const [direcciones, setDirecciones] = useState<Direccion[] | null>(null);
  const [errorDirecciones, setErrorDirecciones] = useState(false);
  const [intentoDirecciones, setIntentoDirecciones] = useState(0);
  const [direccionElegida, setDireccionId] = useState<string | null>(null);
  useEffect(() => {
    if (!token || !aDomicilio || direcciones !== null) return;
    let vigente = true;
    pedir<Direccion[]>('/direcciones', { token }).then(
      (lista) => {
        if (vigente) setDirecciones(lista);
      },
      () => {
        if (vigente) setErrorDirecciones(true);
      },
    );
    return () => {
      vigente = false;
    };
  }, [token, aDomicilio, direcciones, intentoDirecciones]);
  // Sin elección, la primera dirección dentro de la zona (o la primera, si ninguna lo está).
  const direccionId = direccionVigente(direcciones, direccionElegida, consultorio);
  const direccion = direcciones?.find((d) => d.id === direccionId) ?? null;
  const fueraDeZona = aDomicilio && !!direccion && !dentroDeZona(direccion, consultorio);
  /** Guarda una dirección nueva y la deja elegida. Devuelve el mensaje de error, si lo hay. */
  const agregarDireccion = async (datos: Omit<Direccion, 'id'>): Promise<string | null> => {
    if (!token) return 'Inicia sesión para guardar tu dirección.';
    try {
      const nueva = await pedir<Direccion>('/direcciones', { metodo: 'POST', token, cuerpo: datos });
      setDirecciones((previas) => [...(previas ?? []), nueva]);
      setDireccionId(nueva.id);
      setError(null);
      return null;
    } catch (e) {
      return e instanceof ErrorApi ? e.message : 'No pudimos guardar la dirección. Inténtalo de nuevo.';
    }
  };

  // Al tocar día u hora se conserva el consultorio a la vista (ver `soltarPedido`).
  const soltarPedido = () => {
    const nueva = soltar({ elegido: mcElegido, usarPedido }, mcId);
    setMcId(nueva.elegido);
    setUsarPedido(nueva.usarPedido);
  };

  /** Reserva una hora concreta: en la app se ve la primera libre sin que la persona tenga que marcarla. */
  const reservarHora = async (elegido: Turno | null) => {
    if (!elegido || !mcId) return;
    if (token && aDomicilio && !direccionId) {
      setError('Añade la dirección donde te atenderán.');
      return;
    }
    if (token && fueraDeZona) {
      setError('Esa dirección queda fuera de su zona. Elige otra.');
      return;
    }
    if (!token) {
      // Se pide la cuenta al reservar y se vuelve a esta misma hora. El motivo no viaja en la
      // dirección: se guarda aparte y se recupera al volver.
      if (ES_APP) confirmadaSinCuenta = `${id}|${mcId}|${elegido.inicio}`;
      if (motivo.trim()) guardarMotivo(`${id}|${mcId}|${elegido.inicio}`, motivo);
      const volver = `/medico/${id}?${new URLSearchParams({ mc: mcId, hora: elegido.inicio })}`;
      router.push({ pathname: '/entrar', params: { volver } });
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const cita = await pedir<CitaCreada>('/citas', {
        metodo: 'POST',
        token,
        clave,
        cuerpo: {
          medicoConsultorioId: mcId,
          inicio: elegido.inicio,
          motivoConsulta: motivo.trim() || undefined,
          direccionId: aDomicilio ? (direccionId ?? undefined) : undefined,
          reemplaza: cambia,
        },
      });
      setHecha(cita);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos reservar. Inténtalo de nuevo.');
      if (e instanceof ErrorApi && e.codigo === 'turno_ocupado') {
        setElegido(null);
        soltarPedido();
        void cargarHoras();
      }
    } finally {
      setEnviando(false);
    }
  };

  const reservar = () => reservarHora(elegido);

  // A domicilio no: antes tiene que ver y elegir la dirección.
  const reservandoSola = sola && usarPedido && !!token && !aDomicilio && !hecha && !error && !perfil.error && !consultaHoras.error && (turnos === null || !!horaPedida);
  const lanzada = useRef(false);
  const lista = reservandoSola && !!perfil.datos && !!horaPedida;
  useEffect(() => {
    if (!lista || lanzada.current) return;
    lanzada.current = true;
    void reservarHora(horaPedida).finally(() => setSola(false));
  });

  const textoBoton = !token ? 'Inicia sesión para reservar' : elegido?.tipo === 'flexible' ? 'Solicitar cita' : 'Reservar cita';

  return {
    perfil,
    tasa,
    token,
    mcId,
    consultorio,
    aDomicilio,
    direcciones,
    direccionId,
    errorDirecciones,
    reintentarDirecciones: () => {
      setErrorDirecciones(false);
      setIntentoDirecciones((n) => n + 1);
    },
    fueraDeZona,
    elegirDireccion: (nueva: string) => {
      setDireccionId(nueva);
      setError(null);
      setClave(nuevaClave());
    },
    agregarDireccion,
    turnos,
    errorHoras: consultaHoras.error,
    cargarHoras,
    dias,
    dia,
    delDia,
    elegido,
    horaPerdida,
    motivo,
    setMotivo,
    enviando,
    error,
    hecha,
    /** Acaba de entrar y su reserva se está enviando. */
    reservandoSola,
    reservar,
    reservarHora,
    textoBoton,
    elegirConsultorio: (nuevo: string) => {
      if (nuevo !== mcId) {
        setUsarPedido(false);
        setMcId(nuevo);
        setElegido(null);
        setClave(nuevaClave());
      }
    },
    elegirDia: (k: string) => {
      soltarPedido();
      setDia(k);
      setElegido(null);
    },
    elegirHora: (t: Turno) => {
      soltarPedido();
      setElegido(t);
      setError(null);
      setClave(nuevaClave());
    },
  };
}
