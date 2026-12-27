import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { type ComponentRef, createContext, type ReactNode, type RefObject, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
 
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Luces } from './luces';
import { BordeFoco, Correcto, Sacudible } from './movimiento-campo';
import { Tocable } from './tocable';
import { crearEstilos, porTema } from '@/tema/estilos';
import {
  bordeVidrio,
  colores,
  ES_APP,
  espacios,
  estadosCita,
  type EstadoCita,
  fondoActivo,
  radios,
  sobreRelleno,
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

/** Alto que tapa la barra de abajo de la app, para que lo último de cada pantalla no quede debajo. */
export const EspacioBarra = createContext(0);

/** Pantalla con su fondo, zona segura y desplazamiento. */
export function Pantalla({
  children,
  desplazable = true,
  pie,
  refDesplazable,
  cabecera,
}: {
  children: ReactNode;
  desplazable?: boolean;
  pie?: ReactNode;
  /** Solo en la app: va de borde a borde y por debajo de la hora del teléfono; ella deja el hueco de arriba. */
  cabecera?: ReactNode;
  /** Para llevar la vista a una parte de la pantalla (por ejemplo, desde el pie). */
  refDesplazable?: RefObject<ComponentRef<typeof ScrollView> | null>;
}) {
  const barra = useContext(EspacioBarra);
  const { top } = useSafeAreaInsets();
  const [bajada, setBajada] = useState(false);
  return (
    <SafeAreaView style={estilos.pantalla} edges={cabecera ? ['left', 'right'] : ES_APP && pie ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      {cabecera ? null : <Luces />}
      {desplazable ? (
        <ScrollView ref={refDesplazable} onScroll={cabecera ? (e) => setBajada(e.nativeEvent.contentOffset.y > 16) : undefined} scrollEventThrottle={32} contentContainerStyle={[estilos.contenido, barra > 0 && { paddingBottom: barra + espacios.md }, ES_APP && !!pie && { paddingBottom: espacios.xxl }, !!cabecera && { paddingTop: 0 }]} keyboardShouldPersistTaps="handled">
          {cabecera ? <View style={estilos.cabecera}>{cabecera}</View> : null}
          <View style={estilos.columna}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[estilos.contenido, { flex: 1 }, barra > 0 && { paddingBottom: barra }]}>
          <View style={[estilos.columna, { flex: 1 }]}>{children}</View>
        </View>
      )}
      {/* La hora del teléfono va en blanco: que siempre tenga azul detrás. */}
      {cabecera && bajada ? <View pointerEvents="none" style={[estilos.franja, { height: top }]} /> : null}
      {pie ? <View style={estilos.pie}>{pie}</View> : null}
    </SafeAreaView>
  );
}

type VarianteBoton = 'primario' | 'utilidad' | 'secundario' | 'acento' | 'peligro';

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
        {Icono ? <Icono size={ES_APP ? 23 : 18} color={v.texto} strokeWidth={2} /> : null}
        <Texto variante="encabezado" color={v.texto} style={compacto ? estilos.textoCompacto : estilos.textoBoton}>
          {titulo}
        </Texto>
      </View>
    );
  }
  const dentro = cargando ? (
    <ActivityIndicator color={v.texto} />
  ) : (
    <>
      {Icono ? <Icono size={ES_APP ? 23 : 18} color={v.texto} strokeWidth={2} /> : null}
      <Texto variante="encabezado" color={v.texto} style={compacto ? estilos.textoCompacto : estilos.textoBoton}>
        {titulo}
      </Texto>
    </>
  );
  if (ES_APP) {
    return (
      <Tocable
        accessibilityRole="button"
        accessibilityLabel={etiquetaAccesible ?? titulo}
        accessibilityState={{ disabled: inactivo, busy: cargando }}
        disabled={inactivo}
        vibra={variante === 'primario' ? 'toque' : undefined}
        onPress={onPress}
        style={[estilos.boton, compacto && estilos.botonCompacto, { backgroundColor: v.fondo, borderColor: v.borde, opacity: inactivo ? 0.55 : 1 }, style]}>
        {dentro}
      </Tocable>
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
        variante === 'primario' && !inactivo && { boxShadow: sombrasWeb.brillo },
        { opacity: inactivo ? 0.55 : 1 },
        style,
      ]}>
      {dentro}
    </Pressable>
  );
}

const variantesBoton = porTema<Record<VarianteBoton, { fondo: string; fondoPulsado: string; texto: string; borde: string }>>(() => ({
  primario: { fondo: colores.relleno, fondoPulsado: colores.rellenoHover, texto: sobreRelleno, borde: colores.relleno },
  // Acciones de apoyo («Cómo llegar», «Continuar»): el azul queda para pedir y confirmar.
  utilidad: { fondo: ES_APP ? colores.tinta : fondoActivo, fondoPulsado: colores.tintaHover, texto: colores.sobreTinta, borde: ES_APP ? colores.tinta : fondoActivo },
  secundario: ES_APP
    ? { fondo: colores.superficie, fondoPulsado: colores.superficie2, texto: colores.tinta, borde: bordeVidrio }
    : { fondo: colores.superficie, fondoPulsado: colores.superficie2, texto: colores.tinta, borde: colores.linea },
  acento: { fondo: colores.agua, fondoPulsado: colores.aguaHover, texto: colores.sobreAgua, borde: colores.agua },
  peligro: ES_APP
    ? { fondo: colores.superficie, fondoPulsado: colores.superficie2, texto: colores.error, borde: bordeVidrio }
    : { fondo: colores.superficie, fondoPulsado: colores.superficie2, texto: colores.error, borde: colores.linea },
}));

