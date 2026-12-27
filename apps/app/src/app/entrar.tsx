import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Stethoscope, Store } from 'lucide-react-native';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FormularioAcceso } from '@/componentes/acceso';
import { IlustracionAcceso } from '@/componentes/web/ilustracion-acceso';
import { Cargando, Pantalla, Texto } from '@/componentes/base';
import { destinoSeguro } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, fondosWeb, fuentes, radios, tonoSombra } from '@/tema/tokens';
import { Volver } from '@/componentes/cristal';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { useVentana } from '@/componentes/web/use-ventana';

const ES_WEB = Platform.OS === 'web';

/** Acceso: iniciar sesión o crear cuenta y volver a donde iba la persona. */
export default function Entrar() {
  const { volver, modo } = useLocalSearchParams<{ volver?: string; modo?: string }>();
  const { cargando, token, usuario } = useSesion();
  const { width } = useVentana();
  // Se calcula con el rol de quien entra: el médico va a su Agenda si no venía de otro sitio.
  const destino = destinoSeguro(volver, usuario?.rol);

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
    // Al entrar, la sesión ya tiene token y usuario: el `Redirect` de arriba lleva al destino de su rol.
    <FormularioAcceso modoInicial={modo === 'crear' ? 'crear' : 'iniciar'} onListo={() => undefined} />
  );

  if (!ES_WEB) {
    return (
      <Pantalla>
        <Volver />
        <View style={[estilos.marcaMovil, { marginBottom: espacios.sm }]}>
          <MarcaSanu tamano={38} />
          <Texto variante="titulo">sanu</Texto>
        </View>
        {formulario}
        <EnlaceRegistro {...PROFESIONAL} />
        <EnlaceRegistro {...NEGOCIO} />
      </Pantalla>
    );
  }

  const ancho = width >= 900;
  return (
    <View style={[estilos.web, { flexDirection: ancho ? 'row' : 'column' }]}>
      {ancho ? (
        <View style={estilos.panel}>
          <Pressable onPress={() => router.replace('/')} accessibilityRole="link" style={estilos.marca}>
            <MarcaSanu tamano={38} variante="oscura" />
            <Texto variante="titulo" color={colores.sobreAgua}>
              sanu
            </Texto>
          </Pressable>
          <IlustracionAcceso />
          <View style={{ gap: espacios.md, maxWidth: 420 }}>
            <Texto variante="display" color={colores.sobreAgua} style={{ fontSize: 40, lineHeight: 46 }}>
              Tu médico, tu hora y cómo llegar.
            </Texto>
            <Texto variante="cuerpo" color="#E6ECFF">
              Busca por especialidad o ciudad, reserva la hora que te conviene y recibe la ruta hasta el consultorio.
            </Texto>
          </View>
          <Texto variante="cuerpoSm" color="#E6ECFF">
            Venezuela
          </Texto>
        </View>
      ) : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={estilos.lado}>
        <View style={{ width: '100%', maxWidth: 440, gap: espacios.lg }}>
          {!ancho ? (
            <View style={estilos.marcaMovil}>
              <MarcaSanu tamano={38} />
              <Texto variante="titulo">sanu</Texto>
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
          <EnlaceRegistro {...PROFESIONAL} />
        </View>
      </ScrollView>
    </View>
  );
}

const PROFESIONAL = { icono: Stethoscope, pregunta: '¿Eres profesional de salud?', accion: 'Crea tu cuenta de Sanu Pro', ruta: '/registro-profesional' } as const;
const NEGOCIO = { icono: Store, pregunta: '¿Tienes una clínica, farmacia u otro negocio?', accion: 'Regístralo aquí', ruta: '/registro-negocio' } as const;

function EnlaceRegistro({
  icono: Icono,
  pregunta,
  accion,
  ruta,
}: {
  icono: typeof Stethoscope;
  pregunta: string;
  accion: string;
  ruta: '/registro-profesional' | '/registro-negocio';
}) {
  return (
    <Pressable
      onPress={() => router.push(ruta)}
      accessibilityRole="link"
      style={({ hovered }) => [estilos.profesional, hovered && { borderColor: colores.lineaFuerte }]}>
      <Icono size={20} color={colores.tinta} strokeWidth={2} />
      <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
        {pregunta}{' '}
        <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
          {accion}
        </Texto>
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  web: { flex: 1, minHeight: '100%' as never, backgroundColor: colores.fondo },
  panel: {
    width: '42%',
    maxWidth: 560,
    backgroundColor: colores.agua,
    backgroundImage: fondosWeb.vivo,
    boxShadow: `0 30px 60px -30px rgba(${tonoSombra}, 0.55)`,
    padding: espacios.xxl,
    justifyContent: 'space-between',
    margin: espacios.md,
    borderRadius: radios.xl,
    overflow: 'hidden',
    gap: espacios.lg,
  },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'flex-start' },
  marcaMovil: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: espacios.sm },
  lado: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: espacios.lg },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44 },
  profesional: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: espacios.md,
    borderRadius: radios.lg,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    ...(!ES_WEB && { borderWidth: 0, backgroundColor: colores.superficie2, marginTop: espacios.sm }),
  },
});
