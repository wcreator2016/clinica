import { router } from 'expo-router';
import { type LucideIcon, Navigation, Share2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '@/componentes/base';
import { BotonRedondo, Volver } from '@/componentes/cristal';
import { MiniMapa } from '@/componentes/mini-mapa';
import { estadoHorario, type EstadoHorario } from '@/datos/horario-texto';
import type { Punto } from '@/datos/ubicacion';
import { bordeVidrio, colores, espacios, fuentes, verde } from '@/tema/tokens';
import { distancia } from '@/util/fechas';
import { abrirRuta } from '@/util/ruta';

/** Lugares de la app: clínicas, farmacias, laboratorios y centros de imagen (DESIGN.md, App móvil). */

const PALABRA: Record<EstadoHorario, string> = { '24h': '24 horas', abierto: 'Abierto', cerrado: 'Cerrado' };

/** «● Abierto · 1,2 km». Sin horario que se entienda ni ubicación, no ocupa sitio. */
export function LineaEstado({ horario, metros }: { horario?: string | null; metros: number | null }) {
  const estado = estadoHorario(horario);
  const lejos = distancia(metros);
  if (!estado && !lejos) return null;
  const abierto = estado !== null && estado !== 'cerrado';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 8 }}>
      {estado ? (
        <>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: abierto ? verde.punto : colores.tenue }} />
          <Texto variante="cuerpo" color={abierto ? verde.texto : colores.tenue} style={{ fontFamily: fuentes.semi }}>
            {PALABRA[estado]}
          </Texto>
        </>
      ) : null}
      {lejos ? <Texto variante="cuerpo">{estado ? `· ${lejos}` : lejos}</Texto> : null}
    </View>
  );
}

/** Un lugar en una lista: tocarlo abre su ficha; la flecha lleva hasta él. */
export function TarjetaLugarApp({
  nombre,
  detalle,
  direccion,
  horario,
  metros = null,
  destino,
  onPress,
}: {
  nombre: string;
  detalle?: string;
  direccion?: string | null;
  horario?: string | null;
  metros?: number | null;
  destino: Punto | null;
  onPress: () => void;
}) {
  const estado = estadoHorario(horario);
  const etiqueta = [nombre, detalle, estado && PALABRA[estado], distancia(metros), direccion].filter(Boolean).join('. ');
  return (
    <View style={estilos.tarjeta}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiqueta} style={({ pressed }) => [estilos.texto, pressed && { opacity: 0.7 }]}>
        <Texto variante="encabezado">{nombre}</Texto>
        <LineaEstado horario={horario} metros={metros} />
        {detalle ? (
          <Texto variante="cuerpoSm" color={colores.tinta2}>
            {detalle}
          </Texto>
        ) : null}
        {direccion ? (
          <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={2}>
            {direccion}
          </Texto>
        ) : null}
      </Pressable>
      {destino ? (
        <Pressable
          onPress={() => abrirRuta(destino.lat, destino.lng)}
          accessibilityRole="button"
          accessibilityLabel={`Cómo llegar a ${nombre}`}
          style={({ pressed }) => [estilos.ruta, pressed && { opacity: 0.7 }]}>
          <Navigation size={24} color={colores.aguaTexto} strokeWidth={2.1} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Ficha con el mapa del lugar arriba, de borde a borde, y encima volver y compartir. */
export function PantallaLugar({ lat, lng, compartir, children }: Punto & { compartir: string; children: ReactNode }) {
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <ScrollView contentContainerStyle={{ paddingBottom: bottom + espacios.xl }}>
        <MiniMapa lat={lat} lng={lng} alto={Math.round(height * 0.22) + top} />
        <View style={estilos.contenido}>{children}</View>
      </ScrollView>
      <View style={[estilos.arriba, { top: top + espacios.md }]} pointerEvents="box-none">
        <Volver />
        <BotonRedondo icono={Share2} etiqueta="Compartir" onPress={() => void Share.share({ message: compartir }).catch(() => undefined)} />
      </View>
    </View>
  );
}

/** El nombre del lugar, qué es y si está abierto. */
export function TituloLugar({ icono: Icono, nombre, detalle, horario }: { icono: LucideIcon; nombre: string; detalle: string; horario?: string | null }) {
  return (
    <View style={{ gap: 6 }}>
      <Texto variante="titulo" accessibilityRole="header">
        {nombre}
      </Texto>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icono size={22} color={colores.tenue} strokeWidth={2} />
        <Texto variante="cuerpo" color={colores.tenue} style={{ flex: 1 }}>
          {detalle}
        </Texto>
      </View>
      <LineaEstado horario={horario} metros={null} />
    </View>
  );
}

export const abrirClinica = (slug: string) => router.push({ pathname: '/clinica/[slug]', params: { slug } });
export const abrirLugar = (slug: string) => router.push({ pathname: '/lugar/[slug]', params: { slug } });

const estilos = StyleSheet.create({
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  texto: { flex: 1, gap: 3, paddingVertical: 16, paddingLeft: 18 },
  ruta: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.aguaSuave },
  contenido: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: espacios.lg, gap: espacios.md },
  arriba: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between' },
});
