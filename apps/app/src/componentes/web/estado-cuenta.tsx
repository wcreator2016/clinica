import { router } from 'expo-router';
import { BadgeCheck, CircleAlert, CircleCheck, Circle, Hourglass, ShieldOff } from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { type CuentaProfesional, ErrorApi, pedir } from '@/api/cliente';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import { SubirDocumento } from '@/componentes/web/documento-verificacion';
import { fechaCorta, pasosCuenta } from '@/datos/registro-profesional';
import { colores, fuentes } from '@/tema/tokens';

const hoyCaracas = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());

/**
 * Estado de la cuenta del profesional, arriba de su Agenda y sus Horarios: en revisión (con lo que le
 * falta), rechazada (con el motivo y cómo corregirla), suspendida, o aprobada en prueba gratis.
 * Con la cuenta al día y pagada no muestra nada.
 */
/** `recarga`: cuando cambia, vuelve a pedir el estado (p. ej. tras añadir un consultorio o un horario). */
export function EstadoCuenta({ token, enHorarios = false, recarga = '' }: { token: string; enHorarios?: boolean; recarga?: string }) {
  const [cuenta, setCuenta] = useState<CuentaProfesional | null>(null);

  useEffect(() => {
    let vigente = true;
    pedir<CuentaProfesional>('/medico/cuenta', { token }).then(
      (c) => {
        if (vigente) setCuenta(c);
      },
      () => undefined, // Si falla, la Agenda sigue funcionando: el aviso no es imprescindible.
    );
    return () => {
      vigente = false;
    };
  }, [token, recarga]);

  if (!cuenta) return null;
  const c = cuenta;

  if (c.estado === 'aprobado') {
    if (c.visible && c.pruebaHasta && c.pruebaHasta >= hoyCaracas() && !(c.pagadoHasta && c.pagadoHasta >= hoyCaracas())) {
      return (
        <Franja icono={BadgeCheck} tono="agua">
          Tu ficha ya está publicada. Prueba gratis hasta el {fechaCorta(c.pruebaHasta)}.{' '}
          <a href="/planes" onClick={(e) => (e.preventDefault(), router.push('/planes'))}>
            Ver planes
          </a>
        </Franja>
      );
    }
    if (!c.visible) {
      return (
        <Franja icono={CircleAlert} tono="alerta">
          Tu suscripción no está vigente: tu ficha no aparece en el directorio.{' '}
          <a href="/planes" onClick={(e) => (e.preventDefault(), router.push('/planes'))}>
            Ver planes
          </a>
        </Franja>
      );
    }
    return null;
  }

  if (c.estado === 'suspendido') {
    return (
      <section className="ec ec-alerta" aria-labelledby="ec-titulo">
        <style>{CSS}</style>
        <Cabeza icono={ShieldOff} titulo="Tu cuenta está suspendida" />
        <p className="ec-texto">
          Tu ficha no aparece en el directorio y no recibes citas nuevas. Las que ya tenías reservadas se mantienen.
        </p>
        {c.motivo ? <p className="ec-motivo">Motivo: {c.motivo}</p> : null}
        <div>
          <button type="button" className="ec-secundario" onClick={() => abrirAsistente('profesional')}>
            Escribir al equipo de Sanu
          </button>
        </div>
      </section>
    );
  }

  const rechazado = c.estado === 'rechazado';
  const pasos = pasosCuenta(c);
  return (
    <section className={rechazado ? 'ec ec-alerta' : 'ec'} aria-labelledby="ec-titulo">
      <style>{CSS}</style>
      <Cabeza
        icono={rechazado ? CircleAlert : Hourglass}
        titulo={rechazado ? 'Necesitamos revisar tu registro' : c.documento ? 'Tu registro está en revisión' : 'Completa tu registro'}
      />
      <p className="ec-texto">
        {rechazado
          ? 'No pudimos aprobar tu registro tal como está. Corrige lo que te indicamos y lo revisaremos de nuevo.'
          : c.documento
            ? 'Te avisaremos en tu bandeja en cuanto lo revisemos. Tu ficha aún no aparece en el directorio.'
            : 'Sube la foto de tu carnet o de tu título para que el equipo de Sanu pueda verificar tu número de registro.'}
      </p>
      {rechazado && c.motivo ? <p className="ec-motivo">Motivo: {c.motivo}</p> : null}

      <ul className="ec-pasos">
        {pasos.map((p) => (
          <li key={p.clave} className={p.hecho ? 'ec-hecho' : undefined}>
            {p.hecho ? (
              <CircleCheck size={18} color={colores.aguaTexto} strokeWidth={2.4} />
            ) : (
              <Circle size={18} color={colores.lineaFuerte} strokeWidth={2.4} />
            )}
            {p.texto}
            {!p.hecho && p.clave !== 'documento' && !enHorarios ? (
              <a href="/horarios" onClick={(e) => (e.preventDefault(), router.push('/horarios'))}>
                Prepararlo
              </a>
            ) : null}
          </li>
        ))}
      </ul>

      {!c.documento || rechazado ? <SubirDocumento token={token} yaSubido={c.documento} onSubido={setCuenta} /> : null}
      {rechazado ? <CorregirRegistro token={token} cuenta={c} onGuardado={setCuenta} /> : null}
    </section>
  );
}

