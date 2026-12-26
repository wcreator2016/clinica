import type { LucideIcon } from 'lucide-react-native';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  colores,
  ES_APP,
  espacios,
  estadosCita,
  type EstadoCita,
  radios,
  sombras,
  sombrasWeb,
  TOQUE_MINIMO,
  tipografia,
  type VarianteTexto,
} from '@/tema/tokens';
import { IconoEstado } from './iconos';

export function Texto({
  variante = 'cuerpo',
  color = colores.tinta,
  style,
  ...resto
}: TextProps & { variante?: VarianteTexto; color?: string }) {
  return <Text {...resto} style={[tipografia[variante], { color }, style]} />;
}

/** Pantalla con fondo piedra, zona segura y desplazamiento. */
export function Pantalla({
  children,
  desplazable = true,
  pie,
  refDesplazable,
  fondo,
}: {
  children: ReactNode;
  desplazable?: boolean;
  fondo?: string;
  pie?: ReactNode;
  /** Para llevar la vista a una parte de la pantalla (por ejemplo, desde el pie). */
  refDesplazable?: RefObject<ComponentRef<typeof ScrollView> | null>;
}) {
  return (
    <SafeAreaView style={[estilos.pantalla, fondo ? { backgroundColor: fondo } : null]} edges={['top', 'left', 'right']}>
      {desplazable ? (
        <ScrollView ref={refDesplazable} contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.columna}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[estilos.contenido, { flex: 1 }]}>
          <View style={[estilos.columna, { flex: 1 }]}>{children}</View>
        </View>
      )}
      {pie ? <View style={estilos.pie}>{pie}</View> : null}
    </SafeAreaView>
  );
}

type VarianteBoton = 'primario' | 'secundario' | 'acento' | 'peligro';

export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  cargando = false,
  desactivado = false,
  icono: Icono,
  compacto = false,
  style,
  etiquetaAccesible,
  soloVisual = false,
}: {
  titulo: string;
  onPress: () => void;
  /** Dentro de otro elemento pulsable: se dibuja igual, pero sin ser un botón propio. */
  soloVisual?: boolean;
  variante?: VarianteBoton;
  cargando?: boolean;
  desactivado?: boolean;
  icono?: LucideIcon;
  compacto?: boolean;
  style?: ViewStyle;
  etiquetaAccesible?: string;
}) {
  const v = variantesBoton[variante];
  const inactivo = desactivado || cargando;
  if (soloVisual) {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[estilos.boton, compacto && estilos.botonCompacto, { backgroundColor: v.fondo, borderColor: v.borde }, style]}>
        {Icono ? <Icono size={18} color={v.texto} strokeWidth={2} /> : null}
        <Texto variante="encabezado" color={v.texto} style={compacto ? { fontSize: 16 } : undefined}>
          {titulo}
        </Texto>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible ?? titulo}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.boton,
        compacto && estilos.botonCompacto,
        { backgroundColor: pressed ? v.fondoPulsado : v.fondo, borderColor: v.borde },
        !ES_APP && variante === 'primario' && !inactivo && { boxShadow: sombrasWeb.brillo },
        inactivo && { opacity: 0.55 },
        ES_APP && pressed && { transform: [{ scale: 0.98 }] },
        style,
      ]}>
      {cargando ? (
        <ActivityIndicator color={v.texto} />
      ) : (
        <>
          {Icono ? <Icono size={18} color={v.texto} strokeWidth={2} /> : null}
          <Texto variante="encabezado" color={v.texto} style={compacto ? { fontSize: 16 } : undefined}>
            {titulo}
          </Texto>
        </>
      )}
    </Pressable>
  );
}

const variantesBoton: Record<VarianteBoton, { fondo: string; fondoPulsado: string; texto: string; borde: string }> = {
  primario: { fondo: colores.relleno, fondoPulsado: colores.rellenoHover, texto: colores.sobreTinta, borde: colores.relleno },
  // En la app, los botones secundarios son grises y sin borde.
  secundario: ES_APP
    ? { fondo: colores.superficie2, fondoPulsado: colores.linea, texto: colores.tinta, borde: 'transparent' }
    : { fondo: colores.superficie, fondoPulsado: colores.superficie2, texto: colores.tinta, borde: colores.linea },
  acento: { fondo: colores.agua, fondoPulsado: colores.aguaHover, texto: colores.sobreAgua, borde: colores.agua },
  peligro: ES_APP
    ? { fondo: colores.superficie2, fondoPulsado: colores.linea, texto: colores.error, borde: 'transparent' }
    : { fondo: colores.superficie, fondoPulsado: colores.superficie2, texto: colores.error, borde: colores.linea },
};

