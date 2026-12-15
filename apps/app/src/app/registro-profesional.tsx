import { Redirect, router } from 'expo-router';
import { ArrowLeft, BadgeCheck, CalendarDays, Check, CircleCheck, Monitor } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ErrorApi, pedir, type ProfesionRegistro } from '@/api/cliente';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { SubirDocumentoMovil } from '@/componentes/subir-documento';
import { DIAS_PRUEBA } from '@/datos/registro-profesional';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, fuentes, radios, TOQUE_MINIMO } from '@/tema/tokens';

/**
 * Registro de profesionales de salud (Sanu Pro) en la app: cuenta, foto del documento y siguiente paso.
 * Los consultorios y horarios se preparan en la web, porque piden marcar el lugar en el mapa.
 */
export default function RegistroProfesional() {
  const { cargando, token, usuario, cerrar } = useSesion();
  const [paso, setPaso] = useState<'datos' | 'documento' | 'listo'>('datos');
  const [documento, setDocumento] = useState(false);
  // Mientras se crea la cuenta, la sesión llega antes que el cambio de paso: que no redirija.
  const [creando, setCreando] = useState(false);

  if (cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  if (token && usuario?.rol === 'medico' && paso === 'datos' && !creando) return <Redirect href="/agenda" />;

  return (
    <Pantalla>
      <View style={estilos.marca}>
        {paso === 'datos' ? (
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Volver" style={estilos.volver} hitSlop={6}>
            <ArrowLeft size={20} color={colores.tinta} strokeWidth={2.2} />
          </Pressable>
        ) : null}
        <MarcaSanu tamano={34} />
        <Texto variante="titulo">Sanu Pro</Texto>
      </View>

      {paso === 'datos' && token && usuario && usuario.rol !== 'medico' && !creando ? (
        <Aviso
          icono={BadgeCheck}
          titulo="Ya tienes una sesión abierta"
          texto={`Estás dentro como ${usuario.nombre}. La cuenta profesional es aparte: cierra esta sesión para crearla con otro correo.`}
          accion={<Boton titulo="Cerrar sesión" variante="secundario" onPress={() => void cerrar()} />}
        />
      ) : paso === 'datos' ? (
        <Formulario
          onInicio={() => setCreando(true)}
          onFallo={() => setCreando(false)}
          onCreada={() => {
            setPaso('documento');
            setCreando(false);
          }}
        />
      ) : paso === 'documento' && token ? (
        <Tarjeta style={{ gap: espacios.md }}>
          <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }}>
            Paso 2 de 3
          </Texto>
          <Texto variante="titulo" accessibilityRole="header">
            Verifica tu registro
          </Texto>
          <Texto color={colores.tinta2}>
            Para aprobar tu cuenta, el equipo de Sanu comprueba tu número de registro con una foto de tu carnet profesional o de tu título.
          </Texto>
          <SubirDocumentoMovil token={token} yaSubido={documento} onSubido={() => setDocumento(true)} />
          <Boton titulo="Continuar" desactivado={!documento} onPress={() => setPaso('listo')} />
          {!documento ? <Boton titulo="Lo haré después" variante="secundario" onPress={() => setPaso('listo')} /> : null}
        </Tarjeta>
      ) : (
        <Tarjeta style={{ gap: espacios.md }}>
          <CircleCheck size={34} color={colores.aguaTexto} strokeWidth={2} />
          <Texto variante="titulo" accessibilityRole="header">
            Tu registro está en revisión
          </Texto>
          <Texto color={colores.tinta2}>
            {documento
              ? 'Te avisaremos en tu bandeja en cuanto lo revisemos, normalmente en uno o dos días hábiles.'
              : 'Cuando subas la foto de tu documento desde tu Perfil, lo revisaremos y te avisaremos en tu bandeja.'}{' '}
            Al aprobarte, tu ficha se publica con {DIAS_PRUEBA} días de prueba gratis.
          </Texto>
          <View style={estilos.nota}>
            <Monitor size={18} color={colores.tinta2} strokeWidth={2} />
            <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
              Mientras tanto, entra en Sanu desde un computador para marcar tus consultorios en el mapa y elegir tus horarios. Así tu
              ficha aparece con horas listas para reservar.
            </Texto>
          </View>
          <Boton titulo="Ir a mi agenda" icono={CalendarDays} onPress={() => router.replace('/agenda')} />
        </Tarjeta>
      )}
    </Pantalla>
  );
}

