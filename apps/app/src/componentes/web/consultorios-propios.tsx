import { Building2, Hospital, MapPin, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { type ConsultorioPropio, ErrorApi, type InvitacionSede, pedir } from '@/api/cliente';
import { type Punto, SelectorUbicacion } from '@/componentes/web/selector-ubicacion';
import { colores, fuentes, sombrasWeb } from '@/tema/tokens';

/**
 * «Mis consultorios» en Horarios (solo web): el profesional añade los lugares donde atiende, con la
 * chincheta en el mapa y el precio de la consulta. Cada uno aparece luego en sus horarios.
 */
export function ConsultoriosPropios({ token, onCambio }: { token: string; onCambio: () => void }) {
  const [lista, setLista] = useState<ConsultorioPropio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | 'nuevo' | null>(null);
  const [invitaciones, setInvitaciones] = useState<InvitacionSede[]>([]);

  useEffect(() => {
    let vigente = true;
    pedir<InvitacionSede[]>('/medico/invitaciones', { token }).then(
      (r) => {
        if (vigente) setInvitaciones(r);
      },
      () => undefined,
    );
    pedir<ConsultorioPropio[]>('/medico/consultorios', { token }).then(
      (r) => {
        if (vigente) setLista(r);
      },
      (e: unknown) => {
        if (vigente) setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus consultorios.');
      },
    );
    return () => {
      vigente = false;
    };
  }, [token]);

  if (error) return <p className="cp-error">{error}</p>;
  if (!lista) return null;

  const guardado = (r: ConsultorioPropio[]) => {
    setLista(r);
    setEditando(null);
    onCambio();
  };

  const respondida = async (r: InvitacionSede[], acepto: boolean) => {
    setInvitaciones(r);
    if (acepto) guardado(await pedir<ConsultorioPropio[]>('/medico/consultorios', { token }));
  };

  return (
    <section className="cp" aria-labelledby="cp-titulo">
      <style>{CSS}</style>
      <div className="cp-cabeza">
        <span className="cp-icono" aria-hidden>
          <Hospital size={20} color={colores.tinta} strokeWidth={2} />
        </span>
        <div className="cp-texto">
          <h2 id="cp-titulo">Mis consultorios</h2>
          <p>
            {lista.length === 0
              ? 'Añade dónde atiendes: el nombre, la dirección y la chincheta en el mapa para que tus pacientes lleguen.'
              : `${lista.filter((c) => c.activo).length} de ${lista.length} activos. Ponles horario más abajo.`}
          </p>
        </div>
        {editando === null ? (
          <button type="button" className="cp-boton" onClick={() => setEditando('nuevo')}>
            <Plus size={16} color={colores.tinta} strokeWidth={2.4} />
            Añadir consultorio
          </button>
        ) : null}
      </div>

      {invitaciones.length > 0 ? (
        <ul className="cp-lista" aria-label="Invitaciones de clínicas">
          {invitaciones.map((i) => (
            <Invitacion key={i.id} token={token} invitacion={i} onRespondida={respondida} />
          ))}
        </ul>
      ) : null}

      {lista.length > 0 ? (
        <ul className="cp-lista">
          {lista.map((c) =>
            editando === c.medicoConsultorioId ? (
              <li key={c.medicoConsultorioId}>
                <Formulario token={token} actual={c} onCancelar={() => setEditando(null)} onGuardado={guardado} />
              </li>
            ) : (
              <li key={c.medicoConsultorioId} className={c.activo ? 'cp-fila' : 'cp-fila cp-inactivo'}>
                {c.clinica ? (
                  <Building2 size={18} color={colores.tenue} strokeWidth={2.2} />
                ) : (
                  <MapPin size={18} color={colores.tenue} strokeWidth={2.2} />
                )}
                <span className="cp-datos">
                  <strong>{c.clinica ? `${c.nombre} · ${c.clinica}` : c.nombre}</strong>
                  <span>
                    {c.direccion}
                    {c.ciudad ? `, ${c.ciudad}` : ''}
                    {' · '}
                    {c.precioUsd ? `${c.precioUsd} USD` : 'Consultar precio'}
                    {c.quitado ? ' · La clínica te quitó de esta sede' : c.activo ? '' : ' · Pausado'}
                  </span>
                </span>
                {editando === null && !c.quitado ? (
                  <button type="button" className="cp-boton" onClick={() => setEditando(c.medicoConsultorioId)}>
                    Cambiar
                  </button>
                ) : null}
              </li>
            ),
          )}
        </ul>
      ) : null}

      {editando === 'nuevo' ? <Formulario token={token} actual={null} onCancelar={() => setEditando(null)} onGuardado={guardado} /> : null}
    </section>
  );
}

/** Una clínica te invita a atender en su sede: al aceptar, la sede pasa a ser uno de tus consultorios. */
function Invitacion({
  token,
  invitacion: i,
  onRespondida,
}: {
  token: string;
  invitacion: InvitacionSede;
  onRespondida: (r: InvitacionSede[], acepto: boolean) => Promise<void>;
}) {
  const [enviando, setEnviando] = useState<'aceptar' | 'rechazar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const responder = async (accion: 'aceptar' | 'rechazar') => {
    setEnviando(accion);
    setError(null);
    try {
      await onRespondida(await pedir<InvitacionSede[]>(`/medico/invitaciones/${i.id}/${accion}`, { metodo: 'POST', token }), accion === 'aceptar');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos responder. Inténtalo de nuevo.');
      setEnviando(null);
    }
  };
  return (
    <li className="cp-fila cp-invitacion">
      <Building2 size={18} color={colores.aguaTexto} strokeWidth={2.2} />
      <span className="cp-datos">
        <strong>{i.clinica} te invita a atender en su sede</strong>
        <span>
          {i.sede}: {i.direccion}
          {i.ciudad ? `, ${i.ciudad}` : ''}. Al aceptar, aparece en tus consultorios para que le pongas horario.
        </span>
        {error ? (
          <span className="cp-error" role="alert">
            {error}
          </span>
        ) : null}
      </span>
      <span className="cp-acciones">
        <button type="button" className="cp-guardar" disabled={enviando !== null} onClick={() => void responder('aceptar')}>
          {enviando === 'aceptar' ? 'Aceptando…' : 'Aceptar'}
        </button>
        <button type="button" className="cp-boton" disabled={enviando !== null} onClick={() => void responder('rechazar')}>
          {enviando === 'rechazar' ? 'Rechazando…' : 'Rechazar'}
        </button>
      </span>
    </li>
  );
}