/** `plana`: en la app va directa sobre el fondo, sin línea ni relleno (formularios). En la web no cambia. */
export function Tarjeta({ children, style, plana = false }: { children: ReactNode; style?: ViewStyle; plana?: boolean }) {
  return <View style={[estilos.tarjeta, style, ES_APP && plana && { borderWidth: 0, padding: 0 }]}>{children}</View>;
}

/** Campo con etiqueta visible encima, ayuda y error junto al campo. */
export function Campo({
  etiqueta,
  ayuda,
  error,
  ...resto
}: TextInputProps & { etiqueta: string; ayuda?: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Texto variante="cuerpoSm" style={{ fontFamily: tipografia.encabezado.fontFamily }}>
        {etiqueta}
      </Texto>
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor={colores.tenue}
        {...resto}
        style={[estilos.campo, error ? { borderColor: colores.error } : null, resto.style]}
      />
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
          {error}
        </Texto>
      ) : ayuda ? (
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {ayuda}
        </Texto>
      ) : null}
    </View>
  );
}

/** Insignia de estado: siempre icono y palabra, nunca solo color. */
export function InsigniaEstado({ estado }: { estado: EstadoCita }) {
  const e = estadosCita[estado];
  return (
    <View style={[estilos.insignia, { backgroundColor: e.fondo }]}>
      <IconoEstado estado={estado} size={14} color={e.texto} strokeWidth={2.2} />
      <Texto variante="etiqueta" color={e.texto}>
        {e.etiqueta}
      </Texto>
    </View>
  );
}

/** Estado vacío o de error con explicación y una acción opcional. */
export function Aviso({
  icono: Icono,
  titulo,
  texto,
  accion,
}: {
  icono: LucideIcon;
  titulo: string;
  texto?: string;
  accion?: ReactNode;
}) {
  return (
    <View style={estilos.vacio}>
      <View style={estilos.vacioIcono}>
        <Icono size={26} color={colores.tinta2} strokeWidth={1.9} />
      </View>
      <Texto variante="encabezado" style={{ textAlign: 'center' }}>
        {titulo}
      </Texto>
      {texto ? (
        <Texto variante="cuerpo" color={colores.tenue} style={{ textAlign: 'center' }}>
          {texto}
        </Texto>
      ) : null}
      {accion}
    </View>
  );
}

export function Cargando() {
  return (
    <View style={{ paddingVertical: espacios.xl, alignItems: 'center' }}>
      <ActivityIndicator color={colores.tinta} accessibilityLabel="Cargando" />
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: ES_APP ? 20 : espacios.md, paddingTop: espacios.md, paddingBottom: espacios.xl },
  columna: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: espacios.md },
  pie: {
    backgroundColor: colores.superficie,
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    padding: espacios.md,
    ...(ES_APP && { borderTopWidth: 0, paddingHorizontal: 20, paddingTop: espacios.sm }),
  },
  boton: {
    minHeight: ES_APP ? 54 : TOQUE_MINIMO,
    borderRadius: ES_APP ? 16 : radios.md,
    borderWidth: 1,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacios.sm,
  },
  botonCompacto: { minHeight: ES_APP ? 46 : 44, paddingHorizontal: espacios.md, ...(ES_APP && { borderRadius: 14 }) },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radios.lg,
    padding: espacios.md,
    ...sombras.tarjeta,
    // Sin sombra, una línea fina separa la tarjeta del fondo blanco.
    ...(ES_APP && { borderWidth: 1, borderColor: colores.linea }),
  },
  campo: {
    minHeight: 52,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    paddingHorizontal: espacios.md,
    ...tipografia.cuerpo,
    color: colores.tinta,
    ...(ES_APP && { borderRadius: 16, borderColor: colores.superficie2, backgroundColor: colores.superficie2 }),
  },
  insignia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: radios.completo,
    paddingVertical: 4,
    paddingLeft: 8,
    paddingRight: 10,
  },
  vacio: { alignItems: 'center', gap: espacios.sm, paddingVertical: espacios.xl, paddingHorizontal: espacios.md },
  vacioIcono: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacios.xs,
  },
});
