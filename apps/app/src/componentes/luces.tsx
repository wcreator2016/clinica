import { memo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { ES_NOCHE } from '@/tema/tokens';

const COLORES = ES_NOCHE ? ['#2D45D8', '#6A4BE0', '#0E7F86', '#7A3F8F'] : ['#8FB6FF', '#C3A6FF', '#86E3D2', '#FFC2AE'];
const FUERZA = ES_NOCHE ? 0.62 : 0.95;

/**
 * Luces de color detrás de los paneles de vidrio. Son degradados fijos, sin desenfoque en vivo:
 * se ven igual y no hacen lentos los teléfonos antiguos.
 */
export const Luces = memo(function Luces() {
  const { width: w, height: h } = useWindowDimensions();
  const r = Math.max(w * 0.72, 240);
  const focos = [
    [w * 0.08, h * 0.08, r],
    [w * 1.02, h * 0.4, r],
    [w * 0.02, h * 0.92, r],
    [w * 1.0, h * 0.82, r * 0.8],
  ];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h}>
        <Defs>
          {COLORES.map((c, i) => (
            <RadialGradient key={c} id={`luz${i}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c} stopOpacity={FUERZA} />
              <Stop offset="0.45" stopColor={c} stopOpacity={FUERZA * 0.62} />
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
