import { type ReactNode, useEffect } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CURVA, DURACION, RESORTE, useMovimiento } from '@/tema/movimiento';
import { colores } from '@/tema/tokens';

const FUERA = 420;

/** Tarjeta de abajo que sigue al dedo: si se baja lo bastante, o de un golpe, se va; si no, vuelve a su sitio. */
export function HojaArrastrable({
  asa,
  children,
  onCerrar,
  style,
}: {
  /** La parte de arriba, de la que se tira. */
  asa: ReactNode;
  children: ReactNode;
  onCerrar: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { quieto } = useMovimiento();
  const y = useSharedValue(quieto ? 0 : 28);
  const o = useSharedValue(0);
  useEffect(() => {
    y.set(withSpring(0, RESORTE));
    o.set(withTiming(1, { duration: DURACION.corta, easing: CURVA }));
  }, [y, o]);

  const tirar = Gesture.Pan()
    .activeOffsetY([-12, 12])
    .onUpdate((e) => {
      // Hacia arriba no hay nada: solo cede un poco.
      y.set(e.translationY > 0 ? e.translationY : e.translationY / 8);
    })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 700) {
        y.set(
          withSpring(FUERA, { ...RESORTE, velocity: e.velocityY, overshootClamping: true }, (acabo) => {
            if (acabo) scheduleOnRN(onCerrar);
          }),
        );
      } else y.set(withSpring(0, { ...RESORTE, velocity: e.velocityY }));
    });
  const estilo = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ translateY: y.get() }] }));

  return (
    <Animated.View style={[style, estilo]}>
      <GestureDetector gesture={tirar}>
        <View style={{ gap: 10 }} collapsable={false}>
          <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colores.lineaFuerte, marginTop: -6 }} />
          {asa}
        </View>
      </GestureDetector>
      {children}
    </Animated.View>
  );
}
