import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { ponerVelo } from '@/tema/cambiar-aspecto';
import { CURVA } from '@/tema/movimiento';
import { paletas } from '@/tema/paletas';

const MITAD = 110;

/** Fundido entre claro y oscuro: tapa la pantalla con el fondo nuevo, cambian los colores debajo y se retira. */
export function VeloTema() {
  const [color, setColor] = useState('transparent');
  const opacidad = useSharedValue(0);
  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>;
    ponerVelo((aspecto, aplicar) => {
      clearTimeout(espera);
      setColor(paletas[aspecto].colores.fondo);
      opacidad.set(withTiming(1, { duration: MITAD, easing: CURVA }));
      espera = setTimeout(() => {
        aplicar();
        espera = setTimeout(() => opacidad.set(withDelay(40, withTiming(0, { duration: MITAD, easing: CURVA }))), 0);
      }, MITAD + 20);
    });
    return () => {
      clearTimeout(espera);
      ponerVelo(null);
    };
  }, [opacidad]);
  const estilo = useAnimatedStyle(() => ({ opacity: opacidad.get() }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }, estilo]} />;
}
