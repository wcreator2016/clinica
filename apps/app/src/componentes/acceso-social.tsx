import { ActivityIndicator, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { crearEstilos } from '@/tema/estilos';
import { colores, ES_APP, fuentes, radios, TOQUE_MINIMO } from '@/tema/tokens';
import { Texto } from './base';

/** Logotipo de Google en sus colores (las pautas de marca de Google piden usarlo tal cual). */
function LogoGoogle() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <Path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <Path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <Path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </Svg>
  );
}

function LogoFacebook() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        fill="#1877F2"
        d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"
      />
      <Path
        fill="#FFFFFF"
        d="M16.671 15.563l.532-3.49h-3.328v-2.25c0-.949.465-1.874 1.956-1.874h1.513V4.996s-1.374-.235-2.686-.235c-2.741 0-4.533 1.662-4.533 4.669v2.643H7.078v3.49h3.047V24a12.1 12.1 0 0 0 3.75 0v-8.437z"
      />
    </Svg>
  );
}

/** Botón «Continuar con Google / Facebook». */
export function BotonProveedor({
  proveedor,
  onPress,
  cargando,
  desactivado,
  corto = false,
}: {
  proveedor: 'google' | 'facebook';
  onPress: () => void;
  cargando?: boolean;
  desactivado?: boolean;
  /** Solo el nombre, para ponerlos lado a lado. */
  corto?: boolean;
}) {
  const nombre = proveedor === 'google' ? 'Google' : 'Facebook';
  return (
    <Pressable
      onPress={onPress}
      disabled={cargando || desactivado}
      accessibilityRole="button"
      accessibilityLabel={`Continuar con ${nombre}`}
      accessibilityState={{ busy: cargando, disabled: cargando || desactivado }}
      style={({ pressed, hovered }) => [
        estilos.boton,
        corto && { flex: 1 },
        (hovered || pressed) && { backgroundColor: colores.superficie2 },
        desactivado && !cargando && { opacity: 0.6 },
      ]}>
      {cargando ? <ActivityIndicator color={colores.tinta} /> : proveedor === 'google' ? <LogoGoogle /> : <LogoFacebook />}
      <Texto variante="encabezado" style={{ fontFamily: fuentes.semi, fontSize: ES_APP ? 18 : 16 }}>
        {corto ? nombre : `Continuar con ${nombre}`}
      </Texto>
    </Pressable>
  );
}

/** Separador entre el correo y los proveedores. */
export function SeparadorCorreo({ texto = 'o con tu correo' }: { texto?: string }) {
  return (
    <View style={estilos.separador} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={estilos.linea} />
      <Texto variante="cuerpoSm" color={colores.tenue}>
        {texto}
      </Texto>
      <View style={estilos.linea} />
    </View>
  );
}

const estilos = crearEstilos(() => ({
  boton: {
    minHeight: TOQUE_MINIMO,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    ...(ES_APP && { minHeight: 56, borderRadius: 28 }),
  },
  separador: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linea: { flex: 1, height: 1, backgroundColor: colores.linea },
}));
