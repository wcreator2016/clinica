import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '@/componentes/base';
import { Pildora, usePildora } from '@/componentes/pildora';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { crearEstilos } from '@/tema/estilos';
import { vibrar } from '@/tema/movimiento';
import { bordeVidrio, colores, sobreRelleno } from '@/tema/tokens';

/** Alto de la barra flotante con su margen, sin contar la zona segura del teléfono. */
export const ALTO_BARRA = 96;

/** Barra de abajo de la app: flota sobre el contenido, con icono y palabra grandes. */
export function BarraApp({ state, descriptors, emitter, navigateToTab, visibles }: BottomTabBarProps & { visibles: readonly string[] }) {
  const { bottom } = useSafeAreaInsets();
  const [teclado, setTeclado] = useState(false);
  useEffect(() => {
    const abre = Keyboard.addListener('keyboardDidShow', () => setTeclado(true));
    const cierra = Keyboard.addListener('keyboardDidHide', () => setTeclado(false));
    return () => {
      abre.remove();
      cierra.remove();
    };
  }, []);
  const { width } = useWindowDimensions();
  const actual = state.routes[state.index]?.name;
  // Lo que no tiene pestaña (Ayuda, directorios, Horarios) deja marcada aquella desde la que se abrió.
  const [ultima, setUltima] = useState(actual);
  if (visibles.includes(actual) && actual !== ultima) setUltima(actual);
  const marcada = [actual, ultima].find((n) => visibles.includes(n)) ?? visibles[0];
  const pildora = usePildora(marcada);
  if (teclado) return null;
  const alto = ALTO_BARRA + bottom + 24;
  return (
    <>
    {actual === 'mapa' ? null : (
      <View style={[estilos.velo, { height: alto }]} pointerEvents="none">
        <Svg width={width} height={alto}>
          <Defs>
            <LinearGradient id="velo" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colores.fondo} stopOpacity={0} />
              <Stop offset="0.45" stopColor={colores.fondo} stopOpacity={0.94} />
              <Stop offset="1" stopColor={colores.fondo} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={alto} fill="url(#velo)" />
        </Svg>
      </View>
    )}
    <View style={[estilos.barra, { bottom: Math.max(bottom, 6) + 8 }]} accessibilityRole="tablist">
      <Pildora estilo={pildora.estilo} radio={30} />
      {visibles.map((nombre) => {
        const i = state.routes.findIndex((r) => r.name === nombre);
        const ruta = state.routes[i];
        if (!ruta) return null;
        const { options } = descriptors[ruta.key];
        const activa = nombre === marcada;
        const color = activa ? sobreRelleno : colores.tinta;
        const cuenta = options.tabBarBadge;
        return (
          <Pressable
            key={ruta.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={cuenta ? `${options.title}, ${cuenta} sin leer` : options.title}
            onLayout={(e) => pildora.medir(nombre, e.nativeEvent.layout)}
            onPress={() => {
              if (!activa) vibrar('seleccion');
              const e = emitter.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
              if (e.defaultPrevented) return;
              pildora.hacia(nombre);
              if (state.index !== i) navigateToTab(ruta.key);
            }}
            style={estilos.boton}>
            {options.tabBarIcon?.({ focused: activa, color, size: 25 })}
            <Texto variante="etiqueta" color={color} numberOfLines={1} adjustsFontSizeToFit>
              {options.title}
            </Texto>
            {cuenta ? <View style={estilos.punto} /> : null}
          </Pressable>
        );
      })}
    </View>
    </>
  );
}

const estilos = crearEstilos(() => ({
  velo: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barra: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 4,
    padding: 6,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: bordeVidrio,
    // Opaca: el contenido pasa por debajo y las letras no deben mezclarse.
    backgroundColor: colores.superficie,
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  boton: { flex: 1, minHeight: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', gap: 1, paddingHorizontal: 8 },
  punto: { position: 'absolute', top: 8, right: '28%', width: 13, height: 13, borderRadius: 7, backgroundColor: '#C22A3F', borderWidth: 2, borderColor: '#FFFFFF' },
}));
