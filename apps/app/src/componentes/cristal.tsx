import { router } from 'expo-router';
import { ArrowLeft, type LucideIcon } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Texto } from '@/componentes/base';
import { iniciales } from '@/componentes/directorio/portada';
import { bordeVidrio, colores } from '@/tema/tokens';

/** Piezas del estilo «Cristal» y «Noche» de la app (DESIGN.md, App móvil). */

/** Tinta de lo que va sobre el degradado, igual en los dos aspectos. */
export const TINTA_PASE = '#10142B';

/** Se mide en píxeles: con «100%», en Android el dibujo se queda con el primer tamaño y no llena la tarjeta. */
function Degradado({ colores: tonos }: { colores: readonly string[] }) {
  const [t, setT] = useState({ w: 0, h: 0 });
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={({ nativeEvent: { layout } }) => setT({ w: Math.ceil(layout.width), h: Math.ceil(layout.height) })}>
      {t.w > 0 ? (
        <Svg key={`${t.w}x${t.h}`} width={t.w} height={t.h}>
          <Defs>
            <LinearGradient id="pase" x1="0" y1="0" x2="1" y2="1">
              {tonos.map((c, i) => (
                <Stop key={c} offset={i / (tonos.length - 1)} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={t.w} height={t.h} fill="url(#pase)" />
        </Svg>
      ) : null}
    </View>
  );
}

/** La tarjeta brillante de la cita: el sello de la app. Solo una por pantalla. */
export function Pase({ children, style, onPress, etiqueta }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; etiqueta?: string }) {
  const dentro = (
    <>
      <Degradado colores={['#A9D2FF', '#C9B4FF', '#FFC9DA', '#FFE0AE']} />
      {children}
    </>
  );
  if (!onPress) return <View style={[estilos.pase, style]}>{dentro}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [estilos.pase, style, pressed && estilos.pulsado]}>
      {dentro}
    </Pressable>
  );
}

/** Iniciales de una persona, o un icono, sobre el degradado. */
export function Retrato({ nombre, icono: Icono, tamano = 118 }: { nombre?: string; icono?: LucideIcon; tamano?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: tamano, height: tamano, borderRadius: tamano / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Degradado colores={['#A9D2FF', '#C9B4FF', '#FFC9DA']} />
      {Icono ? (
        <Icono size={tamano * 0.52} color={TINTA_PASE} strokeWidth={2.2} />
      ) : (
        <Texto variante="titulo" color={TINTA_PASE} style={{ fontSize: tamano * 0.37, lineHeight: tamano * 0.46 }}>
          {iniciales(nombre ?? '')}
        </Texto>
      )}
    </View>
  );
}

/** «Volver», siempre con la palabra: una flecha sola no la entiende todo el mundo. */
export function Volver({ onPress }: { onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/inicio')))}
      accessibilityRole="button"
      accessibilityLabel="Volver"
      style={({ pressed }) => [estilos.volver, pressed && estilos.pulsado]}>
      <ArrowLeft size={28} color={colores.tinta} strokeWidth={2.2} />
      <Texto variante="cuerpo">Volver</Texto>
    </Pressable>
  );
}

/** Botón de vidrio con el icono encima de la palabra. */
export function Acceso({
  titulo,
  icono: Icono,
  onPress,
  cuenta = 0,
}: {
  titulo: string;
  icono: LucideIcon;
  onPress: () => void;
  /** Cosas sin leer. */
  cuenta?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={cuenta > 0 ? `${titulo}, ${cuenta} sin leer` : titulo}
      style={({ pressed }) => [estilos.acceso, pressed && estilos.pulsado]}>
      <Icono size={34} color={colores.tinta} strokeWidth={2} />
      <Texto variante="encabezado" style={{ textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>
        {titulo}
      </Texto>
      {cuenta > 0 ? (
        <View style={estilos.cuenta}>
          <Texto variante="cuerpoSm" color="#FFFFFF" style={{ lineHeight: 22 }}>
            {cuenta > 99 ? '99+' : cuenta}
          </Texto>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Opción grande de una lista: se toca y se avanza. */
export function OpcionGrande({
  titulo,
  detalle,
  icono: Icono,
  elegida = false,
  onPress,
}: {
  titulo: string;
  detalle?: string;
  icono?: LucideIcon;
  elegida?: boolean;
  onPress: () => void;
}) {
  const color = elegida ? colores.sobreTinta : colores.tinta;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      accessibilityLabel={detalle ? `${titulo}. ${detalle}` : titulo}
      style={({ pressed }) => [estilos.opcion, elegida && { backgroundColor: colores.relleno, borderColor: colores.relleno }, pressed && estilos.pulsado]}>
      {Icono ? <Icono size={34} color={color} strokeWidth={2} /> : null}
      <View style={{ flex: 1 }}>
        <Texto variante="encabezado" color={color}>
          {titulo}
        </Texto>
        {detalle ? (
          <Texto variante="cuerpoSm" color={elegida ? color : colores.tenue}>
            {detalle}
          </Texto>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Cabecera de la ficha de un lugar: icono grande, nombre y qué es. */
export function CabezaFicha({ icono, titulo, detalle }: { icono: LucideIcon; titulo: string; detalle: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Retrato icono={icono} tamano={96} />
      <Texto variante="titulo" accessibilityRole="header" style={{ textAlign: 'center' }}>
        {titulo}
      </Texto>
      <Texto variante="cuerpo" color={colores.tenue} style={{ textAlign: 'center' }}>
        {detalle}
      </Texto>
    </View>
  );
}

/** Un dato con su icono delante. */
export function Dato({ icono: Icono, children }: { icono: LucideIcon; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Icono size={28} color={colores.tinta} strokeWidth={2} />
      <Texto variante="cuerpo" style={{ flex: 1 }}>
        {children}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  pase: { borderRadius: 36, padding: 24, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.75)' },
  pulsado: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  volver: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    minHeight: 56,
    paddingLeft: 14,
    paddingRight: 22,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
  },
  acceso: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 108,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
  },
  cuenta: {
    position: 'absolute',
    top: 10,
    right: 12,
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C22A3F',
  },
  opcion: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
  },
});
