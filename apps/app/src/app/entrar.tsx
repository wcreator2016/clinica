import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Plus } from 'lucide-react-native';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { FormularioAcceso } from '@/componentes/acceso';
import { IlustracionAcceso } from '@/componentes/web/ilustracion-acceso';
import { Cargando, Pantalla, Texto } from '@/componentes/base';
import { destinoSeguro } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios } from '@/tema/tokens';

const ES_WEB = Platform.OS === 'web';

/** Acceso: iniciar sesión o crear cuenta y volver a donde iba la persona. */
export default function Entrar() {
  const { volver, modo } = useLocalSearchParams<{ volver?: string; modo?: string }>();
  const { cargando, token } = useSesion();
  const { width } = useWindowDimensions();
  const destino = destinoSeguro(volver);

  if (cargando) {
    return ES_WEB ? (
      <View style={{ flex: 1, backgroundColor: colores.fondo, justifyContent: 'center' }}>
        <Cargando />
      </View>
    ) : (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  if (token) return <Redirect href={destino as never} />;

  const formulario = (
    <FormularioAcceso modoInicial={modo === 'crear' ? 'crear' : 'iniciar'} onListo={() => router.replace(destino as never)} />
  );

  if (!ES_WEB) {
    return (
      <Pantalla>
        <View style={estilos.marcaMovil}>
          <View style={estilos.logo}>
            <Plus size={22} color={colores.agua} strokeWidth={3} />
          </View>
          <Texto variante="titulo">Clinic</Texto>
        </View>
        {formulario}
      </Pantalla>
    );
  }

  const ancho = width >= 900;
  return (
    <View style={[estilos.web, { flexDirection: ancho ? 'row' : 'column' }]}>
      {ancho ? (
        <View style={estilos.panel}>
          <Pressable onPress={() => router.replace('/')} accessibilityRole="link" style={estilos.marca}>
            <View style={[estilos.logo, { backgroundColor: colores.agua }]}>
              <Plus size={22} color={colores.tinta} strokeWidth={3} />
            </View>
            <Texto variante="titulo" color={colores.sobreTinta}>
              Clinic
            </Texto>
          </Pressable>
          <IlustracionAcceso />
          <View style={{ gap: espacios.md, maxWidth: 420 }}>
            <Texto variante="display" color={colores.sobreTinta} style={{ fontSize: 40, lineHeight: 46 }}>
              Tu médico, tu hora y cómo llegar.
            </Texto>
            <Texto variante="cuerpo" color={colores.sobreTintaSuave}>
              Busca por especialidad o ciudad, reserva la hora que te conviene y recibe la ruta hasta el consultorio.
            </Texto>
          </View>
          <Texto variante="cuerpoSm" color={colores.sobreTintaTenue}>
            Venezuela
          </Texto>
        </View>
      ) : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={estilos.lado}>
        <View style={{ width: '100%', maxWidth: 440, gap: espacios.lg }}>
          {!ancho ? (
            <View style={estilos.marcaMovil}>
              <View style={estilos.logo}>
                <Plus size={22} color={colores.agua} strokeWidth={3} />
              </View>
              <Texto variante="titulo">Clinic</Texto>
            </View>
          ) : null}
          <Pressable
            onPress={() => router.replace('/')}
            accessibilityRole="link"
            style={({ hovered }) => [estilos.volver, hovered && { opacity: 0.7 }]}>
            <ArrowLeft size={18} color={colores.tinta2} strokeWidth={2} />
            <Texto variante="cuerpoSm" color={colores.tinta2}>
              Volver al inicio
            </Texto>
          </Pressable>
          {formulario}
        </View>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  web: { flex: 1, minHeight: '100%' as never, backgroundColor: colores.fondo },
  panel: {
    width: '42%',
    maxWidth: 560,
    backgroundColor: colores.tinta,
    padding: espacios.xxl,
    justifyContent: 'space-between',
    margin: espacios.md,
    borderRadius: radios.xl,
    overflow: 'hidden',
    gap: espacios.lg,
  },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'flex-start' },
  marcaMovil: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: espacios.sm },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lado: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: espacios.lg },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44 },
});
