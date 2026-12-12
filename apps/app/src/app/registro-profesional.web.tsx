import { Redirect, router } from 'expo-router';
import { ArrowLeft, BadgeCheck, CalendarClock, CircleCheck, FileText, Hospital, UserRound } from 'lucide-react-native';
import { type FormEvent, useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { ErrorApi, pedir, type ProfesionRegistro } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { SubirDocumento } from '@/componentes/web/documento-verificacion';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes } from '@/tema/tokens';
import { DIAS_PRUEBA } from '@/datos/registro-profesional';

const PASOS = [
  { icono: UserRound, texto: 'Crea tu cuenta con tus datos y tu número de registro.' },
  { icono: FileText, texto: 'Sube una foto de tu carnet o de tu título.' },
  { icono: Hospital, texto: 'Prepara tus consultorios y tus horarios.' },
  { icono: BadgeCheck, texto: `El equipo de Sanu te aprueba y empiezas con ${DIAS_PRUEBA} días gratis.` },
];

/** Registro de profesionales de salud (Sanu Pro): cuenta, documento y siguiente paso. */
export default function RegistroProfesionalWeb() {
  const { cargando, token, usuario, cerrar } = useSesion();
  const { width } = useWindowDimensions();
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
            <p>Para médicos, odontólogos, psicólogos, fisioterapeutas, terapeutas ocupacionales y enfermería.</p>
          </div>
          <ol className="rp-pasos">
            {PASOS.map(({ icono: Icono, texto }, i) => (
              <li key={texto} className={i <= (paso === 'datos' ? 0 : paso === 'documento' ? 1 : 2) ? 'rp-paso-hecho' : undefined}>
                <span className="rp-paso-icono">
                  <Icono size={18} color={colores.tinta} strokeWidth={2.2} />
                </span>
                {texto}
              </li>
            ))}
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
                Estás dentro como {usuario.nombre}. La cuenta profesional es aparte: cierra esta sesión para crearla con otro correo.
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
                Para aprobar tu cuenta, el equipo de Sanu comprueba tu número de registro con una foto de tu carnet profesional o de tu
                título.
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
                  ? 'Te avisaremos en tu bandeja en cuanto lo revisemos, normalmente en uno o dos días hábiles.'
                  : 'Cuando subas la foto de tu documento desde tu Agenda, lo revisaremos y te avisaremos en tu bandeja.'}{' '}
                Mientras tanto, prepara dónde y cuándo atiendes: al aprobarte, tu ficha aparece con tus horas listas para reservar.
              </p>
              <div className="rp-acciones">
                <button type="button" className="rp-primario" onClick={() => router.replace('/horarios')}>
                  <CalendarClock size={18} color={colores.sobreTinta} strokeWidth={2.2} />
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

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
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
          <input value={datos.nombre} onChange={cambiar('nombre')} autoComplete="name" maxLength={120} required />
        </label>
        <div className="rp-fila">
          <label className="rp-campo">
            Correo
            <input type="email" value={datos.correo} onChange={cambiar('correo')} autoComplete="email" maxLength={200} required />
          </label>
          <label className="rp-campo">
            Teléfono
            <input type="tel" value={datos.telefono} onChange={cambiar('telefono')} autoComplete="tel" placeholder="0414 123 45 67" required />
          </label>
        </div>
        <label className="rp-campo">
          Contraseña
          <input type="password" value={datos.clave} onChange={cambiar('clave')} autoComplete="new-password" minLength={8} required />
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
            <select value={datos.profesion} onChange={(e) => elegirProfesion(e.target.value)} disabled={!profesiones} required>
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
            <input value={datos.cedula} onChange={cambiar('cedula')} placeholder="V-12345678" maxLength={14} required />
          </label>
          <label className="rp-campo">
            Número de registro
            <input value={datos.matricula} onChange={cambiar('matricula')} placeholder="MPPS o colegio" maxLength={40} required />
          </label>
        </div>
      </fieldset>

      <label className="rp-acepta">
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
        Declaro que estos datos son ciertos y acepto que Sanu verifique mi registro profesional antes de publicar mi ficha.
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

