import { useEffect, useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useMovimiento } from '@/tema/movimiento';
import { colores, ES_NOCHE } from '@/tema/tokens';

/** Hueco con la forma de lo que está por llegar, con un brillo que lo recorre. */
export function Esqueleto({ alto, ancho = '100%', radio = 24, style }: { alto: number; ancho?: ViewStyle['width']; radio?: number; style?: ViewStyle }) {
  const { quieto } = useMovimiento();
  const [w, setW] = useState(0);
  const paso = useSharedValue(0);
  useEffect(() => {
    if (!quieto) paso.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.linear }), -1));
  }, [quieto, paso]);
  const brillo = useAnimatedStyle(() => ({ transform: [{ translateX: -w + paso.get() * 2 * w }] }));
  const claro = ES_NOCHE ? 0.07 : 0.75;
  return (
    <View
      onLayout={(e) => setW(Math.ceil(e.nativeEvent.layout.width))}
      style={[{ height: alto, width: ancho, borderRadius: radio, backgroundColor: colores.superficie2, overflow: 'hidden' }, style]}>
      {w > 0 && !quieto ? (
        <Animated.View style={[{ width: w, height: alto }, brillo]}>
          <Svg width={w} height={alto}>
            <Defs>
              <LinearGradient id="brillo" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0.2" stopColor="#FFFFFF" stopOpacity={0} />
                <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={claro} />
                <Stop offset="0.8" stopColor="#FFFFFF" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={w} height={alto} fill="url(#brillo)" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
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
