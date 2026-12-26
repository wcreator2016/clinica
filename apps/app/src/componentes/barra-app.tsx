import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '@/componentes/base';
import { bordeVidrio, colores } from '@/tema/tokens';

/** Alto de la barra flotante con su margen, sin contar la zona segura del teléfono. */
export const ALTO_BARRA = 108;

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
  // El mapa ocupa toda la pantalla y tiene su propio «Volver».
  if (teclado || state.routes[state.index]?.name === 'mapa') return null;
  return (
    <View style={[estilos.barra, { bottom: Math.max(bottom, 6) + 6 }]} accessibilityRole="tablist">
      {visibles.map((nombre) => {
        const i = state.routes.findIndex((r) => r.name === nombre);
        const ruta = state.routes[i];
        if (!ruta) return null;
        const { options } = descriptors[ruta.key];
        const activa = state.index === i;
        const color = activa ? colores.sobreTinta : colores.tinta;
        const cuenta = options.tabBarBadge;
        return (
          <Pressable
            key={ruta.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={cuenta ? `${options.title}, ${cuenta} sin leer` : options.title}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
              if (!activa && !e.defaultPrevented) navigateToTab(ruta.key);
            }}
            style={[estilos.boton, activa && { backgroundColor: colores.relleno }]}>
            {options.tabBarIcon?.({ focused: activa, color, size: 30 })}
            <Texto variante="cuerpoSm" color={color} numberOfLines={1} adjustsFontSizeToFit>
              {options.title}
            </Texto>
            {cuenta ? <View style={estilos.punto} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 4,
    padding: 7,
    borderRadius: 36,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    // Opaca: el contenido pasa por debajo y las letras no deben mezclarse.
    backgroundColor: colores.superficie,
  },
  boton: { flex: 1, minHeight: 74, borderRadius: 29, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4 },
  punto: { position: 'absolute', top: 9, right: '26%', width: 14, height: 14, borderRadius: 7, backgroundColor: '#C22A3F', borderWidth: 2, borderColor: '#FFFFFF' },
});
