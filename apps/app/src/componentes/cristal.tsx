import { router } from 'expo-router';
import { ArrowLeft, type LucideIcon } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Texto } from '@/componentes/base';
import { iniciales } from '@/componentes/directorio/portada';
import { fondoActivo, bordeVidrio, colores } from '@/tema/tokens';

/** Piezas grandes de la app, en claro y en oscuro (DESIGN.md, App móvil). */

/** Texto encima del degradado cobalto, igual en los dos aspectos. */
export const TINTA_PASE = '#FFFFFF';

/** Se mide en píxeles: con «100%», en Android el dibujo se queda con el primer tamaño y no llena la tarjeta. */
export function Degradado({ colores: tonos }: { colores: readonly string[] }) {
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

/** Degradado del botón y la tarjeta principales. */
export const COBALTO = ['#1F4BE6', '#3B5BFF'] as const;

/** La tarjeta cobalto: la acción o la cita principal. Solo una por pantalla. */
export function Pase({ children, style, onPress, etiqueta }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; etiqueta?: string }) {
  const dentro = (
    <>
      <Degradado colores={COBALTO} />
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

/** Iniciales de una persona, o un icono, en un círculo azul claro. */
export function Retrato({ nombre, icono: Icono, tamano = 118 }: { nombre?: string; icono?: LucideIcon; tamano?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: tamano, height: tamano, borderRadius: tamano / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.aguaSuave }}>
      {Icono ? (
        <Icono size={tamano * 0.48} color={colores.aguaTexto} strokeWidth={2.2} />
      ) : (
        <Texto variante="titulo" color={colores.aguaTexto} style={{ fontSize: tamano * 0.37, lineHeight: tamano * 0.46 }}>
          {iniciales(nombre ?? '')}
        </Texto>
      )}
    </View>
  );
}

/** Botón redondo con un icono: volver, compartir, cambiar el tema… */
export function BotonRedondo({ icono: Icono, etiqueta, onPress }: { icono: LucideIcon; etiqueta: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiqueta} style={({ pressed }) => [estilos.redondo, pressed && estilos.pulsado]}>
      <Icono size={24} color={colores.tinta} strokeWidth={2.1} />
    </Pressable>
  );
}

/** «Volver»: el mismo botón redondo en todas las pantallas. */
export function Volver({ onPress }: { onPress?: () => void }) {
  return <BotonRedondo icono={ArrowLeft} etiqueta="Volver" onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/inicio')))} />;
}

/** Tarjeta pequeña con el icono encima de la palabra. */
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
      <Icono size={28} color={colores.tinta} strokeWidth={2} />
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
      style={({ pressed }) => [estilos.opcion, elegida && { backgroundColor: fondoActivo, borderColor: fondoActivo }, pressed && estilos.pulsado]}>
      {Icono ? <Icono size={28} color={color} strokeWidth={2} /> : null}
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
  pase: { borderRadius: 24, padding: 20, overflow: 'hidden' },
  pulsado: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  redondo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  acceso: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 108,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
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
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
});
