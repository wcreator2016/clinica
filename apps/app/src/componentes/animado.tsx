import { type ReactNode, useEffect } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutUp, LayoutAnimationConfig, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Texto } from '@/componentes/base';
import { CURVA, DURACION, useMovimiento } from '@/tema/movimiento';
import type { VarianteTexto } from '@/tema/tokens';

/** Lo que hay dentro se cambia rodando hacia arriba cada vez que cambia `clave`. La primera vez aparece sin moverse. */
export function Rueda({ clave, children, style }: { clave: string | number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { quieto } = useMovimiento();
  const entra = quieto ? FadeIn.duration(DURACION.fundido) : FadeInDown.duration(DURACION.normal).easing(CURVA).withInitialValues({ opacity: 0, transform: [{ translateY: 14 }] });
  const sale = quieto ? FadeOut.duration(DURACION.fundido) : FadeOutUp.duration(DURACION.corta).easing(CURVA);
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <LayoutAnimationConfig skipEntering>
        <Animated.View key={clave} entering={entra} exiting={sale}>
          {children}
        </Animated.View>
      </LayoutAnimationConfig>
    </View>
  );
}

/** «Caracas · 16»: el número rueda al filtrar. Se lee entero de una vez. */
export function ConCuenta({ texto, n, variante = 'cuerpo', color }: { texto: string; n: number | null | undefined; variante?: VarianteTexto; color: string }) {
  const hay = n !== null && n !== undefined;
  return (
    <View style={{ flexDirection: 'row' }} accessible accessibilityLiveRegion="polite" accessibilityLabel={hay ? `${texto}, ${n}` : texto}>
      <Texto variante={variante} color={color} numberOfLines={1} style={{ flexShrink: 1 }}>
        {hay ? `${texto} · ` : texto}
      </Texto>
      {hay ? (
        <Rueda clave={n}>
          <Texto variante={variante} color={color} style={{ fontVariant: ['tabular-nums'] }}>
            {n}
          </Texto>
        </Rueda>
      ) : null}
    </View>
  );
}

/** Entra subiendo un poco; con `orden`, cada pieza espera a la anterior. */
export function Entra({ orden = 0, children, style }: { orden?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { quieto } = useMovimiento();
  const base = quieto ? FadeIn.duration(DURACION.fundido) : FadeInDown.duration(240).easing(CURVA).withInitialValues({ opacity: 0, transform: [{ translateY: 12 }] });
  return (
    <Animated.View style={style} entering={base.delay(orden * 40)}>
      {children}
    </Animated.View>
  );
}

const Trazo = Animated.createAnimatedComponent(Path);
const LARGO = 60;

/** Marca de «hecho» que se dibuja de un trazo. */
export function MarcaDibujada({ tamano, color }: { tamano: number; color: string }) {
  const { quieto } = useMovimiento();
  const falta = useSharedValue(quieto ? 0 : LARGO);
  useEffect(() => {
    falta.set(withDelay(160, withTiming(0, { duration: 320, easing: CURVA })));
  }, [falta]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: falta.get() }));
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 48 48">
      <Trazo d="M10 25 L20 35 L39 14" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[LARGO, LARGO]} animatedProps={props} />
    </Svg>
  );
}

/** Punto con una onda lenta: algo que está pasando ahora. */
export function PuntoVivo({ color, tamano = 9 }: { color: string; tamano?: number }) {
  const { quieto } = useMovimiento();
  const onda = useSharedValue(0);
  useEffect(() => {
    if (!quieto) onda.set(withRepeat(withTiming(1, { duration: 2200, easing: CURVA }), -1));
  }, [quieto, onda]);
  const halo = useAnimatedStyle(() => ({ opacity: quieto ? 0 : 0.4 * (1 - onda.get()), transform: [{ scale: 1 + onda.get() * 0.85 }] }));
  const base = { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: color };
  return (
    <View>
      <Animated.View style={[{ position: 'absolute' }, base, halo]} />
      <View style={base} />
    </View>
  );
}
