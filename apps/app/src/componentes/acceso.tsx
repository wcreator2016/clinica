import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useAcceso } from '@/sesion/usar-acceso';
import { crearEstilos } from '@/tema/estilos';
import { colores, espacios, radios } from '@/tema/tokens';
import { BotonProveedor, SeparadorCorreo } from './acceso-social';
import { AvisoLegalCuenta } from './aviso-legal';
import { Boton, Campo, Tarjeta, Texto } from './base';
import { enviarFormulario, Formulario } from './formulario';

/** Web: formulario para iniciar sesión o crear la cuenta de paciente. */
export function FormularioAcceso({
  modoInicial = 'iniciar',
  onListo,
}: {
  modoInicial?: 'iniciar' | 'crear';
  onListo: () => void;
}) {
  const { modo, cambiarModo, nombre, setNombre, correo, setCorreo, telefono, setTelefono, cedula, setCedula, clave, setClave, enviando, conProveedor, ocupado, error, faltaEn, enviar, entrarCon, proveedores } =
    useAcceso(modoInicial, onListo);
  // Enter lo envía el propio `<form>`.
  const envio = { returnKeyType: 'go' as const, submitBehavior: 'blurAndSubmit' as const };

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
            aria-selected={modo === m}
            onPress={() => cambiarModo(m)}
            style={[estilos.opcion, modo === m && estilos.opcionActiva]}>
            <Texto variante="encabezado" style={{ fontSize: 15 }} color={modo !== m ? colores.tenue : colores.tinta}>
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
        <Formulario id="form-acceso" onEnviar={enviar} style={{ gap: espacios.md }}>
        {modo === 'crear' ? (
          <Campo nombre="nombre" error={faltaEn('nombre')} etiqueta="Nombre completo" value={nombre} onChangeText={setNombre} autoComplete="name" textContentType="name" {...envio} />
        ) : null}
        <Campo
          nombre="correo"
          error={faltaEn('correo')}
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
          error={faltaEn('clave')}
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
          onPress={() => enviarFormulario('form-acceso', enviar)}
          cargando={enviando}
          desactivado={conProveedor !== null}
        />
        </Formulario>
      </Tarjeta>
    </View>
  );
}

const estilos = crearEstilos(() => ({
  olvido: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: -8 },
  segmento: {
    flexDirection: 'row',
    backgroundColor: colores.superficie2,
    borderWidth: 1,
    borderColor: colores.linea,
    borderRadius: radios.md,
    padding: 4,
    gap: 4,
  },
  opcion: { flex: 1, minHeight: 44, borderRadius: radios.sm, alignItems: 'center', justifyContent: 'center' },
  opcionActiva: { backgroundColor: colores.superficie },
}));
