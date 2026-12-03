import {
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_700Bold,
  useFonts,
} from '@expo-google-fonts/urbanist';
import { Slot } from 'expo-router';
import { MarcoWeb } from '@/componentes/web/marco';
import { ProveedorSesion } from '@/sesion/sesion';

/** En web, todas las pantallas van dentro del marco con barra lateral (DESIGN.md). */
export default function RaizWeb() {
  const [fuentesListas, errorFuentes] = useFonts({ Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold });
  if (!fuentesListas && !errorFuentes) return null;

  return (
    <ProveedorSesion>
      <MarcoWeb>
        <Slot />
      </MarcoWeb>
    </ProveedorSesion>
  );
}
