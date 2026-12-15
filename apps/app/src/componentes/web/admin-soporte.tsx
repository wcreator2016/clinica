import { router } from 'expo-router';
import { CircleCheck, Mail, MessageSquareText, Send } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ErrorApi, pedir } from '@/api/cliente';
import { colores, fuentes, sombrasWeb } from '@/tema/tokens';

const mensajeDe = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.message : porDefecto);
const fecha = new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Abre la conversación de soporte con esa persona en la Bandeja del equipo. */
export function BotonEscribir({ usuarioId }: { usuarioId: string }) {
  return (
    <button type="button" className="sp-escribir" onClick={() => router.push({ pathname: '/avisos', params: { con: usuarioId } })}>
      <style>{CSS_BOTON}</style>
      <MessageSquareText size={14} color="currentColor" strokeWidth={2.2} />
      Escribirle
    </button>
  );
}

const CSS_BOTON = `
.sp-escribir { display: flex; width: fit-content; align-items: center; gap: 6px; margin-top: 6px; padding: 4px 10px; border-radius: 999px;
  border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie}; color: ${colores.tinta}; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 13px; }
.sp-escribir:hover { background: ${colores.superficie2}; }
.sp-escribir:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
`;

// ---------------------------------------------------------------------------
// Avisos generales
// ---------------------------------------------------------------------------

type Destino = 'pacientes' | 'profesionales' | 'negocios' | 'todos';
const DESTINOS: { id: Destino; texto: string }[] = [
  { id: 'pacientes', texto: 'Pacientes' },
  { id: 'profesionales', texto: 'Profesionales' },
  { id: 'negocios', texto: 'Negocios aprobados' },
  { id: 'todos', texto: 'Todos' },
];
const NOMBRE_DESTINO = Object.fromEntries(DESTINOS.map((d) => [d.id, d.texto])) as Record<Destino, string>;

interface Comunicado {
  id: string;
  destino: Destino;
  ciudad: string | null;
  titulo: string;
  cuerpo: string;
  enviados: number;
  autor: string | null;
  creadoEn: string;
}

/**
 * Aviso a un grupo: se elige a quién y dónde, se ve a cuántas personas llega y se confirma con esa cifra.
 * Si la cifra cambió mientras tanto, la API lo rechaza y se vuelve a confirmar.
 */
