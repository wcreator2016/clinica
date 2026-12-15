import { Home, Plus, RotateCw, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import type { Direccion } from '@/api/cliente';
import { type Punto, SelectorUbicacion } from '@/componentes/web/selector-ubicacion';
import { dentroDeZona } from '@/datos/reserva-logica';
import { colores, fuentes, sombrasWeb } from '@/tema/tokens';

/**
 * Paso «¿Dónde te atienden?» de la reserva a domicilio (solo web): elegir una dirección guardada o
 * añadir una nueva con su punto de referencia y la chincheta en el mapa. Sin sesión solo avisa: la
 * dirección se pide después de entrar, porque se guarda en la cuenta.
 */
export function DireccionDomicilio({
  conSesion,
  direcciones,
  errorCarga,
  onReintentar,
  elegida,
  onElegir,
  onAgregar,
  radioKm,
  ciudad,
  centro,
}: {
  conSesion: boolean;
  direcciones: Direccion[] | null;
  /** No se pudieron cargar las direcciones (no es lo mismo que no tener ninguna). */
  errorCarga: boolean;
  onReintentar: () => void;
  elegida: string | null;
  onElegir: (id: string) => void;
  onAgregar: (d: Omit<Direccion, 'id'>) => Promise<string | null>;
  radioKm: number | null;
  ciudad: string | null;
  /** Centro de la zona del profesional: el mapa empieza ahí y la dibuja. */
  centro: Punto | null;
}) {
  const [formulario, setFormulario] = useState(false);
  if (conSesion && errorCarga && direcciones === null) {
    return (
      <div className="dd">
        <style>{CSS}</style>
        <div className="dd-aviso" role="alert">
          <TriangleAlert size={18} color="currentColor" strokeWidth={2.2} />
          <span>No pudimos cargar tus direcciones. Revisa tu conexión e inténtalo de nuevo.</span>
        </div>
        <button type="button" className="dd-mas" onClick={onReintentar}>
          <RotateCw size={16} color="currentColor" strokeWidth={2.4} />
          Reintentar
        </button>
      </div>
    );
  }
  if (!conSesion || direcciones === null) {
    return (
      <div className="dd">
        <style>{CSS}</style>
        <p className="dd-nota">
          {conSesion
            ? 'Cargando tus direcciones…'
            : `Te atiende en tu casa${ciudad ? `, en ${ciudad}` : ''}${radioKm ? ` (hasta ${radioKm} km)` : ''}. Al reservar te pediremos la dirección.`}
        </p>
      </div>
    );
  }
  const mostrarFormulario = formulario || direcciones.length === 0;
  const zona = centro && radioKm ? { ...centro, radioKm } : null;
  const fuera = (d: Direccion) => !dentroDeZona(d, zona);
  const elegidaFuera = direcciones.some((d) => d.id === elegida && fuera(d));

  return (
    <div className="dd">
      <style>{CSS}</style>
      {direcciones.length > 0 ? (
        <div className="dd-lista" role="radiogroup" aria-label="Tus direcciones">
          {direcciones.map((d) => (
            <label key={d.id} className="dd-opcion" data-activa={d.id === elegida || undefined} data-fuera={fuera(d) || undefined}>
              <input type="radio" name="direccion" checked={d.id === elegida} onChange={() => onElegir(d.id)} />
              <Home size={18} color={colores.tinta} strokeWidth={2} />
              <span>
                <b>{d.nombre}</b>
                <small>{d.direccion}</small>
              </span>
              {fuera(d) ? <em className="dd-sello">Fuera de cobertura</em> : null}
            </label>
          ))}
        </div>
      ) : null}
      {elegidaFuera ? (
        <div className="dd-aviso" role="alert">
          <TriangleAlert size={18} color="currentColor" strokeWidth={2.2} />
          <span>
            Esta dirección queda fuera de la zona del profesional{radioKm ? ` (hasta ${radioKm} km${ciudad ? ` en ${ciudad}` : ''})` : ''}.
            Elige otra dirección o <a href="/buscar?casa=1">busca otro profesional a domicilio</a>.
          </span>
        </div>
      ) : null}
      {mostrarFormulario ? (
        <NuevaDireccion
          primera={direcciones.length === 0}
          ciudad={ciudad}
          zona={centro && radioKm ? { centro, radioKm } : null}
          onCancelar={direcciones.length > 0 ? () => setFormulario(false) : undefined}
          onGuardar={async (d) => {
            const error = await onAgregar(d);
            if (!error) setFormulario(false);
            return error;
          }}
        />
      ) : (
        <button type="button" className="dd-mas" onClick={() => setFormulario(true)}>
          <Plus size={16} color="currentColor" strokeWidth={2.4} />
          Otra dirección
        </button>
      )}
      <p className="dd-nota">
        Solo la ve el profesional cuando la cita está confirmada.
        {radioKm ? ` Atiende hasta ${radioKm} km${ciudad ? ` en ${ciudad}` : ''}.` : ''}
      </p>
    </div>
  );
}

function NuevaDireccion({
  primera,
  ciudad,
  zona,
  onGuardar,
  onCancelar,
}: {
  primera: boolean;
  ciudad: string | null;
  zona: { centro: Punto; radioKm: number } | null;
  onGuardar: (d: Omit<Direccion, 'id'>) => Promise<string | null>;
  onCancelar?: () => void;
}) {
  const [nombre, setNombre] = useState(primera ? 'Casa' : '');
  const [direccion, setDireccion] = useState('');
  const [referencia, setReferencia] = useState('');
  const [punto, setPunto] = useState<Punto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (!nombre.trim() || direccion.trim().length < 5 || referencia.trim().length < 3) {
      setError('Completa el nombre, la dirección y un punto de referencia.');
      return;
    }
    if (!punto) {
      setError('Marca tu casa en el mapa: así comprobamos que el profesional llega hasta ella.');
      return;
    }
    setGuardando(true);
    setError(await onGuardar({ nombre, direccion, referencia, ciudad, ...punto }));
    setGuardando(false);
  };

  return (
    <div className="dd-form">
      <b className="dd-form-titulo">{primera ? '¿Dónde te atienden?' : 'Nueva dirección'}</b>
      <label>
        Nombre
        <input value={nombre} maxLength={40} placeholder="Casa, Casa de mamá…" onChange={(e) => setNombre(e.target.value)} />
      </label>
      <label>
        Dirección
        <input
          value={direccion}
          maxLength={200}
          placeholder="Calle, edificio o casa, piso, apartamento"
          onChange={(e) => setDireccion(e.target.value)}
        />
      </label>
      <label>
        Punto de referencia
        <input
          value={referencia}
          maxLength={200}
          placeholder="Frente a la panadería, portón verde…"
          onChange={(e) => setReferencia(e.target.value)}
        />
      </label>
      <SelectorUbicacion valor={punto} onCambiar={setPunto} zona={zona} alto={240} />
      {zona ? <small className="dd-nota">La zona sombreada es hasta donde llega este profesional.</small> : null}
      {error ? (
        <p className="dd-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="dd-acciones">
        <button type="button" className="dd-guardar" disabled={guardando} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : 'Guardar dirección'}
        </button>
        {onCancelar ? (
          <button type="button" className="dd-cancelar" onClick={onCancelar}>
            Cancelar
          </button>
        ) : null}
      </div>
    </div>
  );
}

const CSS = `
.dd { display: grid; gap: 10px; }
.dd-lista { display: grid; gap: 8px; }
.dd-opcion {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; cursor: pointer;
  border: 1.5px solid ${colores.linea}; background: ${colores.superficie};
}
.dd-opcion[data-activa] { border-color: ${colores.tinta}; background: ${colores.aguaSuave}; }
.dd-opcion[data-fuera] { border-style: dashed; }
.dd-opcion[data-fuera][data-activa] { border-color: #B26A00; background: #FFF6E8; }
.dd-sello {
  margin-left: auto; flex-shrink: 0; padding: 3px 8px; border-radius: 999px; background: #FFF1DC; color: #7A4F00;
  font-style: normal; font-family: ${fuentes.semi}; font-size: 12px;
}
.dd-aviso {
  display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 12px; background: #FFF1DC; color: #7A4F00;
  font-family: ${fuentes.media}; font-size: 13.5px; line-height: 1.4;
}
.dd-aviso svg { flex-shrink: 0; margin-top: 1px; }
.dd-aviso a { color: inherit; font-family: ${fuentes.semi}; text-decoration: underline; }
.dd-opcion input { position: absolute; opacity: 0; pointer-events: none; }
.dd-opcion:has(input:focus-visible) { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.dd-opcion span { display: grid; gap: 2px; min-width: 0; }
.dd-opcion b { font-family: ${fuentes.semi}; font-size: 14.5px; color: ${colores.tinta}; }
.dd-opcion small { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dd-mas, .dd-cancelar {
  justify-self: start; display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 14px;
  border-radius: 999px; border: 1px solid ${colores.linea}; background: ${colores.superficie}; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta};
}
.dd-form { display: grid; gap: 10px; padding: 14px; border-radius: 16px; background: ${colores.superficie2}; }
.dd-form-titulo { font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; }
.dd-form label { display: grid; gap: 4px; font-family: ${fuentes.semi}; font-size: 13.5px; color: ${colores.tinta}; }
.dd-form input {
  min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid ${colores.linea};
  background: ${colores.superficie}; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta};
}
.dd-form input:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.dd-acciones { display: flex; gap: 8px; flex-wrap: wrap; }
.dd-guardar {
  min-height: 42px; padding: 0 18px; border-radius: 999px; border: none; cursor: pointer;
  background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 14.5px;
  box-shadow: ${sombrasWeb.brillo};
}
.dd-guardar:disabled { opacity: 0.6; cursor: default; }
.dd-error { margin: 0; font-family: ${fuentes.media}; font-size: 13.5px; color: ${colores.error}; }
.dd-nota { margin: 0; font-family: ${fuentes.media}; font-size: 12.5px; color: ${colores.tenue}; }
`;
