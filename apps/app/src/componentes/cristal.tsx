import { router } from 'expo-router';
import { ArrowLeft, Check, type LucideIcon } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Texto } from '@/componentes/base';
import { fotoValida, iniciales } from '@/componentes/directorio/portada';
import type { TasaBcv } from '@/api/cliente';
import { Tocable } from '@/componentes/tocable';
import { crearEstilos } from '@/tema/estilos';
import { CURVA, DURACION } from '@/tema/movimiento';
import { fondoActivo, bordeVidrio, colores, fuentes, sobreRelleno } from '@/tema/tokens';
import { precioDual } from '@/util/precio';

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
export const COBALTO = ['#1B35FF', '#1469FF'] as const;
/** Hasta el celeste: solo donde no lleva texto encima. */
export const VIVO = ['#1B35FF', '#1469FF', '#00BDFF'] as const;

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
    <Tocable
      vibra="toque"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={[estilos.pase, style]}>
      {dentro}
    </Tocable>
  );
}

/** Iniciales de una persona, o un icono, en un círculo azul claro. */
export function Retrato({ nombre, icono: Icono, fotoUrl, tamano = 118 }: { nombre?: string; icono?: LucideIcon; fotoUrl?: string | null; tamano?: number }) {
  const [fallo, setFallo] = useState(false);
  if (fotoValida(fotoUrl) && !fallo) {
    return <Image source={{ uri: fotoUrl }} onError={() => setFallo(true)} accessible={false} style={{ width: tamano, height: tamano, borderRadius: tamano / 2 }} />;
  }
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

/** Botones transparentes de la cabecera azul. */
export const SOBRE_AZUL = { backgroundColor: 'rgba(8, 32, 150, 0.34)', borderColor: 'rgba(255, 255, 255, 0.4)' } as const;

/** Botón redondo con un icono: volver, compartir, cambiar el tema… */
export function BotonRedondo({ icono: Icono, etiqueta, onPress, sobreAzul = false }: { icono: LucideIcon; etiqueta: string; onPress: () => void; /** En la cabecera azul. */ sobreAzul?: boolean }) {
  return (
    <Tocable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiqueta} style={[estilos.redondo, sobreAzul && SOBRE_AZUL]}>
      <Icono size={24} color={sobreAzul ? '#FFFFFF' : colores.tinta} strokeWidth={2.1} />
    </Tocable>
  );
}

/** «Volver»: el mismo botón redondo en todas las pantallas. */
export function Volver({ onPress }: { onPress?: () => void }) {
  return <BotonRedondo icono={ArrowLeft} etiqueta="Volver" onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/inicio')))} />;
}

/** Arriba de cada paso de «Pedir cita»: volver, por dónde va y, si hace falta, otra acción. */
export function CabezaPaso({ paso, de = 2, onVolver }: { paso: number; de?: number; onVolver: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Volver onPress={onVolver} />
      <View style={{ flex: 1, flexDirection: 'row', gap: 6 }} accessible accessibilityRole="progressbar" accessibilityLabel={`Paso ${paso} de ${de}`}>
        {Array.from({ length: de }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < paso ? fondoActivo : colores.superficie2 }} />
        ))}
      </View>
      <Texto variante="cuerpoSm" color={colores.tenue} accessibilityElementsHidden importantForAccessibility="no">
        {`${paso}/${de}`}
      </Texto>
    </View>
  );
}

/** Filtro que se marca de un toque: negro (o blanco en oscuro) y con su ✓ cuando está puesto. */
export function Chip({ texto, activo = false, punto, icono: Icono, onPress }: { texto: string; activo?: boolean; punto?: string; icono?: LucideIcon; onPress: () => void }) {
  const color = activo ? sobreRelleno : colores.tinta;
  const marca = activo && !Icono;
  return (
    <Tocable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={texto}
      vibra="seleccion"
      accessibilityState={{ selected: activo }}
      style={[estilos.chip, activo && { backgroundColor: fondoActivo, borderColor: fondoActivo }]}>
      {punto ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: punto }} /> : null}
      <Texto variante="cuerpo" color={color} style={{ fontFamily: fuentes.semi }}>
        {texto}
      </Texto>
      {marca ? (
        <Animated.View entering={ZoomIn.duration(DURACION.corta).easing(CURVA).withInitialValues({ transform: [{ scale: 0.85 }] })}>
          <Check size={18} color={color} strokeWidth={2.8} />
        </Animated.View>
      ) : Icono ? (
        <Icono size={18} color={color} strokeWidth={2.2} />
      ) : null}
    </Tocable>
  );
}

/** Los filtros, todos a la vista: llenan el ancho y siguen en otra fila si no caben. Nunca se cortan en el borde. */
export function FilaChips({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

/** «USD 40» grande y su equivalente en bolívares al lado. */
export function Precio({ usd, tasa }: { usd: number | null; tasa: TasaBcv | null }) {
  const p = precioDual(usd, tasa);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}>
      <Texto variante="encabezado">{p.usd}</Texto>
      {p.bs ? (
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {p.bs}
        </Texto>
      ) : null}
    </View>
  );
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
    <Tocable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={cuenta > 0 ? `${titulo}, ${cuenta} sin leer` : titulo}
      style={[estilos.acceso]}>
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
    </Tocable>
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
  const color = elegida ? sobreRelleno : colores.tinta;
  return (
    <Tocable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      accessibilityLabel={detalle ? `${titulo}. ${detalle}` : titulo}
      style={[estilos.opcion, elegida && { backgroundColor: fondoActivo, borderColor: fondoActivo }]}>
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
    </Tocable>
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

const estilos = crearEstilos(() => ({
  pase: { borderRadius: 24, padding: 20, overflow: 'hidden' },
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
  chip: {
    flexGrow: 1,
    minWidth: '47%',
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    borderRadius: 26,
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
}));
