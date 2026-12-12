import type { ConsultorioPerfil, Direccion } from '@/api/cliente';

/**
 * Reglas de la reserva sin React ni Expo, para poder probarlas solas: qué consultorio está a la
 * vista y si una dirección queda dentro de la zona a domicilio. Las usa `useReservaMedico`.
 */

type Punto = { lat: number; lng: number };
type Zona = Punto & { radioKm: number | null };

/** Lo que la persona eligió de consultorio y si aún vale el que llegó en la dirección (`?mc=`). */
export interface EleccionConsultorio {
  elegido: string | null;
  usarPedido: boolean;
}

/** El consultorio con la hora libre más cercana, para empezar por él. */
export function consultorioInicial(consultorios: Pick<ConsultorioPerfil, 'medicoConsultorioId' | 'proximaHora'>[]) {
  const conHora = consultorios.filter((c) => c.proximaHora);
  conHora.sort((a, b) => (a.proximaHora!.inicio < b.proximaHora!.inicio ? -1 : 1));
  return (conHora[0] ?? consultorios[0])?.medicoConsultorioId ?? null;
}

/**
 * El consultorio a la vista: el que eligió la persona; si no, el que llegó en la dirección (al volver
 * del acceso o desde un enlace), mientras siga valiendo; si no, el de la hora más próxima.
 */
export function consultorioVigente(
  eleccion: EleccionConsultorio,
  pedido: string | undefined,
  consultorios: Pick<ConsultorioPerfil, 'medicoConsultorioId' | 'proximaHora'>[] | null,
) {
  if (eleccion.elegido) return eleccion.elegido;
  if (eleccion.usarPedido && pedido && consultorios?.some((c) => c.medicoConsultorioId === pedido)) return pedido;
  return consultorios ? consultorioInicial(consultorios) : null;
}

/**
 * Al tocar día u hora deja de usarse lo pedido en la dirección, pero el consultorio que estaba a la
 * vista se conserva: si no, se volvería al de la hora más próxima y podría cambiar la modalidad (de
 * consultorio a domicilio o al revés) sin que la persona lo pidiera.
 */
export function soltarPedido(eleccion: EleccionConsultorio, vigente: string | null): EleccionConsultorio {
  return { elegido: eleccion.elegido ?? vigente, usarPedido: false };
}

/** Distancia en km entre dos puntos (haversine). */
export function distanciaKm(a: Punto, b: Punto) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
}

/**
 * ¿La dirección queda dentro de la zona del profesional? Es solo un aviso temprano: la API lo
 * comprueba de nuevo al reservar. Se deja un margen de 50 m para no avisar en falso en el borde.
 */
export function dentroDeZona(direccion: Punto, zona: Zona | null) {
  if (!zona?.radioKm) return true;
  return distanciaKm(direccion, zona) <= zona.radioKm + 0.05;
}

/** La dirección elegida o, sin elección, la primera dentro de la zona (o la primera, si ninguna lo está). */
export function direccionVigente(direcciones: Direccion[] | null, elegida: string | null, zona: Zona | null) {
  if (elegida && direcciones?.some((d) => d.id === elegida)) return elegida;
  return (direcciones?.find((d) => dentroDeZona(d, zona)) ?? direcciones?.[0])?.id ?? null;
}
