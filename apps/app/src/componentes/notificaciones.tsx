import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { router, usePathname } from 'expo-router';
import { Bell, BellOff } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { pedir } from '@/api/cliente';
import { FilaMenu } from '@/componentes/app';
import { leerToque, rutaDeAviso } from '@/datos/avisos-rutas';
import { leerPreferencia } from '@/datos/preferencias';
import { refrescarInsignia } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';

/** Mismo nombre que usa el servidor al enviar (`apps/api/src/comun/telefono.ts`) y que `app.json`. */
const CANAL = 'avisos';

/** La conversación que se está viendo: su «mensaje nuevo» no suena, porque ya aparece en pantalla. */
let conversacionAbierta: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const toque = leerToque(n.request.content.data);
    const mostrar = !(toque && 'conversacion' in toque && toque.conversacion === conversacionAbierta);
    return { shouldShowBanner: mostrar, shouldShowList: mostrar, shouldPlaySound: mostrar, shouldSetBadge: false };
  },
});

/** El canal va primero: sin él, Android 13 o superior no llega a preguntar por el permiso. */
async function pedirPermiso(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CANAL, {
    name: 'Citas y mensajes',
    importance: AndroidImportance.HIGH,
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  return actual.canAskAgain ? (await Notifications.requestPermissionsAsync()).granted : false;
}

async function registrar(token: string, tokenTelefono: string) {
  await pedir('/auth/telefono', { metodo: 'PUT', token, cuerpo: { plataforma: 'android', token: tokenTelefono } });
}

type Estado = 'activas' | 'sin_permiso' | 'fallo';

/** Pide permiso y une el teléfono a la sesión. Si algo falla, la Bandeja sigue siendo la fuente de verdad. */
export async function activar(token: string, preguntar = true): Promise<Estado> {
  // En iPhone falta la clave de Apple (APNs).
  if (Platform.OS !== 'android') return 'fallo';
  try {
    if (!(preguntar ? await pedirPermiso() : (await Notifications.getPermissionsAsync()).granted)) return 'sin_permiso';
    const { data } = await Notifications.getDevicePushTokenAsync();
    await registrar(token, String(data));
    return 'activas';
  } catch (e) {
    if (__DEV__) console.log('Notificaciones no disponibles:', e instanceof Error ? e.message : e);
    return 'fallo';
  }
}

/** Registro del teléfono y apertura de la pantalla al tocar una notificación. Va una sola vez, en la raíz. */
export function Notificaciones() {
  const { cargando, token, usuario } = useSesion();
  const rol = usuario?.rol;
  const ruta = usePathname();
  const respuesta = Notifications.useLastNotificationResponse();
  const conSesion = useRef(false);

  useEffect(() => {
    conversacionAbierta = ruta.startsWith('/conversacion/') ? ruta.slice('/conversacion/'.length) : null;
  }, [ruta]);

  // Al volver a la app se intenta otra vez: pudo no haber conexión, o se dio el permiso en Ajustes.
  useEffect(() => {
    if (cargando) return;
    if (!token) {
      // Cerró la sesión: el teléfono olvida su token, por si el servidor no llegó a enterarse.
      if (conSesion.current) void Notifications.unregisterForNotificationsAsync().catch(() => undefined);
      conSesion.current = false;
      return;
    }
    conSesion.current = true;
    // A quien acaba de crear su cuenta se lo pregunta la bienvenida, no un aviso suelto encima.
    const preguntar = rol !== 'paciente' || !!leerPreferencia('bienvenida');
    void activar(token, preguntar);
    const alCambiarToken = Notifications.addPushTokenListener((t) => {
      if (Platform.OS === 'android') void registrar(token, String(t.data)).catch(() => undefined);
    });
    let enFondo = false;
    const alVolver = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') enFondo = true;
      else if (estado === 'active' && enFondo) {
        enFondo = false;
        void activar(token, false);
      }
    });
    const alLlegar = Notifications.addNotificationReceivedListener(() => refrescarInsignia());
    return () => {
      alCambiarToken.remove();
      alVolver.remove();
      alLlegar.remove();
    };
  }, [cargando, token, rol]);

  useEffect(() => {
    if (cargando || !respuesta) return;
    const toque = leerToque(respuesta.notification.request.content.data);
    Notifications.clearLastNotificationResponse();
    if (!toque) return;
    if ('conversacion' in toque) {
      router.push({ pathname: '/conversacion/[id]', params: { id: toque.conversacion } });
      return;
    }
    if (token) {
      void pedir(`/avisos/${toque.aviso}/leido`, { metodo: 'POST', token })
        .then(refrescarInsignia)
        .catch(() => undefined);
    }
    router.push(rutaDeAviso(toque.destino, rol) ?? { pathname: '/avisos', params: { pestana: 'avisos' } });
  }, [cargando, respuesta, token, rol]);

  return null;
}

const DETALLE: Record<Estado, string> = {
  activas: 'Activadas en este teléfono',
  sin_permiso: 'Desactivadas. Toca para activarlas',
  fallo: 'No pudimos activarlas. Toca para reintentar',
};

/** En el Perfil: dice si este teléfono recibe notificaciones y deja activarlas o abrir los ajustes. */
export function FilaNotificaciones() {
  const { token } = useSesion();
  const [estado, setEstado] = useState<Estado | null>(null);
  const mirar = useCallback(async () => {
    if (!token) return;
    const { granted } = await Notifications.getPermissionsAsync();
    setEstado(granted ? await activar(token) : 'sin_permiso');
  }, [token]);
  useEffect(() => {
    const sinErrores = () => void mirar().catch(() => undefined);
    sinErrores();
    const s = AppState.addEventListener('change', (e) => e === 'active' && sinErrores());
    return () => s.remove();
  }, [mirar]);

  if (Platform.OS !== 'android' || estado === null || !token) return null;
  const tocar = async () => {
    if (estado === 'activas') return Linking.openSettings();
    const nuevo = await activar(token);
    setEstado(nuevo);
    // Si Android ya no deja preguntar, solo se cambia en los ajustes.
    if (nuevo === 'sin_permiso') await Linking.openSettings();
  };
  return (
    <FilaMenu
      icono={estado === 'activas' ? Bell : BellOff}
      titulo="Avisos de citas"
      detalle={DETALLE[estado]}
      onPress={() => void tocar()}
    />
  );
}