/** `plana`: en la app va directa sobre el fondo, sin línea ni relleno (formularios). En la web no cambia. */
export function Tarjeta({ children, style, plana = false }: { children: ReactNode; style?: ViewStyle; plana?: boolean }) {
  return <View style={[estilos.tarjeta, style, ES_APP && plana && { borderWidth: 0, padding: 0, borderRadius: 0, backgroundColor: 'transparent' }]}>{children}</View>;
}

/**
 * Campo con etiqueta visible encima, ayuda y error junto al campo. Si es una contraseña, lleva el botón del
 * ojo para verla. `nombre` es su `id` y su `name` en la web, para que el navegador lo reconozca.
 */
export function Campo({
  etiqueta,
  ayuda,
  error,
  nombre,
  secureTextEntry = false,
  refEntrada,
  correcto = false,
  intento,
  ...resto
}: TextInputProps & {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  nombre?: string;
  /** Para pasar a este campo desde el anterior. */
  refEntrada?: RefObject<ComponentRef<typeof TextInput> | null>;
  /** Solo en la app: marca verde cuando lo escrito vale. */
  correcto?: boolean;
  /** Solo en la app: al subir, el campo con error se sacude. */
  intento?: number;
}) {
  const [enfocado, setEnfocado] = useState(false);
  const [visible, setVisible] = useState(false);
  const propia = useRef<ComponentRef<typeof TextInput>>(null);
  const entrada = refEntrada ?? propia;
  const Ojo = visible ? EyeOff : Eye;
  // react-native-web no pasa `name` al `<input>`: se le pone a mano, y en cada dibujado porque React lo quita.
  useEffect(() => {
    if (!ES_APP && nombre) (entrada.current as unknown as HTMLInputElement | null)?.setAttribute('name', nombre);
  });
  return (
    <View style={{ gap: 6 }}>
      <Texto variante="cuerpoSm" style={{ fontFamily: tipografia.encabezado.fontFamily }}>
        {etiqueta}
      </Texto>
      <Sacudible mal={!!error} intento={intento}>
        <TextInput
          ref={entrada}
          id={nombre}
          accessibilityLabel={etiqueta}
          aria-invalid={!ES_APP && error ? true : undefined}
          placeholderTextColor={colores.tenue}
          {...resto}
          onFocus={(e) => {
            if (ES_APP) setEnfocado(true);
            resto.onFocus?.(e);
          }}
          onBlur={(e) => {
            if (ES_APP) setEnfocado(false);
            resto.onBlur?.(e);
          }}
          secureTextEntry={secureTextEntry && !visible}
          style={[estilos.campo, secureTextEntry ? { paddingRight: ES_APP ? (correcto ? 100 : 72) : 52 } : ES_APP && correcto && { paddingRight: 52 }, error ? { borderColor: colores.error } : null, resto.style]}
        />
        <BordeFoco activo={enfocado && !error} radio={18} />
        <Correcto visible={correcto && !error} derecha={secureTextEntry ? 68 : 18} />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            style={estilos.ojo}>
            <Ojo size={ES_APP ? 28 : 20} color={colores.tinta2} strokeWidth={2} />
          </Pressable>
        ) : null}
      </Sacudible>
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

export { Cargando } from './cargando';

const estilos = crearEstilos(() => ({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: ES_APP ? 20 : espacios.md, paddingTop: espacios.md, paddingBottom: espacios.xl },
  franja: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#1457FF' },
  cabecera: { marginHorizontal: -20, marginBottom: 10 },
  columna: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: espacios.md },
  pie: {
    backgroundColor: colores.superficie,
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    padding: espacios.md,
    ...(ES_APP && { backgroundColor: 'transparent', borderTopWidth: 0, paddingHorizontal: 20, paddingTop: espacios.sm }),
  },
  boton: {
    minHeight: ES_APP ? 60 : TOQUE_MINIMO,
    borderRadius: ES_APP ? 30 : radios.md,
    borderWidth: 1,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacios.sm,
  },
  botonCompacto: { minHeight: ES_APP ? 52 : 44, paddingHorizontal: espacios.md, ...(ES_APP && { borderRadius: 26, paddingVertical: 6 }) },
  textoBoton: { ...(ES_APP && { fontSize: 20, textAlign: 'center', flexShrink: 1 }) },
  textoCompacto: { fontSize: ES_APP ? 18 : 16, ...(ES_APP && { lineHeight: 23, textAlign: 'center', flexShrink: 1 }) },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radios.lg,
    padding: espacios.md,
    ...sombras.tarjeta,
    ...(ES_APP && { borderWidth: 1, borderColor: bordeVidrio, borderRadius: 24, padding: 18 }),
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
    ...(ES_APP && { minHeight: 58, borderRadius: 18, borderColor: bordeVidrio }),
  },
  ojo: { position: 'absolute', right: 0, top: 0, bottom: 0, width: ES_APP ? 68 : 48, alignItems: 'center', justifyContent: 'center' },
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
}));