function Cabeza({ icono: Icono, titulo }: { icono: typeof Hourglass; titulo: string }) {
  return (
    <div className="ec-cabeza">
      <span className="ec-icono" aria-hidden>
        <Icono size={20} color={colores.tinta} strokeWidth={2} />
      </span>
      <h2 id="ec-titulo">{titulo}</h2>
    </div>
  );
}

function Franja({ icono: Icono, tono, children }: { icono: typeof Hourglass; tono: 'agua' | 'alerta'; children: ReactNode }) {
  return (
    <div className={`ec-franja ec-franja-${tono}`} role="status">
      <style>{CSS}</style>
      <Icono size={18} color={colores.tinta} strokeWidth={2.2} />
      <span>{children}</span>
    </div>
  );
}

function CorregirRegistro({
  token,
  cuenta,
  onGuardado,
}: {
  token: string;
  cuenta: CuentaProfesional;
  onGuardado: (c: CuentaProfesional) => void;
}) {
  const [cedula, setCedula] = useState(cuenta.cedula ?? '');
  const [matricula, setMatricula] = useState(cuenta.matricula ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      onGuardado(await pedir<CuentaProfesional>('/medico/verificacion', { metodo: 'PUT', token, cuerpo: { cedula, matricula } }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="ec-corregir">
      <label className="ec-campo">
        Cédula
        <input value={cedula} onChange={(e) => setCedula(e.target.value)} maxLength={14} />
      </label>
      <label className="ec-campo">
        Número de registro
        <input value={matricula} onChange={(e) => setMatricula(e.target.value)} maxLength={40} />
      </label>
      <button type="button" className="ec-secundario" disabled={guardando} onClick={() => void guardar()}>
        {guardando ? 'Enviando…' : 'Corregir y enviar a revisión'}
      </button>
      {error ? (
        <p className="ec-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const CSS = `
.ec { margin: 0 0 20px; padding: 22px; border-radius: 24px; background: ${colores.superficie}; border: 1.5px solid ${colores.aguaBorde};
  display: grid; gap: 14px; }
.ec-alerta { border-color: #E8B4AA; background: #FDF6F4; }
.ec-cabeza { display: flex; align-items: center; gap: 12px; }
.ec-icono { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; background: ${colores.aguaSuave}; flex-shrink: 0; }
.ec-alerta .ec-icono { background: #F6DAD5; }
.ec-cabeza h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 20px; color: ${colores.tinta}; }
.ec-texto { margin: 0; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tinta2}; max-width: 720px; }
.ec-motivo { margin: 0; padding: 12px 14px; border-radius: 14px; background: ${colores.superficie}; border: 1px solid #E8B4AA;
  font-family: ${fuentes.semi}; font-size: 15px; color: #9B2C1F; }
.ec-pasos { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 20px; }
.ec-pasos li { display: inline-flex; align-items: center; gap: 8px; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.ec-pasos li.ec-hecho { color: ${colores.tenue}; text-decoration: line-through; text-decoration-color: ${colores.lineaFuerte}; }
.ec-pasos a, .ec-franja a { font-family: ${fuentes.semi}; color: ${colores.tinta}; }
.ec-corregir { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
.ec-campo { display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.ec-campo input { min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid ${colores.lineaFuerte};
  background: ${colores.superficie}; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; }
.ec-secundario { min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid ${colores.lineaFuerte};
  background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; cursor: pointer; }
.ec-secundario:disabled { opacity: 0.6; cursor: default; }
.ec-secundario:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.ec-error { margin: 0; width: 100%; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
.ec-franja { margin: 0 0 20px; padding: 12px 16px; border-radius: 16px; display: flex; align-items: center; gap: 10px;
  font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta}; }
.ec-franja-agua { background: ${colores.aguaSuave}; }
.ec-franja-alerta { background: #FBE6BF; }
`;
