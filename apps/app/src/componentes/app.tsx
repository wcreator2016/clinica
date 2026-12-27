import { router } from 'expo-router';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { fondoActivo, bordeVidrio, colores, espacios, fuentes, radios, sobreRelleno } from '@/tema/tokens';

/** Piezas que solo usa la app de Android y iPhone (DESIGN.md, App móvil). */

/** Cabecera de una pantalla a la que se entra desde otra: volver y título. */
export function CabeceraVolver({ titulo, siNoHay }: { titulo: string; siNoHay: '/inicio' | '/agenda' | '/perfil' }) {
  return (
    <View style={{ gap: espacios.md }}>
      <Volver onPress={() => (router.canGoBack() ? router.back() : router.replace(siNoHay))} />
      <Texto variante="display" accessibilityRole="header">
        {titulo}
      </Texto>
    </View>
  );
}

/** Vistas de una pantalla, como botones; si no caben en una línea, siguen en otra. */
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
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {opciones.map((o) => {
        const puesta = o.id === activa;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: puesta }}
            accessibilityLabel={o.etiqueta ?? o.texto}
            onPress={() => onCambio(o.id)}
            style={[estilos.pestana, opciones.length === 4 && { minWidth: '47%' }, puesta && { backgroundColor: fondoActivo, borderColor: fondoActivo }]}>
            <Texto variante="cuerpo" numberOfLines={1} adjustsFontSizeToFit color={puesta ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi, flexShrink: 1 }}>
              {o.texto}
            </Texto>
            {o.cuenta ? <Cuenta n={o.cuenta} invertida={puesta} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Número de cosas sin leer. */
export function Cuenta({ n, invertida = false }: { n: number; /** Sobre un fondo de color. */ invertida?: boolean }) {
  return (
    <View style={[estilos.cuenta, invertida && { backgroundColor: colores.sobreTinta }]}>
      <Texto style={{ fontFamily: fuentes.negrita, fontSize: 16, lineHeight: 20, color: invertida ? colores.tinta : sobreRelleno }}>{n > 99 ? '99+' : n}</Texto>
    </View>
  );
}

/** Icono en un círculo gris. */
export function IconoRedondo({ icono: Icono, tamano = 56 }: { icono: LucideIcon; tamano?: number }) {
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
      {final ?? <ChevronRight size={28} color={colores.tenue} strokeWidth={2} />}
    </Pressable>
  );
}

/** Nota corta sobre gris. Con `alerta`, el icono va en rojo. */
export function Nota({ icono: Icono, alerta = false, children }: { icono: LucideIcon; alerta?: boolean; children: ReactNode }) {
  return (
    <View style={estilos.nota}>
      <Icono size={26} color={alerta ? colores.error : colores.tinta} strokeWidth={2.1} />
      <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
        {children}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  redondo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.superficie2,
  },
  pestana: {
    flexGrow: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  cuenta: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: radios.completo,
    backgroundColor: colores.relleno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, paddingVertical: 8 },
  nota: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 24, backgroundColor: colores.superficie2 },
});
