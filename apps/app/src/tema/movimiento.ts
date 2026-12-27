import * as Haptics from 'expo-haptics';
import { Easing, useReducedMotion } from 'react-native-reanimated';

/** Movimiento de la app (DESIGN.md, Movimiento). Solo se animan `transform`, `opacity` y el ancho de la píldora. */
export const CURVA = Easing.bezier(0.23, 1, 0.32, 1);
export const RESORTE = { damping: 24, stiffness: 320, mass: 0.8 } as const;
export const RESORTE_PILDORA = { damping: 24, stiffness: 340, mass: 0.8, overshootClamping: true } as const;
export const DURACION = { toque: 100, corta: 160, normal: 220, fundido: 150 } as const;

/** `quieto`: la persona pidió menos movimiento en su teléfono; se cambia el desplazamiento por un fundido o por nada. */
export function useMovimiento() {
  return { quieto: useReducedMotion() };
}

type Vibracion = 'seleccion' | 'toque' | 'exito' | 'error';

/** Vibración corta. Es un extra: en un teléfono que no puede, no pasa nada. */
export function vibrar(tipo: Vibracion) {
  const orden =
    tipo === 'seleccion'
      ? Haptics.selectionAsync
      : tipo === 'toque'
        ? () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : () => Haptics.notificationAsync(tipo === 'exito' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  void (async () => orden())().catch(() => undefined);
}
