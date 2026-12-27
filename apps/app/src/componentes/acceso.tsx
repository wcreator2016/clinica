import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ErrorApi } from '@/api/cliente';
import { useSesion } from '@/sesion/sesion';
import { useFacebook } from '@/sesion/social/facebook';
import { useGoogle } from '@/sesion/social/google';
import { AvisoLegalCuenta } from './aviso-legal';
import { enviarFormulario, Formulario } from './formulario';
import { BotonProveedor, SeparadorCorreo } from './acceso-social';
import { bordeVidrio, colores, ES_APP, espacios, radios } from '@/tema/tokens';
import { Boton, Campo, Tarjeta, Texto } from './base';

/** Formulario para iniciar sesión o crear la cuenta de paciente. */
export function FormularioAcceso({
  modoInicial = 'iniciar',
  onListo,
}: {
  modoInicial?: 'iniciar' | 'crear';
  onListo: () => void;
}) {
  const { iniciar, registrar, accesoExterno } = useSesion();
  const google = useGoogle();
  const facebook = useFacebook();
  const [conProveedor, setConProveedor] = useState<'google' | 'facebook' | null>(null);
  const [modo, setModo] = useState<'iniciar' | 'crear'>(modoInicial);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [cedula, setCedula] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      if (modo === 'iniciar') {
        await iniciar(correo.trim(), clave);
      } else {
        await registrar({
          nombre: nombre.trim(),
          correo: correo.trim(),
          clave,
          telefono: telefono.trim() || undefined,
          cedula: cedula.trim() || undefined,
        });
      }
      onListo();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos completar la operación.');
    } finally {
      setEnviando(false);
    }
  };

  const entrarCon = async (proveedor: 'google' | 'facebook') => {
    const acceso = proveedor === 'google' ? google : facebook;
    const nombreProveedor = proveedor === 'google' ? 'Google' : 'Facebook';
    setError(null);
    if (!acceso.disponible) {
      setError(`El acceso con ${nombreProveedor} todavía no está disponible. Usa tu correo por ahora.`);
      return;
    }
    setConProveedor(proveedor);
    try {
      const token = await acceso.iniciar();
      if (!token) return; // La persona cerró la ventana: no es un error.
      await accesoExterno(proveedor, token);
      onListo();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : `No pudimos entrar con ${nombreProveedor}. Inténtalo de nuevo.`);
    } finally {
      setConProveedor(null);
    }
  };
  const ocupado = enviando || conProveedor !== null;
  // Enter en cualquier campo envía, igual que el botón (en la web y con «Ir» en el teclado del teléfono).
  const alEnviar = () => {
    if (!ocupado) void enviar();
  };
  // En la web lo envía el propio `<form>`.
  const envio = { onSubmitEditing: ES_APP ? alEnviar : undefined, returnKeyType: 'go' as const, submitBehavior: 'blurAndSubmit' as const };
  // Solo se ofrecen los proveedores configurados. En desarrollo salen siempre, para poder ver el diseño.
  const proveedores = (['google', 'facebook'] as const).filter((p) => __DEV__ || (p === 'google' ? google : facebook).disponible);

  return (
    <View style={{ gap: espacios.lg }}>
      <Texto variante="display" accessibilityRole="header">
        {modo === 'iniciar' ? 'Inicia sesión' : 'Crea tu cuenta'}
      </Texto>
      <View style={estilos.segmento} accessibilityRole="tablist">
        {(['iniciar', 'crear'] as const).map((m) => (
          <Pressable
            key={m}
            accessibilityRole="tab"
            accessibilityState={{ selected: modo === m }}
            onPress={() => {
              setModo(m);
              setError(null);
            }}
            style={[estilos.opcion, modo === m && estilos.opcionActiva]}>
            <Texto variante="encabezado" style={{ fontSize: ES_APP ? 20 : 15 }} color={modo !== m ? colores.tenue : ES_APP ? colores.sobreTinta : colores.tinta}>
              {m === 'iniciar' ? 'Iniciar sesión' : 'Crear cuenta'}
            </Texto>
          </Pressable>
        ))}
      </View>

      <Tarjeta plana style={{ gap: espacios.md }}>
        {proveedores.map((p) => (
          <BotonProveedor
            key={p}
            proveedor={p}
            cargando={conProveedor === p}
            desactivado={ocupado}
            onPress={() => void entrarCon(p)}
          />
        ))}
        {proveedores.length > 0 ? <SeparadorCorreo /> : null}
        <Formulario id="form-acceso" onEnviar={alEnviar} style={{ gap: espacios.md }}>
        {modo === 'crear' ? (
          <Campo nombre="nombre" etiqueta="Nombre completo" value={nombre} onChangeText={setNombre} autoComplete="name" textContentType="name" {...envio} />
        ) : null}
        <Campo
          nombre="correo"
          etiqueta="Correo"
          value={correo}
          onChangeText={setCorreo}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete={modo === 'iniciar' ? 'username' : 'email'}
          textContentType="emailAddress"
          {...envio}
        />
        {modo === 'crear' ? (
          <>
            <Campo
              nombre="telefono"
              etiqueta="Teléfono (opcional)"
              value={telefono}
              onChangeText={setTelefono}
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholder="0414 123 4567"
              {...envio}
            />
            <Campo
              nombre="cedula"
              autoComplete="off"
              etiqueta="Cédula (opcional)"
              value={cedula}
              onChangeText={setCedula}
              autoCapitalize="characters"
              placeholder="V-12345678"
              {...envio}
            />
          </>
        ) : null}
        <Campo
          nombre="clave"
          etiqueta="Contraseña"
          value={clave}
          onChangeText={setClave}
          secureTextEntry
          autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
          ayuda={modo === 'crear' ? 'Al menos 8 caracteres.' : undefined}
          {...envio}
        />
        {modo === 'iniciar' ? (
          <Link href="/clave" asChild>
            <Pressable accessibilityRole="link" style={({ hovered }) => [estilos.olvido, hovered && { opacity: 0.7 }]}>
              <Texto variante="cuerpoSm" color={colores.tinta2} style={{ textDecorationLine: 'underline' }}>
                ¿Olvidaste tu contraseña?
              </Texto>
            </Pressable>
          </Link>
        ) : null}
        {error ? (
          <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
            {error}
          </Texto>
        ) : null}
        {modo === 'crear' || proveedores.length > 0 ? <AvisoLegalCuenta /> : null}
        <Boton
          titulo={modo === 'iniciar' ? 'Entrar' : 'Crear cuenta'}
          onPress={() => enviarFormulario('form-acceso', alEnviar)}
          cargando={enviando}
          desactivado={conProveedor !== null}
        />
        </Formulario>
      </Tarjeta>
    </View>
  );
}

const estilos = StyleSheet.create({
  olvido: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: -8 },
  segmento: {
    flexDirection: 'row',
    backgroundColor: colores.superficie2,
    borderWidth: 1,
    borderColor: colores.linea,
    borderRadius: radios.md,
    padding: 4,
    gap: 4,
    ...(ES_APP && { borderColor: bordeVidrio, borderRadius: 28, padding: 6 }),
  },
  opcion: { flex: 1, minHeight: ES_APP ? 60 : 44, borderRadius: radios.sm, alignItems: 'center', justifyContent: 'center' },
  opcionActiva: { backgroundColor: colores.superficie, ...(ES_APP && { borderRadius: 22, backgroundColor: colores.relleno }) },
});