function Formulario({ onInicio, onFallo, onCreada }: { onInicio: () => void; onFallo: () => void; onCreada: () => void }) {
  const { registrarProfesional } = useSesion();
  const [profesiones, setProfesiones] = useState<ProfesionRegistro[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [datos, setDatos] = useState({ nombre: '', correo: '', telefono: '', clave: '', cedula: '', profesion: '', titulo: '', matricula: '' });
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    pedir<ProfesionRegistro[]>('/registro/profesiones').then(
      (p) => {
        if (!vigente) return;
        setProfesiones(p);
        setErrorCarga(null);
      },
      (e: unknown) => {
        if (vigente) setErrorCarga(e instanceof ErrorApi ? e.message : 'No pudimos cargar las profesiones.');
      },
    );
    return () => {
      vigente = false;
    };
  }, [intento]);

  const cambiar = (campo: keyof typeof datos) => (valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));
  const profesion = profesiones?.find((p) => p.slug === datos.profesion) ?? null;
  const elegirProfesion = (p: ProfesionRegistro) =>
    setDatos((d) => ({ ...d, profesion: p.slug, titulo: p.titulos.length === 1 ? p.titulos[0] : '' }));

  const enviar = async () => {
    if (!datos.profesion) return setError('Elige tu profesión.');
    if (!datos.titulo) return setError('Elige cómo aparece tu título en la ficha.');
    if (!acepta) return setError('Confirma que tus datos son ciertos para continuar.');
    setEnviando(true);
    setError(null);
    onInicio();
    try {
      await registrarProfesional({
        nombre: datos.nombre.trim(),
        correo: datos.correo.trim(),
        telefono: datos.telefono.trim(),
        clave: datos.clave,
        cedula: datos.cedula.trim(),
        profesion: datos.profesion,
        titulo: datos.titulo,
        matricula: datos.matricula.trim(),
      });
      onCreada();
    } catch (err) {
      onFallo();
      setError(err instanceof ErrorApi ? err.message : 'No pudimos crear tu cuenta. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={{ gap: espacios.md }}>
      <View style={{ gap: 4 }}>
        <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }}>
          Paso 1 de 3
        </Texto>
        <Texto variante="display" accessibilityRole="header" style={{ fontSize: 30, lineHeight: 36 }}>
          Crea tu cuenta profesional
        </Texto>
        <Texto color={colores.tinta2}>
          Para médicos, odontólogos, psicólogos, fisioterapeutas, terapeutas ocupacionales y enfermería.
        </Texto>
      </View>

      <Tarjeta style={{ gap: espacios.md }}>
        <Texto variante="encabezado">Tus datos</Texto>
        <Campo etiqueta="Nombre completo" value={datos.nombre} onChangeText={cambiar('nombre')} autoComplete="name" textContentType="name" maxLength={120} />
        <Campo
          etiqueta="Correo"
          value={datos.correo}
          onChangeText={cambiar('correo')}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          autoCapitalize="none"
          maxLength={200}
        />
        <Campo
          etiqueta="Teléfono"
          value={datos.telefono}
          onChangeText={cambiar('telefono')}
          autoComplete="tel"
          textContentType="telephoneNumber"
          keyboardType="phone-pad"
          placeholder="0414 123 45 67"
        />
        <Campo
          etiqueta="Contraseña"
          value={datos.clave}
          onChangeText={cambiar('clave')}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          ayuda="Al menos 8 caracteres."
        />
      </Tarjeta>

      <Tarjeta style={{ gap: espacios.md }}>
        <Texto variante="encabezado">Tu registro profesional</Texto>
        <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
          Profesión
        </Texto>
        {errorCarga ? (
          <View style={{ gap: espacios.sm }}>
            <Texto variante="cuerpoSm" color={colores.error}>
              {errorCarga}
            </Texto>
            <Boton titulo="Reintentar" variante="secundario" compacto onPress={() => setIntento((n) => n + 1)} />
          </View>
        ) : !profesiones ? (
          <Cargando />
        ) : (
          <Fichas
            etiqueta="Profesión"
            opciones={profesiones.map((p) => ({ valor: p.slug, texto: p.nombre }))}
            elegida={datos.profesion}
            onElegir={(slug) => {
              const p = profesiones.find((x) => x.slug === slug);
              if (p) elegirProfesion(p);
            }}
          />
        )}
        {profesion && profesion.titulos.length > 1 ? (
          <>
            <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
              Cómo aparece tu título
            </Texto>
            <Fichas
              etiqueta="Título en la ficha"
              opciones={profesion.titulos.map((t) => ({ valor: t, texto: t }))}
              elegida={datos.titulo}
              onElegir={(t) => setDatos((d) => ({ ...d, titulo: t }))}
            />
          </>
        ) : null}
        <Campo etiqueta="Cédula" value={datos.cedula} onChangeText={cambiar('cedula')} placeholder="V-12345678" maxLength={14} autoCapitalize="characters" />
        <Campo
          etiqueta="Número de registro"
          value={datos.matricula}
          onChangeText={cambiar('matricula')}
          placeholder="MPPS o colegio"
          maxLength={40}
          autoCapitalize="characters"
        />
      </Tarjeta>

      <Pressable
        onPress={() => setAcepta((a) => !a)}
        accessibilityRole="checkbox"
        accessibilityLabel="Declaro que mis datos son ciertos y acepto que Sanu verifique mi registro profesional"
        accessibilityState={{ checked: acepta }}
        style={estilos.acepta}>
        <View style={[estilos.casilla, acepta && estilos.casillaMarcada]}>{acepta ? <Check size={16} color={colores.sobreTinta} strokeWidth={3} /> : null}</View>
        <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
          Declaro que estos datos son ciertos y acepto que Sanu verifique mi registro profesional antes de publicar mi ficha.
        </Texto>
      </Pressable>

      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
      <Boton titulo={enviando ? 'Creando tu cuenta…' : 'Crear mi cuenta'} cargando={enviando} onPress={() => void enviar()} />
      <Boton titulo="Ya tengo cuenta: iniciar sesión" variante="secundario" onPress={() => router.replace('/entrar')} />
    </View>
  );
}

