import { useEffect, useRef } from 'react';
import type { LayoutRectangle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { RESORTE_PILDORA, useMovimiento } from '@/tema/movimiento';
import { fondoActivo } from '@/tema/tokens';

/** La píldora de lo elegido, que se desliza de una opción a otra. La usan la barra de abajo y los selectores. */
export function usePildora(activa: string) {
  const { quieto } = useMovimiento();
  const cajas = useRef<Record<string, LayoutRectangle>>({});
  const puesta = useRef(false);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const ancho = useSharedValue(0);
  const alto = useSharedValue(0);

  const hacia = (id: string, salto = false) => {
    const c = cajas.current[id];
    if (!c) return;
    const directo = salto || quieto || !puesta.current;
    puesta.current = true;
    alto.set(c.height);
    x.set(directo ? c.x : withSpring(c.x, RESORTE_PILDORA));
    y.set(directo ? c.y : withSpring(c.y, RESORTE_PILDORA));
    ancho.set(directo ? c.width : withSpring(c.width, RESORTE_PILDORA));
  };
  const medir = (id: string, caja: LayoutRectangle) => {
    cajas.current[id] = caja;
    if (id === activa) hacia(id, true);
  };
  useEffect(() => {
    hacia(activa);
    // Solo al cambiar lo elegido: `medir` se ocupa de los cambios de tamaño.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activa]);

  const estilo = useAnimatedStyle(() => ({
    opacity: ancho.get() > 0 ? 1 : 0,
    width: ancho.get(),
    height: alto.get(),
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));
  return { medir, hacia, estilo };
}

export function Pildora({ estilo, radio }: { estilo: ReturnType<typeof usePildora>['estilo']; radio: number }) {
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, borderRadius: radio, backgroundColor: fondoActivo }, estilo]} />;
}
