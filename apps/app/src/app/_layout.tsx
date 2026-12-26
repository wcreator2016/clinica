import {
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_700Bold,
  useFonts,
} from '@expo-google-fonts/urbanist';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Notificaciones } from '@/componentes/notificaciones';
import { ProveedorSesion } from '@/sesion/sesion';
import { colores, ES_NOCHE } from '@/tema/tokens';

SplashScreen.preventAutoHideAsync();

export default function Raiz() {
  const [fuentesListas, errorFuentes] = useFonts({ Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold });

  useEffect(() => {
    if (fuentesListas || errorFuentes) SplashScreen.hideAsync();
  }, [fuentesListas, errorFuentes]);

  if (!fuentesListas && !errorFuentes) return null;

  return (
    <ProveedorSesion>
      <StatusBar style={ES_NOCHE ? 'light' : 'dark'} />
      <Notificaciones />
      <Navegacion />
    </ProveedorSesion>
  );
}

/**
 * El directorio, el mapa y las fichas se ven sin cuenta. Lo personal (citas, avisos, perfil)
 * pide sesión dentro de su pestaña, y la reserva la pide al confirmar.
 */
function Navegacion() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="entrar" />
      <Stack.Screen name="(pestanas)" />
      <Stack.Screen name="pedir" />
      <Stack.Screen name="medico/[id]" />
      <Stack.Screen name="clinica/[slug]" />
      <Stack.Screen name="lugar/[slug]" />
      <Stack.Screen name="conversacion/[id]" />
    </Stack>
  );
}
