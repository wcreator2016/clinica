import { useEffect } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colores } from '@/tema/tokens';

/** Hueco gris que late con la forma de lo que está por llegar. */
export function Esqueleto({ alto, ancho = '100%', radio = 24, style }: { alto: number; ancho?: ViewStyle['width']; radio?: number; style?: ViewStyle }) {
  const quieto = useReducedMotion();
  const luz = useSharedValue(1);
  useEffect(() => {
    if (!quieto) luz.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [quieto, luz]);
  const latido = useAnimatedStyle(() => ({ opacity: luz.get() }));
  return <Animated.View style={[{ height: alto, width: ancho, borderRadius: radio, backgroundColor: colores.superficie2 }, style, latido]} />;
}

/** Varios huecos seguidos mientras carga una lista. */
export function ListaEsqueleto({ filas = 4, alto = 72 }: { filas?: number; alto?: number }) {
  return (
    <View accessible accessibilityLabel="Cargando" accessibilityLiveRegion="polite" style={{ gap: 12 }}>
      {Array.from({ length: filas }, (_, i) => (
        <Esqueleto key={i} alto={alto} />
      ))}
    </View>
  );
}
