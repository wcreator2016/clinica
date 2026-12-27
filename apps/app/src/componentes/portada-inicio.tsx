import { ArrowRight, ArrowUpRight, CalendarPlus, type LucideIcon } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PuntoVivo } from '@/componentes/animado';
import { Texto } from '@/componentes/base';
import { Degradado, VIVO } from '@/componentes/cristal';
import { Tocable } from '@/componentes/tocable';
import { crearEstilos, porTema } from '@/tema/estilos';
import { colores, ES_NOCHE, type Servicio, servicios, verde } from '@/tema/tokens';

/** Piezas del Inicio de la app: cabecera azul, mapa a todo el ancho y servicios a color (DESIGN.md, App móvil). */

/** Fondo azul de borde a borde, con un brillo celeste en la esquina. */
export function CabeceraAzul({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const [t, setT] = useState({ w: 0, h: 0 });
  const [a, b, c] = ES_NOCHE ? ['#1626C4', '#1238C8', '#0F3DC4'] : ['#1B2FFF', '#1457FF', '#0A76FF'];
  return (
    <View
      style={[estilos.cabecera, { paddingTop: top + 12 }]}
      onLayout={({ nativeEvent: { layout } }) => setT({ w: Math.ceil(layout.width), h: Math.ceil(layout.height) })}>
      {t.w > 0 ? (
        <Svg key={`${t.w}x${t.h}`} width={t.w} height={t.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="cielo" x1="0" y1="0" x2="0.7" y2="1">
              <Stop offset="0" stopColor={a} />
              <Stop offset="0.6" stopColor={b} />
              <Stop offset="1" stopColor={c} />
            </LinearGradient>
            <RadialGradient id="brillo" cx={t.w} cy={0} r={t.w * 0.72} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={ES_NOCHE ? '#0090D8' : '#00C8FF'} stopOpacity={1} />
              <Stop offset="1" stopColor={ES_NOCHE ? '#0090D8' : '#00C8FF'} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={t.w} height={t.h} fill="url(#cielo)" />
          <Rect width={t.w} height={t.h} fill="url(#brillo)" />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

/** Círculo azul con una flecha. */
function Flecha({ icono: Icono, tamano }: { icono: LucideIcon; tamano: number }) {
  return (
    <View style={{ width: tamano, height: tamano, borderRadius: tamano / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Degradado colores={VIVO} />
      <Icono size={26} color="#FFFFFF" strokeWidth={2.4} />
    </View>
  );
}

/** La acción principal: blanca sobre la cabecera azul, igual en claro y en oscuro. */
export function PedirCita({ hoy, onPress }: { /** Profesionales con hora hoy. */ hoy: number; onPress: () => void }) {
  return (
    <Tocable vibra="toque" onPress={onPress} accessibilityRole="button" accessibilityLabel={hoy > 0 ? `Pedir cita. ${hoy} con hora hoy` : 'Pedir cita'} style={estilos.pedir}>
      <CalendarPlus size={32} color={AZUL_TEXTO} strokeWidth={2} />
      <View style={{ flex: 1 }}>
        <Texto variante="titulo" color={AZUL_TEXTO} numberOfLines={1} adjustsFontSizeToFit>
          Pedir cita
        </Texto>
        {hoy > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <PuntoVivo color={verde.punto} />
            <Texto variante="cuerpoSm" color="#0B6B4C" numberOfLines={1} style={{ flexShrink: 1 }}>
              {hoy} con hora hoy
            </Texto>
          </View>
        ) : null}
      </View>
      <Flecha icono={ArrowRight} tamano={52} />
    </Tocable>
  );
}

const PLANO = porTema(() =>
  ES_NOCHE
    ? { suelo: '#13234A', calle: '#2A4175', agua: '#0D4A86', parque: '#0F4540', borde: '#25406F' }
    : { suelo: '#D9EFFF', calle: '#FFFFFF', agua: '#9FD6FF', parque: '#BFF0D6', borde: '#BFE0FF' },
);

/** Las mismas gotas del mapa, en tanto por uno del plano. */
const GOTAS = [
  { x: 0.15, y: 0.4, imagen: require('../../assets/images/mapa/pin-farmacia-elegido.png') },
  { x: 0.4, y: 0.27, imagen: require('../../assets/images/mapa/pin-consultorio-elegido.png') },
  { x: 0.65, y: 0.41, imagen: require('../../assets/images/mapa/pin-clinica-elegido.png') },
  { x: 0.88, y: 0.29, imagen: require('../../assets/images/mapa/pin-laboratorio-elegido.png') },
];

/** Entrada al mapa: un dibujo a todo el ancho con gotas de colores y su nombre en grande. */
export function MapaGrande({ n, alto, onPress }: { n?: number; alto: number; onPress: () => void }) {
  const [w, setW] = useState(0);
  return (
    <Tocable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={n ? `Mapa, ${n} lugares` : 'Mapa'}
      onLayout={({ nativeEvent: { layout } }) => setW(Math.ceil(layout.width))}
      style={[estilos.mapa, { height: alto, backgroundColor: PLANO.suelo, borderColor: PLANO.borde }]}>
      {w > 0 ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg key={`${w}x${alto}`} width={w} height={alto} viewBox="0 0 320 170" preserveAspectRatio="xMidYMid slice">
            <Rect x={214} y={58} width={84} height={46} rx={12} fill={PLANO.parque} />
            <Rect x={-10} y={20} width={58} height={40} rx={12} fill={PLANO.parque} />
            <Path d="M0 148q90 22 170 4t150-8v40H0z" fill={PLANO.agua} />
            <Path d="M-5 34 325 50M-5 122 325 100M62-5 78 190M142-5v195M206-5 190 190M306-5v195" stroke={PLANO.calle} strokeWidth={8} fill="none" />
            <Path d="M-5 78 325 74" stroke={PLANO.calle} strokeWidth={4} fill="none" />
          </Svg>
          {GOTAS.map((g) => (
            <Image key={g.x} source={g.imagen} style={{ position: 'absolute', width: 38, height: 48, left: g.x * w - 19, top: g.y * alto - 34 }} />
          ))}
        </View>
      ) : null}
      <View style={estilos.pieMapa}>
        <Texto variante="subtitulo" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>
          Mapa
          {n ? <Texto color={colores.tenue} style={{ letterSpacing: 0, fontVariant: ['tabular-nums'] }}>{`   ${n} lugares`}</Texto> : null}
        </Texto>
        <Flecha icono={ArrowUpRight} tamano={44} />
      </View>
    </Tocable>
  );
}

/** Un servicio con su color: icono en un cuadro y el nombre debajo, o al lado si va a todo el ancho. */
export function TarjetaServicio({
  servicio,
  titulo,
  n,
  icono: Icono,
  ancha = false,
  style,
  onPress,
}: {
  servicio: Servicio;
  titulo: string;
  n?: number;
  icono: LucideIcon;
  ancha?: boolean;
  style?: ViewStyle;
  onPress: () => void;
}) {
  const s = servicios[servicio];
  return (
    <Tocable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={n ? `${titulo}, ${n}` : titulo}
      style={[estilos.tarjeta, ancha && estilos.ancha, { backgroundColor: s.fondo, borderColor: s.borde }, style]}>
      <View style={estilos.icono}>
        <Degradado colores={s.icono} />
        <Icono size={23} color="#FFFFFF" strokeWidth={2.3} />
      </View>
      <Texto variante="encabezado" numberOfLines={1} adjustsFontSizeToFit style={ancha && { flex: 1 }}>
        {titulo}
        {n ? <Texto color={colores.tinta2} style={{ fontVariant: ['tabular-nums'] }}>{`  ${n}`}</Texto> : null}
      </Texto>
    </Tocable>
  );
}

const AZUL_TEXTO = '#1636E0';
const estilos = crearEstilos(() => ({
  cabecera: { paddingHorizontal: 20, paddingBottom: 16, gap: 12, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden', backgroundColor: '#1457FF' },
  pedir: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 20, paddingRight: 13, paddingVertical: 8, borderRadius: 28, backgroundColor: '#FFFFFF' },
  mapa: { borderRadius: 28, borderWidth: 1, overflow: 'hidden', justifyContent: 'flex-end' },
  pieMapa: { flexDirection: 'row', alignItems: 'center', margin: 8, paddingLeft: 18, paddingRight: 5, paddingVertical: 5, borderRadius: 29, backgroundColor: colores.superficie },
  tarjeta: { flex: 1, minHeight: 78, paddingHorizontal: 14, paddingVertical: 7, gap: 1, justifyContent: 'space-between', borderRadius: 24, borderWidth: 1 },
  ancha: { flex: 0, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
  icono: { width: 36, height: 36, borderRadius: 13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
}));
