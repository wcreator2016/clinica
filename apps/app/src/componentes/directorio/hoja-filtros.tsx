import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Boton, Texto } from '@/componentes/base';
import { colores, espacios, fuentes } from '@/tema/tokens';

/** Opción que se marca o se quita: gris en reposo, azul al elegirla. */
export function Opcion({ activo, texto, onPress }: { activo: boolean; texto: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      style={({ pressed }) => [estilos.opcion, activo && { backgroundColor: colores.relleno }, pressed && { opacity: 0.75 }]}>
      <Texto variante="cuerpo" color={activo ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi }}>
        {texto}
      </Texto>
    </Pressable>
  );
}

export function GrupoFiltro({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <Texto variante="encabezado" accessibilityRole="header">
        {titulo}
      </Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacios.sm }}>{children}</View>
    </View>
  );
}

/** Hoja inferior con los filtros del buscador. Se aplican al momento; el botón de abajo solo la cierra. */
export function HojaFiltros({
  visible,
  onCerrar,
  onLimpiar,
  textoVer,
  children,
}: {
  visible: boolean;
  onCerrar: () => void;
  onLimpiar?: () => void;
  textoVer: string;
  children: ReactNode;
}) {
  const margen = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={estilos.velo} onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Cerrar los filtros" />
        <View style={[estilos.hoja, { paddingBottom: margen.bottom + espacios.md }]}>
          <View style={estilos.cabecera}>
            <Texto variante="titulo" accessibilityRole="header" style={{ flex: 1 }}>
              Filtros
            </Texto>
            <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Cerrar" style={estilos.cerrar}>
              <X size={22} color={colores.tinta} strokeWidth={2} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: espacios.lg, paddingBottom: espacios.lg }}>{children}</ScrollView>
          <View style={{ flexDirection: 'row', gap: espacios.sm }}>
            {onLimpiar ? <Boton titulo="Limpiar" variante="secundario" onPress={onLimpiar} /> : null}
            <Boton titulo={textoVer} onPress={onCerrar} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  velo: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20, 22, 31, 0.45)' },
  hoja: {
    maxHeight: '86%',
    backgroundColor: colores.superficie,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', marginBottom: espacios.md },
  cerrar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcion: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colores.superficie2,
    justifyContent: 'center',
  },
});
