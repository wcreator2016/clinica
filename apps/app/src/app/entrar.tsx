import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, Moon, Sun } from 'lucide-react-native';
import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, type TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BotonProveedor, SeparadorCorreo } from '@/componentes/acceso-social';
import { AvisoLegalCuenta } from '@/componentes/aviso-legal';
import { Boton, Campo, Cargando, Pantalla, Texto } from '@/componentes/base';
import { BotonRedondo, Volver } from '@/componentes/cristal';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { PlanoVivo } from '@/componentes/plano-vivo';
import { guardarPreferencia, leerPreferencia } from '@/datos/preferencias';
import { destinoSeguro } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { useAcceso } from '@/sesion/usar-acceso';
import { elegirAspecto } from '@/tema/aspecto';
import { bordeVidrio, colores, ES_NOCHE, fondoActivo, fuentes, TOQUE_MINIMO } from '@/tema/tokens';

const ALTO_PLANO = 220;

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
  return <Acceso crear={modo !== 'iniciar'} conDestino={!!volver} />;
}

function Acceso({ crear: crearPrimero, conDestino }: { crear: boolean; conDestino: boolean }) {
  // Al entrar, el `Redirect` de arriba lleva a donde toque.
  const a = useAcceso(crearPrimero ? 'crear' : 'iniciar', () => undefined);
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
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={estilos.cabecera}>
            {router.canGoBack() ? <Volver /> : null}
            <View style={estilos.marca}>
              <MarcaSanu tamano={28} />
              <Texto variante="subtitulo">sanu</Texto>
            </View>
            <View style={{ flex: 1 }} />
            <Pressable
              onPress={() => router.push('/sanu-pro')}
              accessibilityRole="button"
              accessibilityLabel="Sanu Pro, para profesionales y negocios"
              style={({ pressed }) => [estilos.pildora, pressed && { opacity: 0.7 }]}>
              <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
                Sanu Pro
              </Texto>
            </Pressable>
            {/* Cambiar de color reabre la app: a mitad de una reserva se perdería la hora elegida. */}
            {conDestino ? null : (
              <BotonRedondo
                icono={ES_NOCHE ? Sun : Moon}
                etiqueta={ES_NOCHE ? 'Usar colores claros' : 'Usar colores oscuros'}
                onPress={() => void elegirAspecto(ES_NOCHE ? 'cristal' : 'noche')}
              />
            )}
          </View>

          <View style={estilos.hoja}>
            <View style={estilos.segmento} accessibilityRole="tablist">
              {(['crear', 'iniciar'] as const).map((m) => {
                const puesto = a.modo === m;
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: puesto }}
                    onPress={() => a.cambiarModo(m)}
                    style={[estilos.opcion, puesto && { backgroundColor: fondoActivo }]}>
                    <Texto style={{ fontFamily: fuentes.semi }} color={puesto ? colores.sobreTinta : colores.tinta2}>
                      {m === 'iniciar' ? 'Iniciar sesión' : 'Crear cuenta'}
                    </Texto>
                  </Pressable>
                );
              })}
            </View>

            {crear ? (
              <Campo etiqueta="Nombre completo" error={a.faltaEn('nombre')} placeholder="Ej. Ana Pérez" value={a.nombre} onChangeText={a.setNombre} autoComplete="name" {...paso} onSubmitEditing={() => correo.current?.focus()} />
            ) : null}
            <Campo
              etiqueta="Correo electrónico"
              error={a.faltaEn('correo')}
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
              <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
                {a.error}
              </Texto>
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

            <Pressable onPress={explorar} accessibilityRole="button" style={({ pressed }) => [estilos.explorar, pressed && { opacity: 0.6 }]}>
              <Texto variante="encabezado">Explorar sin cuenta</Texto>
            </Pressable>
            <AvisoLegalCuenta />
          </View>
        </ScrollView>
      </SafeAreaView>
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

const estilos = StyleSheet.create({
  plano: { position: 'absolute', top: 0, left: 0, right: 0, height: ALTO_PLANO },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 72 },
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
  pildora: { height: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  hoja: {
    flexGrow: 1,
    gap: 14,
    padding: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colores.fondo,
  },
  segmento: { flexDirection: 'row', padding: 5, gap: 4, borderRadius: 30, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  opcion: { flex: 1, minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  explorar: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
});
