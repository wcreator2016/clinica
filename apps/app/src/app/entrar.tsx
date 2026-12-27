import { Redirect, router, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { ArrowRight, Moon, Sun } from 'lucide-react-native';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, type TextInput, View } from 'react-native';
import type { MedicoListado } from '@/api/cliente';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BotonProveedor, SeparadorCorreo } from '@/componentes/acceso-social';
import { PuntoVivo } from '@/componentes/animado';
import { Boton, Campo, Cargando, Pantalla, Texto } from '@/componentes/base';
import { BotonRedondo, Volver } from '@/componentes/cristal';
import { Sacudible } from '@/componentes/movimiento-campo';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { PlanoVivo } from '@/componentes/plano-vivo';
import { Segmento } from '@/componentes/segmento';
import { conHoraHoy } from '@/datos/directorio';
import { contarLugares, type PuntosMapa } from '@/datos/lugares';
import { useDatos } from '@/datos/usar-datos';
import { correoValido } from '@/datos/validar';
import { guardarPreferencia, leerPreferencia } from '@/datos/preferencias';
import { destinoSeguro } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { type ModoAcceso, useAcceso } from '@/sesion/usar-acceso';
import { elegirAspecto } from '@/tema/cambiar-aspecto';
import { Tocable } from '@/componentes/tocable';
import { crearEstilos } from '@/tema/estilos';
import { vibrar } from '@/tema/movimiento';
import { bordeVidrio, colores, ES_NOCHE, fuentes, TOQUE_MINIMO, verde } from '@/tema/tokens';

const ALTO_PLANO = 220;

/** Lo escrito, para no perderlo al cambiar entre claro y oscuro. La contraseña no se guarda. */
let borrador: { modo: ModoAcceso; nombre: string; correo: string } | null = null;
const guardarBorrador = (b: NonNullable<typeof borrador>) => {
  borrador = b;
};

