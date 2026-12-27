import { router } from 'expo-router';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { crearEstilos } from '@/tema/estilos';
import { colores, espacios } from '@/tema/tokens';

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

export { Cuenta, Segmento as Pestanas } from '@/componentes/segmento';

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

const estilos = crearEstilos(() => ({
  redondo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.superficie2,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, paddingVertical: 8 },
  nota: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 24, backgroundColor: colores.superficie2 },
}));
