import { Redirect, router } from 'expo-router';
import { ArrowLeft, BadgeCheck, CalendarClock, CircleCheck, FileText, Hospital, UserRound } from 'lucide-react-native';
import { type FormEvent, useEffect, useState } from 'react';
import { View } from 'react-native';
import { primeraFalta } from '@/datos/validar';
import { ErrorApi, pedir, type ProfesionRegistro } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { SubirDocumento } from '@/componentes/web/documento-verificacion';
import { useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';
import { DIAS_PRUEBA } from '@/datos/registro-profesional';
import { CampoClaveWeb } from '@/componentes/web/campo-clave';
import { CSS_REGISTRO as CSS } from '@/componentes/web/registro-estilos';
import { useVentana } from '@/componentes/web/use-ventana';

const PASOS = [
  { icono: UserRound, texto: 'Crea tu cuenta.' },
  { icono: FileText, texto: 'Sube una foto de tu carnet o de tu título.' },
  { icono: Hospital, texto: 'Prepara tus consultorios y tus horarios.' },
  { icono: BadgeCheck, texto: `El equipo de Sanu te aprueba y empiezas con ${DIAS_PRUEBA} días gratis.` },
];

/** Registro de profesionales de salud (Sanu Pro): cuenta, documento y siguiente paso. */
export default function RegistroProfesionalWeb() {
  const { cargando, token, usuario, cerrar } = useSesion();
  const { width } = useVentana();
  const ancho = width >= 980;
  const [paso, setPaso] = useState<'datos' | 'documento' | 'listo'>('datos');
  const [documento, setDocumento] = useState(false);
  // Mientras se crea la cuenta, la sesión llega antes que el cambio de paso: que no redirija.
  const [creando, setCreando] = useState(false);

  if (cargando) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo, justifyContent: 'center' }}>
        <Cargando />
      </View>
    );
  }
  if (token && usuario?.rol === 'medico' && paso === 'datos' && !creando) return <Redirect href="/agenda" />;

  return (
    <div className="rp" style={{ flexDirection: ancho ? 'row' : 'column' }}>
      <style>{CSS}</style>
      {ancho ? (
        <aside className="rp-panel">
          <a className="rp-marca" href="/" onClick={(e) => (e.preventDefault(), router.replace('/'))}>
            <MarcaSanu tamano={36} variante="oscura" />
            <span>sanu</span>
          </a>
          <div className="rp-panel-texto">
            <span className="rp-sello">Sanu Pro</span>
            <h1>Publica tu ficha y recibe citas.</h1>
            <p>
              Médicos, odontólogos, psicólogos, terapeutas, enfermería, radiología e imagen.
            </p>
          </div>
          <ol className="rp-pasos">
            {PASOS.map(({ icono: Icono, texto }, i) => {
              const listo = i <= (paso === 'datos' ? 0 : paso === 'documento' ? 1 : 2);
              return (
              <li key={texto} className={listo ? 'rp-paso-hecho' : undefined}>
                <span className="rp-paso-icono">
                  <Icono size={18} color={listo ? colores.aguaTexto : colores.sobreAgua} strokeWidth={2.2} />
                </span>
                {texto}
              </li>
              );
            })}
          </ol>
        </aside>
      ) : null}

      <main className="rp-lado">
        <div className="rp-columna">
          {!ancho ? (
            <div className="rp-marca-movil">
              <MarcaSanu tamano={34} />
              <span>Sanu Pro</span>
            </div>
          ) : null}
          {paso === 'datos' ? (
            <a className="rp-volver" href="/profesionales/medico" onClick={(e) => (e.preventDefault(), router.push('/profesionales/medico'))}>
              <ArrowLeft size={18} color={colores.tinta2} strokeWidth={2} />
              Volver a Sanu Pro
            </a>
          ) : null}

          {paso === 'datos' && token && usuario && usuario.rol !== 'medico' && !creando ? (
            <section className="rp-tarjeta">
              <h2>Ya tienes una sesión abierta</h2>
              <p className="rp-texto">
                Estás dentro como {usuario.nombre}. Cierra la sesión para crear otra cuenta.
              </p>
              <button type="button" className="rp-primario" onClick={() => void cerrar()}>
                Cerrar sesión
              </button>
            </section>
          ) : paso === 'datos' ? (
            <FormularioRegistro
              onInicio={() => setCreando(true)}
              onFallo={() => setCreando(false)}
              onCreada={() => {
                setPaso('documento');
                setCreando(false);
              }}
            />
          ) : paso === 'documento' && token ? (
            <section className="rp-tarjeta">
              <span className="rp-etiqueta">Paso 2 de 3</span>
              <h2>Verifica tu registro</h2>
              <p className="rp-texto">
                Sube una foto de tu carnet profesional o de tu título.
              </p>
              <SubirDocumento token={token} yaSubido={documento} onSubido={() => setDocumento(true)} />
              <div className="rp-acciones">
                <button type="button" className="rp-primario" onClick={() => setPaso('listo')} disabled={!documento}>
                  Continuar
                </button>
                {!documento ? (
                  <button type="button" className="rp-secundario" onClick={() => setPaso('listo')}>
                    Lo haré después
                  </button>
                ) : null}
              </div>
            </section>
          ) : (
            <section className="rp-tarjeta">
              <span className="rp-listo-icono" aria-hidden>
                <CircleCheck size={30} color={colores.tinta} strokeWidth={2} />
              </span>
              <h2>Tu registro está en revisión</h2>
              <p className="rp-texto">
                {documento
                  ? 'Te avisaremos en uno o dos días hábiles.'
                  : 'Sube la foto de tu documento desde tu Agenda.'}{' '}
                Mientras tanto, prepara tus horarios.
              </p>
              <div className="rp-acciones">
                <button type="button" className="rp-primario" onClick={() => router.replace('/horarios')}>
                  <CalendarClock size={18} color={colores.sobreAgua} strokeWidth={2.2} />
                  Preparar consultorios y horarios
                </button>
                <button type="button" className="rp-secundario" onClick={() => router.replace('/agenda')}>
                  Ir a mi agenda
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function FormularioRegistro({ onInicio, onFallo, onCreada }: { onInicio: () => void; onFallo: () => void; onCreada: () => void }) {
  const { registrarProfesional } = useSesion();
  const [profesiones, setProfesiones] = useState<ProfesionRegistro[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [datos, setDatos] = useState({ nombre: '', correo: '', telefono: '', clave: '', cedula: '', profesion: '', titulo: '', matricula: '' });
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  // Sin esto, el navegador da por no válido todo campo obligatorio vacío antes de tocarlo.
  const invalido = (campo: string) => ({ 'aria-invalid': falta === campo });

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

  const cambiar = (campo: keyof typeof datos) => (e: { target: { value: string } }) => setDatos((d) => ({ ...d, [campo]: e.target.value }));
  const profesion = profesiones?.find((p) => p.slug === datos.profesion) ?? null;
  const elegirProfesion = (slug: string) => {
    const p = profesiones?.find((x) => x.slug === slug);
    setDatos((d) => ({ ...d, profesion: slug, titulo: p && p.titulos.length === 1 ? p.titulos[0] : '' }));
  };

  /** Marca el campo y lleva a él, para que se vea qué falta. */
  const faltar = (campo: string, mensaje: string) => {
    setFalta(campo);
    setError(mensaje);
    document.getElementById(`rp-${campo}`)?.focus();
  };
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    // De arriba abajo, en el orden en que se ven.
    const f = primeraFalta({ nombre: datos.nombre, correo: datos.correo, telefono: datos.telefono, clave: datos.clave }, true);
    if (f) return faltar(f.campo, f.mensaje);
    if (!datos.profesion) return faltar('profesion', 'Elige tu profesión.');
    if (!datos.titulo) return faltar('titulo', 'Elige cómo aparece tu título en la ficha.');
    if (!datos.cedula.trim()) return faltar('cedula', 'Escribe tu cédula.');
    if (!datos.matricula.trim()) return faltar('matricula', 'Escribe tu número de registro.');
    if (!acepta) return faltar('acepta', 'Marca la casilla de abajo para continuar.');
    setFalta(null);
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
    <form className="rp-tarjeta" onSubmit={(e) => void enviar(e)} noValidate>
      <span className="rp-etiqueta">Paso 1 de 3</span>
      <h2>Crea tu cuenta profesional</h2>
      <p className="rp-texto">
        ¿Ya tienes cuenta?{' '}
        <a href="/entrar" onClick={(e) => (e.preventDefault(), router.push('/entrar'))}>
          Inicia sesión
        </a>
      </p>

      <fieldset className="rp-grupo">
        <legend>Tus datos</legend>
        <label className="rp-campo">
          Nombre completo
          <input id="rp-nombre" {...invalido('nombre')} name="nombre" value={datos.nombre} onChange={cambiar('nombre')} autoComplete="name" maxLength={120} required />
        </label>
        <div className="rp-fila">
          <label className="rp-campo">
            Correo
            <input id="rp-correo" {...invalido('correo')} name="correo" type="email" value={datos.correo} onChange={cambiar('correo')} autoComplete="email" maxLength={200} required />
          </label>
          <label className="rp-campo">
            Teléfono
            <input id="rp-telefono" {...invalido('telefono')} name="telefono" type="tel" value={datos.telefono} onChange={cambiar('telefono')} autoComplete="tel" placeholder="0414 123 45 67" required />
          </label>
        </div>
        <label className="rp-campo">
          Contraseña
          <CampoClaveWeb id="rp-clave" {...invalido('clave')} name="clave" aria-label="Contraseña" value={datos.clave} onChange={cambiar('clave')} autoComplete="new-password" minLength={8} required />
          <small>Al menos 8 caracteres.</small>
        </label>
      </fieldset>

      <fieldset className="rp-grupo">
        <legend>Tu registro profesional</legend>
        {errorCarga ? (
          <p className="rp-error" role="alert">
            {errorCarga}{' '}
            <button type="button" className="rp-enlace" onClick={() => setIntento((n) => n + 1)}>
              Reintentar
            </button>
          </p>
        ) : (
          <label className="rp-campo">
            Profesión
            <select id="rp-profesion" {...invalido('profesion')} name="profesion" value={datos.profesion} onChange={(e) => elegirProfesion(e.target.value)} disabled={!profesiones} required>
              <option value="">{profesiones ? 'Elige tu profesión' : 'Cargando…'}</option>
              {profesiones?.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
        )}
        {profesion && profesion.titulos.length > 1 ? (
          <div className="rp-campo">
            Cómo aparece tu título
            <div className="rp-fichas" role="radiogroup" aria-label="Título en la ficha">
              {profesion.titulos.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={datos.titulo === t}
                  className="rp-ficha"
                  onClick={() => setDatos((d) => ({ ...d, titulo: t }))}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="rp-fila">
          <label className="rp-campo">
            Cédula
            <input id="rp-cedula" {...invalido('cedula')} name="cedula" value={datos.cedula} onChange={cambiar('cedula')} placeholder="V-12345678" maxLength={14} required />
          </label>
          <label className="rp-campo">
            Número de registro
            <input id="rp-matricula" {...invalido('matricula')} name="matricula" value={datos.matricula} onChange={cambiar('matricula')} placeholder="MPPS o colegio" maxLength={40} required />
          </label>
        </div>
      </fieldset>

      <label className="rp-acepta">
        <input id="rp-acepta" {...invalido('acepta')} name="acepta" type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
        <span>
          Mis datos son ciertos y acepto la{' '}
          <a href="/privacidad" target="_blank" rel="noreferrer">
            Política de privacidad
          </a>
        </span>
      </label>

      {error ? (
        <p className="rp-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="rp-primario rp-ancho" disabled={enviando}>
        {enviando ? 'Creando tu cuenta…' : 'Crear mi cuenta'}
      </button>
    </form>
  );
}