const CSS = `
.rp { display: flex; min-height: 100vh; flex-shrink: 0; background: ${colores.fondo}; }
.rp-panel {
  width: 42%; max-width: 540px; margin: 16px; padding: 44px; border-radius: 26px; background: ${colores.tinta};
  display: flex; flex-direction: column; justify-content: space-between; gap: 32px; position: sticky; top: 16px;
  height: calc(100vh - 32px); box-sizing: border-box; overflow: hidden;
}
.rp-marca { display: inline-flex; align-items: center; gap: 12px; text-decoration: none; align-self: flex-start;
  font-family: ${fuentes.semi}; font-size: 24px; color: ${colores.sobreTinta}; }
.rp-panel-texto h1 { margin: 12px 0 10px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 40px; line-height: 1.12;
  letter-spacing: -0.5px; color: ${colores.sobreTinta}; }
.rp-panel-texto p { margin: 0; font-family: ${fuentes.media}; font-size: 16px; line-height: 1.5; color: ${colores.sobreTintaSuave}; }
.rp-sello { display: inline-block; padding: 6px 12px; border-radius: 999px; background: ${colores.agua};
  font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta}; }
.rp-pasos { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.rp-pasos li { display: flex; align-items: center; gap: 12px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.4;
  color: ${colores.sobreTintaTenue}; }
.rp-pasos li.rp-paso-hecho { color: ${colores.sobreTinta}; }
.rp-paso-icono { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0;
  background: ${colores.sobreTintaTenue}; }
.rp-paso-hecho .rp-paso-icono { background: ${colores.agua}; }
.rp-lado { flex: 1; display: flex; justify-content: center; padding: 32px 20px 56px; }
.rp-columna { width: 100%; max-width: 560px; display: grid; gap: 18px; align-content: start; }
.rp-marca-movil { display: flex; align-items: center; gap: 10px; font-family: ${fuentes.semi}; font-size: 22px; color: ${colores.tinta}; }
.rp-volver { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; justify-self: start; text-decoration: none;
  font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.rp-tarjeta { display: grid; gap: 16px; padding: 28px; border-radius: 26px; background: ${colores.superficie};
  border: 1px solid ${colores.linea}; margin: 0; }
.rp-tarjeta h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 28px; line-height: 1.15; color: ${colores.tinta}; }
.rp-etiqueta { font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.aguaTexto}; }
.rp-texto { margin: 0; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tinta2}; }
.rp-texto a, .rp-enlace { color: ${colores.tinta}; font-family: ${fuentes.semi}; text-decoration: underline; background: none; border: none;
  padding: 0; cursor: pointer; font-size: inherit; }
.rp-grupo { border: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.rp-grupo legend { padding: 0; margin-bottom: 4px; font-family: ${fuentes.semi}; font-size: 16px; color: ${colores.tinta}; }
.rp-fila { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
.rp-campo { display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.rp-campo small { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.rp-campo input, .rp-campo select {
  min-height: 48px; padding: 0 14px; border-radius: 14px; border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 16px; color: ${colores.tinta}; box-sizing: border-box; width: 100%;
}
.rp-campo input:focus, .rp-campo select:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.rp-fichas { display: flex; flex-wrap: wrap; gap: 8px; }
.rp-ficha { min-height: 42px; padding: 0 16px; border-radius: 999px; border: 1.5px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; cursor: pointer; }
.rp-ficha[aria-checked="true"] { background: ${colores.tinta}; border-color: ${colores.tinta}; color: ${colores.sobreTinta}; }
.rp-acepta { display: flex; gap: 10px; align-items: flex-start; font-family: ${fuentes.media}; font-size: 14px; line-height: 1.45;
  color: ${colores.tinta2}; cursor: pointer; }
.rp-acepta input { width: 20px; height: 20px; margin: 1px 0 0; accent-color: ${colores.tinta}; flex-shrink: 0; }
.rp-acciones { display: flex; flex-wrap: wrap; gap: 10px; }
.rp-primario, .rp-secundario {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 50px; padding: 0 22px;
  border-radius: 999px; cursor: pointer; font-family: ${fuentes.semi}; font-size: 16px;
}
.rp-primario { border: none; background: ${colores.tinta}; color: ${colores.sobreTinta}; }
.rp-primario:hover:not(:disabled) { background: ${colores.tintaHover}; }
.rp-primario:disabled { opacity: 0.55; cursor: default; }
.rp-secundario { border: 1px solid ${colores.linea}; background: ${colores.superficie}; color: ${colores.tinta}; }
.rp-ancho { width: 100%; }
.rp-primario:focus-visible, .rp-secundario:focus-visible, .rp-ficha:focus-visible, .rp-volver:focus-visible {
  outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.rp-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
.rp-listo-icono { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; background: ${colores.aguaSuave}; }
`;