/** Primera pantalla de la app: crear la cuenta o entrar, con correo, Google o Facebook, o explorar sin cuenta. */
export default function Entrar() {
  const { volver, modo } = useLocalSearchParams<{ volver?: string; modo?: string }>();
  const { cargando, token, usuario } = useSesion();
  if (cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  if (token) {
    // La bienvenida, solo la primera vez y si no venía de reservar una hora.
    const bienvenida = usuario?.rol === 'paciente' && !volver && !leerPreferencia('bienvenida');
    return <Redirect href={(bienvenida ? '/bienvenida' : destinoSeguro(volver, usuario?.rol)) as never} />;
  }
  return <Acceso crear={modo !== 'iniciar'} />;
}

function Acceso({ crear: crearPrimero }: { crear: boolean }) {
  // Al entrar, el `Redirect` de arriba lleva a donde toque.
  const a = useAcceso(borrador?.modo ?? (crearPrimero ? 'crear' : 'iniciar'), () => undefined, borrador ?? undefined);
  const { modo, nombre, correo: correoEscrito, intento } = a;
  useEffect(() => {
    borrador = null;
  }, []);
  useEffect(() => {
    if (intento > 0) vibrar('error');
  }, [intento]);
  const hayAtras = useCanGoBack();
  const [masDatos, setMasDatos] = useState(false);
  const crear = a.modo === 'crear';
  const envio = { onSubmitEditing: a.enviar, returnKeyType: 'go' as const, submitBehavior: 'blurAndSubmit' as const };
  const correo = useRef<ComponentRef<typeof TextInput>>(null);
  const clave = useRef<ComponentRef<typeof TextInput>>(null);
  const paso = { returnKeyType: 'next' as const, submitBehavior: 'submit' as const };
  const explorar = () => {
    guardarPreferencia('entrada', '1');
    if (router.canGoBack()) router.back();
    else router.replace('/inicio');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <PlanoVivo style={estilos.plano} />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']}>
        {/* Fija: al desplazar el formulario no se corta bajo la barra de estado. */}
        <View style={estilos.cabecera}>
          {hayAtras ? <Volver /> : null}
          {/* Con «Volver» no cabe todo en 360 px: la marca se queda en su símbolo. */}
          <View style={[estilos.marca, hayAtras && estilos.soloSimbolo]} accessible accessibilityLabel="Sanu">
            <MarcaSanu tamano={28} />
            {hayAtras ? null : (
              <Texto variante="subtitulo" maxFontSizeMultiplier={1.3}>
                sanu
              </Texto>
            )}
          </View>
          <View style={{ flex: 1 }} />
          <Tocable
            onPress={() => router.push('/sanu-pro')}
            accessibilityRole="button"
            accessibilityLabel="Sanu Pro, para profesionales y negocios"
            style={[estilos.pildora]}>
            <Texto variante="cuerpoSm" maxFontSizeMultiplier={1.3} style={{ fontFamily: fuentes.semi }}>
              Sanu Pro
            </Texto>
          </Tocable>
          <BotonRedondo
            icono={ES_NOCHE ? Sun : Moon}
            etiqueta={ES_NOCHE ? 'Usar colores claros' : 'Usar colores oscuros'}
            onPress={() => {
              guardarBorrador({ modo, nombre, correo: correoEscrito });
              elegirAspecto(ES_NOCHE ? 'cristal' : 'noche');
            }}
          />
        </View>

        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <EnVivo bajo={crear} />

          <View style={estilos.hoja}>
            <Segmento
              opciones={[
                { id: 'crear', texto: 'Crear cuenta' },
                { id: 'iniciar', texto: 'Iniciar sesión' },
              ]}
              activa={a.modo}
              onCambio={a.cambiarModo}
            />

            {crear ? (
              <Campo etiqueta="Nombre completo" error={a.faltaEn('nombre')} intento={intento} correcto={nombre.trim().length >= 2} placeholder="Ej. Ana Pérez" value={a.nombre} onChangeText={a.setNombre} autoComplete="name" {...paso} onSubmitEditing={() => correo.current?.focus()} />
            ) : null}
            <Campo
              etiqueta="Correo electrónico"
              error={a.faltaEn('correo')}
              intento={intento}
              correcto={correoValido(correoEscrito)}
              placeholder="nombre@correo.com"
              value={a.correo}
              onChangeText={a.setCorreo}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete={crear ? 'email' : 'username'}
              refEntrada={correo}
              {...paso}
              onSubmitEditing={() => clave.current?.focus()}
            />
            <Campo
              etiqueta="Contraseña"
              error={a.faltaEn('clave')}
              intento={intento}
              correcto={crear && a.clave.length >= 8}
              placeholder={crear ? 'Mínimo 8 caracteres' : 'Tu contraseña'}
              value={a.clave}
              onChangeText={a.setClave}
              secureTextEntry
              refEntrada={clave}
              autoComplete={crear ? 'new-password' : 'current-password'}
              {...envio}
            />
            {crear && masDatos ? (
              <>
                <Campo etiqueta="Teléfono (opcional)" placeholder="0414 123 4567" value={a.telefono} onChangeText={a.setTelefono} keyboardType="phone-pad" autoComplete="tel" {...envio} />
                <Campo etiqueta="Cédula (opcional)" placeholder="V-12345678" value={a.cedula} onChangeText={a.setCedula} autoCapitalize="characters" autoComplete="off" {...envio} />
              </>
            ) : null}
            {crear && !masDatos ? <Enlace texto="Añadir teléfono y cédula" onPress={() => setMasDatos(true)} /> : null}
            {crear ? null : <Enlace texto="Olvidé mi contraseña" onPress={() => router.push('/clave')} />}
            {a.error ? (
              <Sacudible mal intento={intento}>
                <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
                  {a.error}
                </Texto>
              </Sacudible>
            ) : null}
            <Boton
              titulo={crear ? 'Crear cuenta' : 'Entrar'}
              icono={ArrowRight}
              cargando={a.enviando}
              desactivado={a.conProveedor !== null}
              onPress={a.enviar}
              style={{ flexDirection: 'row-reverse' }}
            />

            {a.proveedores.length > 0 ? (
              <>
                <SeparadorCorreo texto="o continúa con" />
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {a.proveedores.map((p) => (
                    <BotonProveedor key={p} corto proveedor={p} cargando={a.conProveedor === p} desactivado={a.ocupado} onPress={() => void a.entrarCon(p)} />
                  ))}
                </View>
              </>
            ) : null}

            <Tocable onPress={explorar} accessibilityRole="button" style={[estilos.explorar]}>
              <Texto variante="encabezado">Explorar sin cuenta</Texto>
            </Tocable>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28 }}>
              <Enlace texto="Términos" onPress={() => router.push('/terminos')} />
              <Enlace texto="Privacidad" onPress={() => router.push('/privacidad')} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/** Dos cifras reales sobre el plano. Si no llegan, no se muestran. */
function EnVivo({ bajo }: { bajo: boolean }) {
  const mapa = useDatos<PuntosMapa>('/mapa');
  const medicos = useDatos<MedicoListado[]>('/medicos');
  const lugares = mapa.datos ? contarLugares(mapa.datos, null).todos : 0;
  const hoy = conHoraHoy(medicos.datos);
  return (
    <View style={[estilos.vivo, bajo && { height: 46, paddingBottom: 10 }]}>
      {hoy > 0 ? (
        <View style={estilos.dato} accessible accessibilityLabel={`${hoy} profesionales con hora hoy`}>
          <PuntoVivo color={verde.punto} />
          <Texto variante="etiqueta">{hoy} hoy</Texto>
        </View>
      ) : null}
      {lugares > 0 ? (
        <View style={estilos.dato}>
          <Texto variante="etiqueta">{lugares} lugares</Texto>
        </View>
      ) : null}
    </View>
  );
}

function Enlace({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ alignSelf: 'flex-start', minHeight: TOQUE_MINIMO, justifyContent: 'center', marginVertical: -6 }}>
      <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }}>
        {texto}
      </Texto>
    </Pressable>
  );
}

const estilos = crearEstilos(() => ({
  plano: { position: 'absolute', top: 0, left: 0, right: 0, height: ALTO_PLANO },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  vivo: { height: 76, flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 20, paddingBottom: 14 },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 34, paddingHorizontal: 13, borderRadius: 17, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  marca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  soloSimbolo: { width: 48, justifyContent: 'center', paddingLeft: 0, paddingRight: 0 },
  pildora: { height: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  hoja: {
    flexGrow: 1,
    gap: 14,
    padding: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colores.fondo,
  },
  explorar: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
}));
