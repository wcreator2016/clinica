import { router } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ErrorApi } from '@/api/cliente';
import { Boton, Campo, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios } from '@/tema/tokens';

const ROLES = { paciente: 'Paciente', medico: 'Médico', admin: 'Administrador' } as const;

export default function Perfil() {
  const sesion = useSesion();
  if (sesion.cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  if (!sesion.usuario) return <Acceso />;
  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Perfil
      </Texto>
      <Tarjeta style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={estilos.avatar}>
          <UserRound size={26} color={colores.tinta2} strokeWidth={1.9} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="encabezado">{sesion.usuario.nombre}</Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {ROLES[sesion.usuario.rol]}
          </Texto>
        </View>
      </Tarjeta>
      <Boton titulo="Cerrar sesión" variante="secundario" onPress={() => void sesion.cerrar()} />
    </Pantalla>
  );
}

function Acceso() {
  const { iniciar, registrar } = useSesion();
  const [modo, setModo] = useState<'iniciar' | 'crear'>('iniciar');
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
      if (router.canGoBack()) router.back();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos completar la operación.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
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
            <Texto variante="encabezado" style={{ fontSize: 15 }} color={modo === m ? colores.tinta : colores.tenue}>
              {m === 'iniciar' ? 'Iniciar sesión' : 'Crear cuenta'}
            </Texto>
          </Pressable>
        ))}
      </View>

      <Tarjeta style={{ gap: espacios.md }}>
        {modo === 'crear' ? (
          <Campo etiqueta="Nombre completo" value={nombre} onChangeText={setNombre} autoComplete="name" textContentType="name" />
        ) : null}
        <Campo
          etiqueta="Correo"
          value={correo}
          onChangeText={setCorreo}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        {modo === 'crear' ? (
          <>
            <Campo
              etiqueta="Teléfono (opcional)"
              value={telefono}
              onChangeText={setTelefono}
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholder="0414 123 4567"
            />
            <Campo
              etiqueta="Cédula (opcional)"
              value={cedula}
              onChangeText={setCedula}
              autoCapitalize="characters"
              placeholder="V-12345678"
            />
          </>
        ) : null}
        <Campo
          etiqueta="Contraseña"
          value={clave}
          onChangeText={setClave}
          secureTextEntry
          autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
          ayuda={modo === 'crear' ? 'Al menos 8 caracteres.' : undefined}
        />
        {error ? (
          <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
            {error}
          </Texto>
        ) : null}
        <Boton titulo={modo === 'iniciar' ? 'Entrar' : 'Crear cuenta'} onPress={() => void enviar()} cargando={enviando} />
      </Tarjeta>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
});