function Fichas({
  etiqueta,
  opciones,
  elegida,
  onElegir,
}: {
  etiqueta: string;
  opciones: { valor: string; texto: string }[];
  elegida: string;
  onElegir: (valor: string) => void;
}) {
  return (
    <View style={estilos.fichas} accessibilityRole="radiogroup" accessibilityLabel={etiqueta}>
      {opciones.map((o) => {
        const activa = o.valor === elegida;
        return (
          <Pressable
            key={o.valor}
            onPress={() => onElegir(o.valor)}
            accessibilityRole="radio"
            accessibilityLabel={o.texto}
            accessibilityState={{ checked: activa }}
            style={[estilos.ficha, activa && estilos.fichaActiva]}>
            <Texto variante="cuerpoSm" color={activa ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi }}>
              {o.texto}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  marca: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: espacios.sm },
  volver: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 },
  nota: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radios.md, backgroundColor: colores.superficie2 },
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ficha: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.lineaFuerte,
    backgroundColor: colores.superficie,
  },
  fichaActiva: { backgroundColor: colores.relleno, borderColor: colores.relleno },
  acepta: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: TOQUE_MINIMO },
  casilla: {
    width: 24,
    height: 24,
    marginTop: 2,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colores.lineaFuerte,
    alignItems: 'center',
    justifyContent: 'center',
  },
  casillaMarcada: { backgroundColor: colores.relleno, borderColor: colores.relleno },
});
