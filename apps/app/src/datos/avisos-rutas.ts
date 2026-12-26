import type { Usuario } from '@/api/cliente';

/**
 * Pantalla de la app que abre un aviso, según quién lo recibe; `null` si basta con la Bandeja. En el teléfono las
 * invitaciones de las clínicas (`horarios`) se responden en la Agenda; en la web, en Horarios.
 */
export function rutaDeAviso(destino: string, rol: Usuario['rol'] | undefined) {
  if (destino === 'cita') return rol === 'medico' ? '/agenda' : '/citas';
  if (destino === 'perfil') return rol === 'negocio' ? '/negocio' : null;
  if (destino === 'servicio') return rol === 'negocio' ? '/negocio' : '/servicios';
  if (destino === 'horarios') return '/agenda';
  return null;
}

/** Lo que trae una notificación al tocarla: un aviso de la bandeja o una conversación. */
export type ToqueNotificacion = { aviso: string; destino: string } | { conversacion: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Lee los datos de la notificación sin fiarse de su forma. */
export function leerToque(datos: Record<string, unknown> | null | undefined): ToqueNotificacion | null {
  const texto = (v: unknown) => (typeof v === 'string' ? v : '');
  const conversacion = texto(datos?.conversacion);
  if (UUID.test(conversacion)) return { conversacion };
  const aviso = texto(datos?.aviso);
  if (UUID.test(aviso)) return { aviso, destino: texto(datos?.destino) };
  return null;
}
