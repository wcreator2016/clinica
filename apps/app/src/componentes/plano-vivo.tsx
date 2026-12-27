import { useEffect, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { porTema } from '@/tema/estilos';
import { colores, ES_NOCHE } from '@/tema/tokens';

const TONOS = porTema(() =>
  ES_NOCHE
    ? { suelo: '#12151E', calle: '#262C3B', agua: '#172B4D', parque: '#13291F' }
    : { suelo: '#E9EEF8', calle: '#FFFFFF', agua: '#CFE2FF', parque: '#D5EFDF' },
);

/** Pines en tanto por uno del plano, con el color de su tipo de lugar. */
const PINES = [
  { x: 0.2, y: 0.62, color: '#10B981' },
  { x: 0.52, y: 0.42, color: '#2B54FF' },
  { x: 0.8, y: 0.66, color: '#F59E0B' },
] as const;

/** Plano dibujado con pines que laten: da la idea del mapa sin cargarlo. Decorativo. */
export function PlanoVivo({ style, tamanoPin = 16 }: { style?: ViewStyle; tamanoPin?: number }) {
  const [t, setT] = useState({ w: 0, h: 0 });
  return (
    <View
      style={[{ backgroundColor: TONOS.suelo, overflow: 'hidden' }, style]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent: { layout } }) => setT({ w: Math.ceil(layout.width), h: Math.ceil(layout.height) })}>
      {t.w > 0 ? (
        <>
          <Svg key={`${t.w}x${t.h}`} width={t.w} height={t.h} viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice">
            <Path d="M-10 196 C70 168 120 214 200 190 S330 176 380 200 V240 H-10Z" fill={TONOS.agua} />
            <Rect x={222} y={58} width={76} height={48} rx={14} fill={TONOS.parque} />
            <Rect x={22} y={36} width={58} height={40} rx={12} fill={TONOS.parque} />
            <Path
              d="M-10 118 H370 M-10 26 L370 44 M98 -10 V240 M206 -10 L190 240 M312 -10 V240 M-10 168 L370 132"
              stroke={TONOS.calle}
              strokeWidth={9}
              fill="none"
            />
            <Path d="M40 -10 V240 M150 -10 V240 M258 -10 V240 M-10 78 H370 M-10 148 H190" stroke={TONOS.calle} strokeWidth={4} fill="none" />
          </Svg>
          {PINES.map((p, i) => (
            <Pin key={p.color} color={p.color} tamano={tamanoPin} espera={i * 700} left={p.x * t.w} top={p.y * t.h} />
          ))}
        </>
      ) : null}
    </View>
  );
}

function Pin({ color, tamano, espera, left, top }: { color: string; tamano: number; espera: number; left: number; top: number }) {
  const quieto = useReducedMotion();
  const onda = useSharedValue(0);
  useEffect(() => {
    if (quieto) return;
    onda.set(withDelay(espera, withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1)));
  }, [quieto, espera, onda]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.4 * (1 - onda.get()), transform: [{ scale: 1 + onda.get() * 0.85 }] }));
  const base = { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: color };
  return (
    <View style={{ position: 'absolute', left: left - tamano / 2, top: top - tamano / 2 }}>
      <Animated.View style={[StyleSheet.absoluteFill, base, halo]} />
      <View style={[base, { borderWidth: 2.5, borderColor: ES_NOCHE ? colores.superficie : '#FFFFFF' }]} />
    </View>
  );
}
