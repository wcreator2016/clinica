import { Check } from 'lucide-react-native';
import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { CURVA, DURACION, RESORTE, useMovimiento } from '@/tema/movimiento';
import { colores, verde } from '@/tema/tokens';

/** Se sacude un poco cada vez que sube `intento` y hay algo que corregir. */
export function Sacudible({ mal, intento = 0, children }: { mal: boolean; intento?: number; children: ReactNode }) {
  const { quieto } = useMovimiento();
  const x = useSharedValue(0);
  useEffect(() => {
    if (!mal || !intento || quieto) return;
    const paso = { duration: 48, easing: CURVA };
    x.set(withSequence(withTiming(6, paso), withTiming(-6, paso), withTiming(4, paso), withTiming(-3, paso), withTiming(0, paso)));
  }, [mal, intento, quieto, x]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <Animated.View style={estilo}>{children}</Animated.View>;
}

/** Borde azul del campo en el que se escribe. */
export function BordeFoco({ activo, radio }: { activo: boolean; radio: number }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.set(withTiming(activo ? 1 : 0, { duration: DURACION.corta, easing: CURVA }));
  }, [activo, o]);
  const estilo = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderWidth: 2, borderColor: colores.agua, borderRadius: radio }, estilo]} />;
}

/** Marca verde de «está bien escrito». */
export function Correcto({ visible, derecha = 18 }: { visible: boolean; derecha?: number }) {
  const { quieto } = useMovimiento();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(visible && !quieto ? withSpring(1, RESORTE) : withTiming(visible ? 1 : 0, { duration: DURACION.fundido }));
  }, [visible, quieto, v]);
  const estilo = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get()), transform: [{ scale: 0.85 + 0.15 * v.get() }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: derecha, top: 0, bottom: 0, justifyContent: 'center' }}>
      <Animated.View style={estilo}>
        <Check size={24} color={verde.punto} strokeWidth={3} />
      </Animated.View>
    </View>
  );
}
