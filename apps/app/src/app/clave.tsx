import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, MailCheck, TimerOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { enviarFormulario, Formulario } from '@/componentes/formulario';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { inicioDe } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios } from '@/tema/tokens';

const ES_WEB = Platform.OS === 'web';

interface Enlace {
  nombre: string;
  correo: string;
  motivo: 'recuperar' | 'invitacion';
}

/**
 * Contraseña olvidada. Sin enlace (`?t=`): se pide por correo. Con enlace: se elige la nueva y se entra.
 * También es la página de las invitaciones (cuentas creadas por el equipo, aún sin contraseña).
 */
export default function Clave() {
  const { t } = useLocalSearchParams<{ t?: string }>();
  const { usuario } = useSesion();
  const [listo, setListo] = useState(false);

  // Al elegir la contraseña ya hay sesión: a su inicio.
  if (listo && usuario) return <Redirect href={inicioDe(usuario.rol) as never} />;

  const contenido = t ? <ElegirClave enlace={t} onListo={() => setListo(true)} /> : <PedirEnlace />;

  const cuerpo = (
    <View style={{ width: '100%', maxWidth: 440, gap: espacios.lg }}>
      <View style={estilos.marca}>
        <MarcaSanu tamano={38} />
        <Texto variante="titulo">sanu</Texto>
      </View>
      <Pressable
        onPress={() => router.replace('/entrar')}
        accessibilityRole="link"
        style={({ hovered }) => [estilos.volver, hovered && { opacity: 0.7 }]}>
        <ArrowLeft size={18} color={colores.tinta2} strokeWidth={2} />
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          Volver a iniciar sesión
        </Texto>
      </Pressable>
      {contenido}
    </View>
  );

  if (!ES_WEB) return <Pantalla>{cuerpo}</Pantalla>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={estilos.web}>
      {cuerpo}
    </ScrollView>
  );
}

function PedirEnlace() {
  const [correo, setCorreo] = useState('');
  const [enviado, setEnviado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    const dir = correo.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dir)) return setError('Escribe el correo con el que creaste tu cuenta.');
    setEnviando(true);
    setError(null);
    try {
      await pedir('/auth/clave/olvido', { metodo: 'POST', cuerpo: { correo: dir } });
      setEnviado(dir);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos enviar el enlace. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const alEnviar = () => {
    if (!enviando) void enviar();
  };

  if (enviado) {
    return (
      <Tarjeta plana style={{ gap: espacios.md, alignItems: 'center' }}>
        <MailCheck size={36} color={colores.agua} strokeWidth={2} />
        <Texto variante="titulo" accessibilityRole="header" style={{ textAlign: 'center' }}>
          Revisa tu correo
        </Texto>
        <Texto variante="cuerpo" color={colores.tinta2} style={{ textAlign: 'center' }}>
          Si hay una cuenta de Sanu con {enviado}, te llegará un enlace para elegir tu contraseña nueva. Vence en una hora.
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue} style={{ textAlign: 'center' }}>
          ¿No llega? Mira en la carpeta de spam o pídelo otra vez en unos minutos.
        </Texto>
        <Boton titulo="Usar otro correo" variante="secundario" onPress={() => setEnviado(null)} />
      </Tarjeta>
    );
  }

  return (
    <View style={{ gap: espacios.lg }}>
      <View style={{ gap: espacios.sm }}>
        <Texto variante="display" accessibilityRole="header">
          ¿Olvidaste tu contraseña?
        </Texto>
        <Texto variante="cuerpo" color={colores.tinta2}>
          Escribe tu correo y te enviamos un enlace para elegir una nueva.
        </Texto>
      </View>
      <Tarjeta plana>
        <Formulario id="form-olvido" onEnviar={alEnviar} style={{ gap: espacios.md }}>
        <Campo
          nombre="correo"
          etiqueta="Correo"
          value={correo}
          onChangeText={setCorreo}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          error={error ?? undefined}
          onSubmitEditing={ES_WEB ? undefined : alEnviar}
          returnKeyType="send"
        />
        <Boton titulo="Enviar enlace" onPress={() => enviarFormulario('form-olvido', alEnviar)} cargando={enviando} />
        </Formulario>
      </Tarjeta>
    </View>
  );
}

