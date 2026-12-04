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
import { ProveedorSesion, useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';

SplashScreen.preventAutoHideAsync();

export default function Raiz() {
  const [fuentesListas, errorFuentes] = useFonts({ Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold });

  useEffect(() => {
    if (fuentesListas || errorFuentes) SplashScreen.hideAsync();
  }, [fuentesListas, errorFuentes]);

  if (!fuentesListas && !errorFuentes) return null;

  return (
    <ProveedorSesion>
      <StatusBar style="dark" />
      <Navegacion />
    </ProveedorSesion>
  );
}

/** El sistema solo existe con sesión; sin ella quedan el inicio y el acceso. */
function Navegacion() {
  const { token } = useSesion();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="entrar" />
      <Stack.Protected guard={!!token}>
        <Stack.Screen name="(pestanas)" />
        <Stack.Screen name="medico/[id]" />
        <Stack.Screen name="clinica/[slug]" />
        <Stack.Screen name="lugar/[slug]" />
      </Stack.Protected>
    </Stack>
  );
}