export function AvisosGenerales({ token }: { token: string }) {
  const [destino, setDestino] = useState<Destino>('profesionales');
  const [ciudad, setCiudad] = useState('');
  const [titulo, setTitulo] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [alcance, setAlcance] = useState<number | null>(null);
  const [ciudades, setCiudades] = useState<string[]>([]);
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [historial, setHistorial] = useState<Comunicado[] | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    pedir<Comunicado[]>('/admin/comunicados', { token }).then(
      (r) => vigente && setHistorial(r),
      () => vigente && setHistorial([]),
    );
    return () => {
      vigente = false;
    };
  }, [token, version]);

  // Cuántos lo recibirían, cada vez que cambia el grupo o la ciudad (con una pausa al escribir).
  useEffect(() => {
    let vigente = true;
    const t = setTimeout(() => {
      const consulta = new URLSearchParams({ destino, ...(ciudad ? { ciudad } : {}) });
      pedir<{ personas: number; ciudades: string[] }>(`/admin/comunicados/alcance?${consulta}`, { token }).then(
        (r) => {
          if (!vigente) return;
          setAlcance(r.personas);
          setCiudades(r.ciudades);
        },
        () => vigente && setAlcance(null),
      );
    }, 150);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [token, destino, ciudad]);

  const listo = titulo.trim().length >= 4 && cuerpo.trim().length >= 10 && (alcance ?? 0) > 0;

  const enviar = async () => {
    if (alcance === null) return;
    setEnviando(true);
    setError(null);
    try {
      const r = await pedir<{ enviados: number }>('/admin/comunicados', {
        metodo: 'POST',
        token,
        cuerpo: { destino, ciudad: ciudad || undefined, titulo, cuerpo, esperados: alcance },
      });
      setHecho(`Enviado a ${r.enviados.toLocaleString('es-VE')} ${r.enviados === 1 ? 'persona' : 'personas'}.`);
      setTitulo('');
      setCuerpo('');
      setConfirmando(false);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(mensajeDe(e, 'No pudimos enviar el aviso. Inténtalo de nuevo.'));
      if (e instanceof ErrorApi && e.codigo === 'alcance_cambio') setConfirmando(false);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="sp">
      <style>{CSS}</style>
      <section className="sp-tarjeta" aria-labelledby="sp-nuevo">
        <h2 id="sp-nuevo">Nuevo aviso</h2>
        <div className="sp-fila">
          <label>
            Para
            <select value={destino} onChange={(e) => { setDestino(e.target.value as Destino); setConfirmando(false); }}>
              {DESTINOS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.texto}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ciudad
            <select value={ciudad} onChange={(e) => { setCiudad(e.target.value); setConfirmando(false); }}>
              <option value="">Todo el país</option>
              {ciudades.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Título
          <input value={titulo} maxLength={80} placeholder="Por ejemplo: Nuevo horario de atención" onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <label>
          Aviso
          <textarea value={cuerpo} maxLength={600} rows={4} onChange={(e) => setCuerpo(e.target.value)} />
          <span className="sp-cuenta">{cuerpo.length}/600</span>
        </label>
        <p className="sp-alcance" aria-live="polite">
          {alcance === null
            ? 'Calculando a cuántas personas llega…'
            : alcance === 0
              ? 'Nadie recibiría este aviso: revisa el grupo y la ciudad.'
              : `Llega a ${alcance.toLocaleString('es-VE')} ${alcance === 1 ? 'persona' : 'personas'} (${NOMBRE_DESTINO[destino].toLowerCase()}${ciudad ? ` en ${ciudad}` : ', todo el país'}).`}
          {ciudad && (destino === 'pacientes' || destino === 'todos')
            ? ' De los pacientes, solo cuentan los que indicaron su ciudad en su perfil.'
            : null}
        </p>
        {error ? (
          <p className="sp-error" role="alert">
            {error}
          </p>
        ) : null}
        {hecho ? (
          <p className="sp-hecho" role="status">
            <CircleCheck size={16} color="currentColor" strokeWidth={2.4} />
            {hecho}
          </p>
        ) : null}
        <div className="sp-acciones">
          {confirmando ? (
            <>
              <button type="button" className="sp-primario" disabled={enviando} onClick={() => void enviar()}>
                <Send size={16} color="currentColor" strokeWidth={2.2} />
                {enviando ? 'Enviando…' : `Sí, enviar a ${(alcance ?? 0).toLocaleString('es-VE')}`}
              </button>
              <button type="button" className="sp-secundario" disabled={enviando} onClick={() => setConfirmando(false)}>
                Volver
              </button>
            </>
          ) : (
            <button type="button" className="sp-primario" disabled={!listo} onClick={() => { setHecho(null); setError(null); setConfirmando(true); }}>
              Revisar y enviar
            </button>
          )}
        </div>
        {confirmando ? <p className="sp-nota">Un aviso enviado no se puede retirar.</p> : null}
      </section>

      <section className="sp-tarjeta" aria-labelledby="sp-enviados">
        <h2 id="sp-enviados">Enviados</h2>
        {historial === null ? (
          <p className="sp-vacio">Cargando…</p>
        ) : historial.length === 0 ? (
          <p className="sp-vacio">Aún no se ha enviado ningún aviso general.</p>
        ) : (
          <ul className="sp-lista">
            {historial.map((c) => (
              <li key={c.id}>
                <strong>{c.titulo}</strong>
                <p>{c.cuerpo}</p>
                <small>
                  {NOMBRE_DESTINO[c.destino]} · {c.ciudad ?? 'todo el país'} · {c.enviados.toLocaleString('es-VE')} personas ·{' '}
                  {fecha.format(new Date(c.creadoEn))}
                  {c.autor ? ` · ${c.autor}` : ''}
                </small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formularios de gente sin cuenta (se responden por correo)
// ---------------------------------------------------------------------------

interface Contacto {
  id: string;
  motivo: 'general' | 'profesional' | 'problema';
  nombre: string;
  correo: string;
  mensaje: string;
  atendidoEn: string | null;
  creadoEn: string;
}
const MOTIVO: Record<Contacto['motivo'], string> = {
  general: 'Consulta general',
  profesional: 'Profesional o negocio',
  problema: 'Problema con la app',
};

/** Lo que escribieron por el asistente personas sin cuenta: se responde por correo y se marca atendido. */
export function FormulariosSinCuenta({ token, alCambiar }: { token: string; alCambiar?: (pendientes: number) => void }) {
  const [lista, setLista] = useState<Contacto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    pedir<Contacto[]>('/admin/contactos', { token }).then(
      (r) => {
        if (!vigente) return;
        setLista(r);
        setError(null);
        alCambiar?.(r.filter((c) => !c.atendidoEn).length);
      },
      (e) => vigente && setError(mensajeDe(e, 'No pudimos cargar los formularios.')),
    );
    return () => {
      vigente = false;
    };
  }, [token, alCambiar, version]);

  const atender = async (id: string) => {
    try {
      await pedir(`/admin/contactos/${id}/atendido`, { metodo: 'POST', token });
      setVersion((v) => v + 1);
    } catch (e) {
      setError(mensajeDe(e, 'No pudimos marcarlo. Inténtalo de nuevo.'));
    }
  };

  return (
    <div className="sp">
      <style>{CSS}</style>
      <p className="sp-intro">
        Mensajes del asistente de personas sin cuenta. Respóndelos por correo y márcalos como atendidos. Los de quien tiene cuenta llegan a
        Mensajes, en su conversación con el equipo.
      </p>
      {error ? (
        <p className="sp-error" role="alert">
          {error}
        </p>
      ) : null}
      {lista === null ? (
        error ? null : <p className="sp-vacio">Cargando…</p>
      ) : lista.length === 0 ? (
        <p className="sp-vacio">No hay formularios de personas sin cuenta.</p>
      ) : (
        <ul className="sp-formularios">
          {lista.map((c) => (
            <li key={c.id} className="sp-tarjeta" data-atendido={c.atendidoEn ? '' : undefined}>
              <div className="sp-cabeza">
                <strong>{c.nombre}</strong>
                <span className="sp-motivo">{MOTIVO[c.motivo]}</span>
                <small>{fecha.format(new Date(c.creadoEn))}</small>
              </div>
              <p className="sp-mensaje">{c.mensaje}</p>
              <div className="sp-acciones">
                <a className="sp-secundario sp-correo" href={`mailto:${c.correo}?subject=${encodeURIComponent('Tu mensaje a Sanu')}`}>
                  <Mail size={15} color="currentColor" strokeWidth={2.2} />
                  {c.correo}
                </a>
                {c.atendidoEn ? (
                  <span className="sp-hecho">
                    <CircleCheck size={16} color="currentColor" strokeWidth={2.4} />
                    Atendido
                  </span>
                ) : (
                  <button type="button" className="sp-primario" onClick={() => void atender(c.id)}>
                    Marcar como atendido
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const CSS = `
.sp { display: grid; gap: 16px; }
.sp-tarjeta { display: grid; gap: 12px; padding: 20px; border-radius: 22px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: ${sombrasWeb.tarjeta}; }
.sp-tarjeta h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 18px; color: ${colores.tinta}; }
.sp label { position: relative; display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 13.5px; color: ${colores.tinta2}; }
.sp input, .sp select, .sp textarea { box-sizing: border-box; width: 100%; min-height: 46px; padding: 10px 12px; border-radius: 12px; border: 1px solid ${colores.lineaFuerte};
  background: ${colores.superficie}; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; }
.sp input, .sp select { height: 46px; }
.sp textarea { resize: vertical; line-height: 1.45; padding-bottom: 26px; }
.sp input:focus-visible, .sp select:focus-visible, .sp textarea:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 1px; }
.sp-fila { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.sp-cuenta { position: absolute; right: 10px; bottom: 8px; font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tenue}; }
.sp-alcance, .sp-intro, .sp-vacio, .sp-nota { margin: 0; font-family: ${fuentes.media}; font-size: 14.5px; line-height: 1.5; color: ${colores.tinta2}; }
.sp-nota { font-size: 13px; color: ${colores.tenue}; }
.sp-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
.sp-hecho { display: inline-flex; align-items: center; gap: 6px; margin: 0; font-family: ${fuentes.semi}; font-size: 14px; color: #1D6B3A; }
.sp-acciones { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.sp-lista, .sp-formularios { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.sp-lista li { display: grid; gap: 4px; padding-bottom: 10px; border-bottom: 1px solid ${colores.linea}; }
.sp-lista strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta}; }
.sp-lista p, .sp-mensaje { margin: 0; font-family: ${fuentes.media}; font-size: 14.5px; line-height: 1.5; color: ${colores.tinta}; white-space: pre-wrap; }
.sp-lista small, .sp-cabeza small { font-family: ${fuentes.media}; font-size: 12.5px; color: ${colores.tenue}; }
.sp-cabeza { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px; }
.sp-cabeza strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.sp-motivo { padding: 2px 10px; border-radius: 999px; background: ${colores.superficie2}; font-family: ${fuentes.semi}; font-size: 12.5px; color: ${colores.tinta2}; }
.sp-formularios .sp-tarjeta[data-atendido] { opacity: 0.7; }
.sp-correo { text-decoration: none; overflow-wrap: anywhere; }
/* Botones propios: este componente también vive en la Bandeja, fuera de la página del panel. */
.sp-primario, .sp-secundario { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 18px; border-radius: 999px;
  cursor: pointer; font-family: ${fuentes.semi}; font-size: 14.5px; }
.sp-primario { border: none; background: ${colores.relleno}; color: ${colores.sobreTinta}; box-shadow: ${sombrasWeb.brillo}; }
.sp-secundario { border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie}; color: ${colores.tinta}; }
.sp-primario:disabled, .sp-secundario:disabled { opacity: 0.5; cursor: default; }
.sp-primario:focus-visible, .sp-secundario:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
`;
