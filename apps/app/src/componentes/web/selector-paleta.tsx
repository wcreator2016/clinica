import { Check, Palette, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { elegirPaleta, type IdPaleta, paletaGuardada, paletas } from '@/tema/paletas';
import { colores, fuentes, radios, sombras } from '@/tema/tokens';
import { Texto } from '../base';
import { useVentana } from '@/componentes/web/use-ventana';

const ids = Object.keys(paletas) as IdPaleta[];

/** Herramienta de desarrollo: probar las paletas en la web. Se quita cuando se elija una. */
export function SelectorPaleta() {
  const [abierto, setAbierto] = useState(false);
  const { width } = useVentana();
  const actual = paletaGuardada();
  // A media altura, fuera del camino de los botones de abajo; el panel se abre hacia arriba.
  const abajo = '50%' as never;
  // Con barra lateral, a su derecha (la barra ocupa 124 px, o 100 por debajo de 1000).
  const izquierda = width < 768 ? 20 : width < 1000 ? 108 : 132;

  return (
    <View style={[estilos.ancla, { bottom: abajo, left: izquierda }]} pointerEvents="box-none">
      {abierto ? (
        <View style={estilos.panel} accessibilityRole="menu">
          <View style={estilos.cabecera}>
            <Texto variante="encabezado">Elige una paleta</Texto>
            <Pressable onPress={() => setAbierto(false)} accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={8}>
              <X size={20} color={colores.tenue} strokeWidth={2} />
            </Pressable>
          </View>
          {ids.map((id) => {
            const p = paletas[id];
            const activa = id === actual;
            return (
              <Pressable
                key={id}
                onPress={() => (activa ? setAbierto(false) : elegirPaleta(id))}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: activa }}
                style={({ hovered }) => [estilos.opcion, (hovered || activa) && { backgroundColor: colores.superficie2 }]}>
                <View style={estilos.muestras}>
                  {[p.colores.fondo, p.colores.tinta, p.colores.agua, p.colores.aguaSuave, p.lavados[0]].map((c, i) => (
                    <View key={i} style={[estilos.muestra, { backgroundColor: c }]} />
                  ))}
                </View>
                <View style={{ flex: 1 }}>
                  <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
                    {p.nombre}
                  </Texto>
                  <Texto variante="cuerpoSm" color={colores.tenue} style={{ fontSize: 13, lineHeight: 17 }}>
                    {p.descripcion}
                  </Texto>
                </View>
                {activa ? <Check size={18} color={colores.aguaTexto} strokeWidth={2.4} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <Pressable
        onPress={() => setAbierto((a) => !a)}
        accessibilityRole="button"
        accessibilityLabel="Cambiar paleta de colores"
        style={({ hovered }) => [estilos.boton, hovered && { backgroundColor: colores.tintaHover }]}>
        <Palette size={18} color={colores.sobreTinta} strokeWidth={2} />
        <Texto variante="etiqueta" color={colores.sobreTinta}>
          Paleta: {paletas[actual].nombre}
        </Texto>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  ancla: { position: 'fixed' as never, left: 20, zIndex: 1000, alignItems: 'flex-start', gap: 10 },
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radios.completo,
    backgroundColor: colores.tinta,
    ...sombras.tarjeta,
  },
  panel: {
    width: 340,
    maxWidth: '90vw' as never,
    backgroundColor: colores.superficie,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.linea,
    padding: 8,
    gap: 2,
    ...sombras.tarjeta,
  },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 8 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radios.md, minHeight: 56 },
  muestras: { flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: colores.linea },
  muestra: { width: 14, height: 36 },
});
