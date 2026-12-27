import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { CURVA, DURACION, RESORTE, useMovimiento, vibrar } from '@/tema/movimiento';

const Animado = Animated.createAnimatedComponent(Pressable);

export type TocableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Hasta dónde se encoge al tocarlo. */
  escala?: number;
  /** Vibración al pulsar: «toque» en la acción principal, «seleccion» al elegir. */
  vibra?: 'toque' | 'seleccion';
};

/** Todo lo que se toca en la app: se encoge en cuanto se apoya el dedo y vuelve al soltarlo. */
export function Tocable({ style, escala = 0.97, vibra, onPress, onPressIn, onPressOut, ...resto }: TocableProps) {
  const { quieto } = useMovimiento();
  const tamano = useSharedValue(1);
  const animado = useAnimatedStyle(() => ({ transform: [{ scale: tamano.get() }] }));
  return (
    <Animado
      {...resto}
      onPressIn={(e) => {
        if (!quieto) tamano.set(withTiming(escala, { duration: DURACION.toque, easing: CURVA }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        tamano.set(withSpring(1, RESORTE));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (vibra) vibrar(vibra);
        onPress?.(e);
      }}
      style={[style, animado]}
    />
  );
}
