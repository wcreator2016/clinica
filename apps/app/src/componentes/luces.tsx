import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { ES_NOCHE } from '@/tema/tokens';

const TONOS = { claro: ['#3B5BFF', '#7DD3FC', '#C4B5FD'], oscuro: ['#3B82F6', '#3B82F6', '#2563EB'] };

/** Brillo suave en lo alto de la pantalla. Degradado fijo, sin desenfoque en vivo: no hace lentos los teléfonos antiguos. */
export const Luces = memo(function Luces() {
  const { width: w } = useWindowDimensions();
  const alto = 340;
  const tonos = ES_NOCHE ? TONOS.oscuro : TONOS.claro;
  const fuerza = ES_NOCHE ? 0.24 : 0.2;
  const focos = [
    [w * 0.5, -40, w * 0.75],
    [w * 1.02, 10, w * 0.6],
    [w * -0.02, 10, w * 0.6],
  ];
  return (
    <View style={estilos.arriba} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={alto}>
        <Defs>
          {tonos.map((c, i) => (
            <RadialGradient key={i} id={`luz${i}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c} stopOpacity={fuerza} />
              <Stop offset="0.5" stopColor={c} stopOpacity={fuerza * 0.45} />
              <Stop offset="1" stopColor={c} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {focos.map(([x, y, radio], i) => (
          <Circle key={i} cx={x} cy={y} r={radio} fill={`url(#luz${i})`} />
        ))}
      </Svg>
    </View>
  );
});

const estilos = StyleSheet.create({ arriba: { position: 'absolute', top: 0, left: 0, right: 0 } });