function Formulario({
  token,
  actual,
  onCancelar,
  onGuardado,
}: {
  token: string;
  actual: ConsultorioPropio | null;
  onCancelar: () => void;
  onGuardado: (r: ConsultorioPropio[]) => void;
}) {
  const [nombre, setNombre] = useState(actual?.nombre ?? '');
  const [direccion, setDireccion] = useState(actual?.direccion ?? '');
  const [ciudad, setCiudad] = useState(actual?.ciudad ?? '');
  const [punto, setPunto] = useState<Punto | null>(actual ? { lat: actual.lat, lng: actual.lng } : null);
  const [precio, setPrecio] = useState(actual?.precioUsd ? String(actual.precioUsd) : '');
  const [activo, setActivo] = useState(actual?.activo ?? true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const fijo = actual?.compartido ?? false;

  const guardar = async () => {
    if (nombre.trim().length < 2) return setError('Escribe el nombre del consultorio.');
    if (direccion.trim().length < 5) return setError('Escribe la dirección.');
    if (ciudad.trim().length < 2) return setError('Escribe la ciudad.');
    if (!punto) return setError('Marca en el mapa dónde está el consultorio.');
    const precioUsd = precio.trim() ? Number(precio.replace(',', '.')) : null;
    if (precioUsd !== null && !(precioUsd > 0)) return setError('El precio debe ser un número mayor que cero, o déjalo vacío.');
    setGuardando(true);
    setError(null);
    const cuerpo = { nombre: nombre.trim(), direccion: direccion.trim(), ciudad: ciudad.trim(), ...punto, precioUsd };
    try {
      onGuardado(
        actual
          ? await pedir<ConsultorioPropio[]>(`/medico/consultorios/${actual.medicoConsultorioId}`, {
              metodo: 'PUT',
              token,
              cuerpo: { ...cuerpo, activo },
            })
          : await pedir<ConsultorioPropio[]>('/medico/consultorios', { metodo: 'POST', token, cuerpo }),
      );
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="cp-form">
      {fijo ? (
        <p className="cp-pista">
          Compartes este lugar con otros profesionales: su nombre y su dirección los corrige el equipo de Sanu. Aquí cambias tu precio y si
          atiendes en él.
        </p>
      ) : null}
      <label className="cp-campo">
        Nombre del consultorio
        <input value={nombre} maxLength={120} disabled={fijo} placeholder="Por ejemplo: Centro Médico La Esperanza, consultorio 12" onChange={(e) => setNombre(e.target.value)} />
      </label>
      <label className="cp-campo">
        Dirección
        <input value={direccion} maxLength={300} disabled={fijo} placeholder="Avenida, edificio, piso…" onChange={(e) => setDireccion(e.target.value)} />
      </label>
      <label className="cp-campo">
        Ciudad
        <input value={ciudad} maxLength={80} disabled={fijo} placeholder="Por ejemplo: Valencia" onChange={(e) => setCiudad(e.target.value)} />
      </label>
      {fijo ? null : (
        <div className="cp-campo">
          Ubicación en el mapa
          <SelectorUbicacion valor={punto} onCambiar={setPunto} alto={300} />
        </div>
      )}
      <label className="cp-campo">
        <span>
          Precio de la consulta en USD <i>(opcional)</i>
        </span>
        <input value={precio} inputMode="decimal" placeholder="Vacío = «Consultar precio»" onChange={(e) => setPrecio(e.target.value)} />
      </label>
      {actual ? (
        <label className="cp-interruptor">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
          Atiendo aquí (si lo pausas, no se ofrecen horas nuevas; las citas reservadas se mantienen)
        </label>
      ) : null}
      {error ? (
        <p className="cp-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="cp-acciones">
        <button type="button" className="cp-guardar" disabled={guardando} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : actual ? 'Guardar cambios' : 'Añadir consultorio'}
        </button>
        <button type="button" className="cp-boton" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

const CSS = `
.cp { margin: 0 0 20px; padding: 20px; border-radius: 24px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; display: grid; gap: 16px; }
.cp-cabeza { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.cp-icono { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: ${colores.aguaSuave}; flex-shrink: 0; }
.cp-texto { flex: 1; min-width: 220px; }
.cp-texto h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 18px; color: ${colores.tinta}; }
.cp-texto p { margin: 2px 0 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.cp-boton {
  display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 16px; border-radius: 999px;
  border: 1px solid ${colores.linea}; background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 14px;
  color: ${colores.tinta}; cursor: pointer; flex-shrink: 0;
}
.cp-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.cp-fila { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 16px; background: ${colores.superficie2}; }
.cp-inactivo { opacity: 0.65; }
.cp-invitacion { background: ${colores.aguaSuave}; border: 1px solid ${colores.aguaBorde}; flex-wrap: wrap; }
.cp-datos { flex: 1; min-width: 0; display: grid; gap: 2px; }
.cp-datos strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta}; }
.cp-datos span { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; overflow-wrap: anywhere; }
.cp-form { display: grid; gap: 14px; max-width: 640px; }
.cp-campo { display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.cp-campo i { font-style: normal; font-family: ${fuentes.media}; color: ${colores.tenue}; }
.cp-campo input {
  min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta};
}
.cp-campo input:disabled { background: ${colores.superficie2}; color: ${colores.tenue}; }
.cp-campo input:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.cp-interruptor { display: flex; align-items: flex-start; gap: 10px; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta}; cursor: pointer; }
.cp-interruptor input { width: 20px; height: 20px; margin: 0; accent-color: ${colores.tinta}; flex-shrink: 0; }
.cp-pista { margin: 0; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.cp-acciones { display: flex; gap: 8px; flex-wrap: wrap; }
.cp-guardar {
  min-height: 44px; padding: 0 22px; border-radius: 999px; border: none; cursor: pointer;
  background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 15px;
  box-shadow: ${sombrasWeb.brillo};
}
.cp-guardar:disabled { opacity: 0.6; cursor: default; }
.cp-boton:focus-visible, .cp-guardar:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.cp-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
`;