function ElegirClave({ enlace, onListo }: { enlace: string; onListo: () => void }) {
  const { fijarClave } = useSesion();
  const [datos, setDatos] = useState<Enlace | null>(null);
  const [vencido, setVencido] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    pedir<Enlace>(`/auth/clave/${encodeURIComponent(enlace)}`).then(
      (r) => {
        if (vigente) setDatos(r);
      },
      (e: unknown) => {
        if (!vigente) return;
        if (e instanceof ErrorApi && (e.estado === 410 || e.estado === 400)) setVencido(true);
        else setErrorCarga(e instanceof ErrorApi ? e.message : 'No pudimos revisar el enlace.');
      },
    );
    return () => {
      vigente = false;
    };
  }, [enlace]);

  const guardar = async () => {
    if (clave.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (clave !== repetida) return setError('Las dos contraseñas no coinciden.');
    setGuardando(true);
    setError(null);
    try {
      await fijarClave(enlace, clave);
      onListo();
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 410) setVencido(true);
      else setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar la contraseña.');
    } finally {
      setGuardando(false);
    }
  };

  const alGuardar = () => {
    if (!guardando) void guardar();
  };

  if (vencido) {
    return (
      <Aviso
        icono={TimerOff}
        titulo="Este enlace ya no sirve"
        texto="Se usó, venció o pediste uno más nuevo. Pide otro y usa el último que te llegue."
        accion={<Boton titulo="Pedir un enlace nuevo" onPress={() => router.replace('/clave')} />}
      />
    );
  }
  if (errorCarga) return <Aviso icono={TimerOff} titulo="No pudimos abrir el enlace" texto={errorCarga} />;
  if (!datos) return <Cargando />;

  const invitacion = datos.motivo === 'invitacion';
  return (
    <View style={{ gap: espacios.lg }}>
      <View style={{ gap: espacios.sm }}>
        <Texto variante="display" accessibilityRole="header">
          {invitacion ? `Te damos la bienvenida, ${datos.nombre.split(' ')[0]}` : 'Elige tu contraseña nueva'}
        </Texto>
        <Texto variante="cuerpo" color={colores.tinta2}>
          {invitacion ? 'Elige la contraseña con la que entrarás a ' : 'Para la cuenta '}
          <Texto variante="cuerpo" style={{ fontWeight: '600' }}>
            {datos.correo}
          </Texto>
          {invitacion ? '.' : '. Al guardarla se cierra la sesión en los demás dispositivos.'}
        </Texto>
      </View>
      <Tarjeta plana>
        <Formulario id="form-clave" onEnviar={alGuardar} style={{ gap: espacios.md }}>
        {/* Campo oculto con el correo: los gestores de contraseñas lo guardan con la nueva. */}
        {ES_WEB ? <input type="email" name="username" autoComplete="username" value={datos.correo} readOnly hidden /> : null}
        <Campo
          nombre="clave"
          etiqueta="Contraseña nueva"
          value={clave}
          onChangeText={setClave}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          ayuda="Al menos 8 caracteres."
        />
        <Campo
          nombre="clave-repetida"
          etiqueta="Repítela"
          value={repetida}
          onChangeText={setRepetida}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={ES_WEB ? undefined : alGuardar}
          returnKeyType="go"
        />
        {error ? (
          <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
            {error}
          </Texto>
        ) : null}
        <Boton titulo={invitacion ? 'Guardar y entrar' : 'Cambiar contraseña'} onPress={() => enviarFormulario('form-clave', alGuardar)} cargando={guardando} />
        </Formulario>
      </Tarjeta>
    </View>
  );
}

const estilos = StyleSheet.create({
  web: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: espacios.lg },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44 },
});
