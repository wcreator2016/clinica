import { router } from 'expo-router';
import { ArrowLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Texto } from '@/componentes/base';
import { colores, espacios, fuentes, radios } from '@/tema/tokens';

/** Piezas que solo usa la app de Android y iPhone (estilo «Blanco», DESIGN.md). */

/** Cabecera de una pantalla a la que se entra desde otra: volver y título. */
export function CabeceraVolver({ titulo, siNoHay }: { titulo: string; siNoHay: '/inicio' | '/agenda' | '/perfil' }) {
  return (
    <View style={estilos.cabecera}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace(siNoHay))}
        accessibilityRole="button"
        accessibilityLabel="Volver"
        hitSlop={6}
        style={({ pressed }) => [estilos.redondo, pressed && { backgroundColor: colores.linea }]}>
        <ArrowLeft size={20} color={colores.tinta} strokeWidth={2.2} />
      </Pressable>
      <Texto variante="titulo" accessibilityRole="header">
        {titulo}
      </Texto>
    </View>
  );
}

/** Pestañas subrayadas, como las categorías de Buscar. */
export function Pestanas<T extends string>({
  opciones,
  activa,
  onCambio,
}: {
  opciones: readonly { id: T; texto: string; cuenta?: number; etiqueta?: string }[];
  activa: T;
  onCambio: (id: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      style={{ marginHorizontal: -20, flexGrow: 0 }}
      contentContainerStyle={{ gap: 22, paddingHorizontal: 20 }}>
      {opciones.map((o) => {
        const puesta = o.id === activa;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: puesta }}
            accessibilityLabel={o.etiqueta ?? o.texto}
            onPress={() => onCambio(o.id)}
            style={[estilos.pestana, puesta && { borderBottomColor: colores.tinta }]}>
            <Texto variante="encabezado" color={puesta ? colores.tinta : colores.tenue}>
              {o.texto}
            </Texto>
            {o.cuenta ? <Cuenta n={o.cuenta} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Número de cosas sin leer. */
export function Cuenta({ n }: { n: number }) {
  return (
    <View style={estilos.cuenta}>
      <Texto style={{ fontFamily: fuentes.negrita, fontSize: 12, lineHeight: 16, color: colores.sobreTinta }}>{n > 99 ? '99+' : n}</Texto>
    </View>
  );
}

/** Icono en un círculo gris. */
export function IconoRedondo({ icono: Icono, tamano = 44 }: { icono: LucideIcon; tamano?: number }) {
  return (
    <View style={[estilos.redondo, { width: tamano, height: tamano, borderRadius: tamano / 2 }]}>
      <Icono size={Math.round(tamano * 0.45)} color={colores.tinta} strokeWidth={2} />
    </View>
  );
}

/** Fila de menú: icono, texto y una flecha. Sin tarjeta ni línea. */
export function FilaMenu({
  icono,
  titulo,
  detalle,
  onPress,
  etiqueta,
  final,
}: {
  icono: LucideIcon;
  titulo: string;
  detalle?: string;
  onPress: () => void;
  etiqueta?: string;
  /** En lugar de la flecha. */
  final?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? (detalle ? `${titulo}. ${detalle}` : titulo)}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.6 }]}>
      <IconoRedondo icono={icono} />
      <View style={{ flex: 1, gap: 1 }}>
        <Texto variante="encabezado">{titulo}</Texto>
        {detalle ? (
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {detalle}
          </Texto>
        ) : null}
      </View>
      {final ?? <ChevronRight size={20} color={colores.tenue} strokeWidth={2} />}
    </Pressable>
  );
}

/** Nota corta sobre gris. Con `alerta`, el icono va en rojo. */
export function Nota({ icono: Icono, alerta = false, children }: { icono: LucideIcon; alerta?: boolean; children: ReactNode }) {
  return (
    <View style={estilos.nota}>
      <Icono size={18} color={alerta ? colores.error : colores.tinta} strokeWidth={2.1} />
      <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
        {children}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: espacios.sm },
  redondo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.superficie2,
  },
  pestana: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  cuenta: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: radios.completo,
    backgroundColor: colores.relleno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 8 },
  nota: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 16, backgroundColor: colores.superficie2 },
});
