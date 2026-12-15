import { Home } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ErrorApi, pedir } from '@/api/cliente';
import { type Punto, SelectorUbicacion } from '@/componentes/web/selector-ubicacion';
import { colores, fuentes, sombrasWeb } from '@/tema/tokens';

interface Zona {
  medicoConsultorioId: string;
  activo: boolean;
  ciudad: string | null;
  estadoRegion: string | null;
  lat: number;
  lng: number;
  radioKm: number;
  margenMinutos: number;
  precioUsd: number | null;
}

interface RespuestaZona {
  zona: Zona | null;
  radiosKm: number[];
  margenesMinutos: number[];
}

/**
 * «Atención a domicilio» en Horarios (solo web): el profesional marca el centro de su zona en el
 * mapa, hasta cuántos km llega, el margen de traslado tras cada visita y el precio. Al guardarla por
 * primera vez aparece «A domicilio» entre sus consultorios, para ponerle horario como a los demás.
 */
export function ZonaDomicilio({ token, onGuardada }: { token: string; onGuardada: () => void }) {
  const [datos, setDatos] = useState<RespuestaZona | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    let vigente = true;
    pedir<RespuestaZona>('/medico/domicilio', { token }).then(
      (r) => {
        if (vigente) setDatos(r);
      },
      (e: unknown) => {
        if (vigente) setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tu atención a domicilio.');
      },
    );
    return () => {
      vigente = false;
    };
  }, [token]);

  if (error) return <p className="zd-error">{error}</p>;
  if (!datos) return null;
  const zona = datos.zona;

  return (
    <section className="zd" aria-labelledby="zd-titulo">
      <style>{CSS}</style>
      <div className="zd-cabeza">
        <span className="zd-icono" aria-hidden>
          <Home size={20} color={colores.tinta} strokeWidth={2} />
        </span>
        <div className="zd-texto">
          <h2 id="zd-titulo">Atención a domicilio</h2>
          <p>
            {zona
              ? zona.activo
                ? `Activa: ${zona.ciudad ?? ''}, hasta ${zona.radioKm} km, con ${zona.margenMinutos} min de traslado entre visitas.`
                : 'Pausada: no se ofrecen horas a domicilio.'
              : 'Atiende en casa de tus pacientes: marca tu zona y luego ponle horario como a un consultorio.'}
          </p>
        </div>
        {abierta ? null : (
          <button type="button" className="zd-boton" onClick={() => setAbierta(true)}>
            {zona ? 'Cambiar' : 'Configurar'}
          </button>
        )}
      </div>
      {abierta ? (
        <Formulario
          token={token}
          datos={datos}
          onCancelar={() => setAbierta(false)}
          onGuardada={(r) => {
            setDatos(r);
            setAbierta(false);
            onGuardada();
          }}
        />
      ) : null}
    </section>
  );
}

function Formulario({
  token,
  datos,
  onCancelar,
  onGuardada,
}: {
  token: string;
  datos: RespuestaZona;
  onCancelar: () => void;
  onGuardada: (r: RespuestaZona) => void;
}) {
  const z = datos.zona;
  const [activo, setActivo] = useState(z?.activo ?? true);
  const [ciudad, setCiudad] = useState(z?.ciudad ?? '');
  const [centro, setCentro] = useState<Punto | null>(z ? { lat: z.lat, lng: z.lng } : null);
  const [radioKm, setRadio] = useState(z?.radioKm ?? 10);
  const [margen, setMargen] = useState(z?.margenMinutos ?? 30);
  const [precio, setPrecio] = useState(z?.precioUsd ? String(z.precioUsd) : '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (ciudad.trim().length < 2) return setError('Escribe la ciudad donde atiendes.');
    if (!centro) return setError('Marca en el mapa el centro de tu zona.');
    const precioUsd = precio.trim() ? Number(precio.replace(',', '.')) : null;
    if (precioUsd !== null && !(precioUsd > 0)) return setError('El precio debe ser un número mayor que cero, o déjalo vacío.');
    setGuardando(true);
    setError(null);
    try {
      const r = await pedir<RespuestaZona>('/medico/domicilio', {
        metodo: 'PUT',
        token,
        cuerpo: { activo, ciudad: ciudad.trim(), ...centro, radioKm, margenMinutos: margen, precioUsd },
      });
      onGuardada(r);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="zd-form">
      <label className="zd-interruptor">
        <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
        Ofrecer atención a domicilio
      </label>
      <label className="zd-campo">
        Ciudad
        <input value={ciudad} maxLength={80} placeholder="Por ejemplo: Caracas" onChange={(e) => setCiudad(e.target.value)} />
      </label>
      <div className="zd-campo">
        Centro de tu zona
        <SelectorUbicacion valor={centro} onCambiar={setCentro} radioKm={radioKm} alto={300} />
      </div>
      <div className="zd-campo">
        Hasta dónde llegas
        <div className="zd-fichas" role="radiogroup" aria-label="Radio de la zona">
          {datos.radiosKm.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={r === radioKm} className="zd-ficha" onClick={() => setRadio(r)}>
              {r} km
            </button>
          ))}
        </div>
      </div>
      <div className="zd-campo">
        Tiempo de traslado entre visitas
        <div className="zd-fichas" role="radiogroup" aria-label="Margen de traslado">
          {datos.margenesMinutos.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={m === margen} className="zd-ficha" onClick={() => setMargen(m)}>
              {m === 0 ? 'Sin margen' : `${m} min`}
            </button>
          ))}
        </div>
        <small>Después de cada visita, la agenda deja libre este tiempo para que llegues a la siguiente.</small>
      </div>
      <label className="zd-campo">
        <span>
          Precio de la visita en USD <i>(opcional)</i>
        </span>
        <input value={precio} inputMode="decimal" placeholder="Vacío = «Consultar precio»" onChange={(e) => setPrecio(e.target.value)} />
      </label>
      {error ? (
        <p className="zd-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="zd-acciones">
        <button type="button" className="zd-guardar" disabled={guardando} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" className="zd-boton" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
      {!z ? (
        <p className="zd-pista">Al guardar, «A domicilio» aparece en tus horarios: añádele los días y horas en que visitas.</p>
      ) : null}
    </div>
  );
}

const CSS = `
.zd { margin: 0 0 20px; padding: 20px; border-radius: 24px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; display: grid; gap: 16px; }
.zd-cabeza { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.zd-icono { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: ${colores.aguaSuave}; flex-shrink: 0; }
.zd-texto { flex: 1; min-width: 220px; }
.zd-texto h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 18px; color: ${colores.tinta}; }
.zd-texto p { margin: 2px 0 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.zd-boton {
  min-height: 40px; padding: 0 16px; border-radius: 999px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; cursor: pointer;
}
.zd-form { display: grid; gap: 14px; max-width: 640px; }
.zd-campo { display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.zd-campo i { font-style: normal; font-family: ${fuentes.media}; color: ${colores.tenue}; }
.zd-campo small, .zd-pista { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; margin: 0; }
.zd-campo input {
  min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta};
}
.zd-campo input:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.zd-interruptor { display: flex; align-items: center; gap: 10px; font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; cursor: pointer; }
.zd-interruptor input { width: 20px; height: 20px; accent-color: ${colores.tinta}; }
.zd-fichas { display: flex; flex-wrap: wrap; gap: 8px; }
.zd-ficha {
  min-height: 38px; padding: 0 14px; border-radius: 999px; border: 1.5px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; cursor: pointer;
}
.zd-ficha[aria-checked="true"] { background: ${colores.relleno}; border-color: ${colores.relleno}; color: ${colores.sobreTinta}; }
.zd-ficha:focus-visible, .zd-boton:focus-visible, .zd-guardar:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.zd-acciones { display: flex; gap: 8px; flex-wrap: wrap; }
.zd-guardar {
  min-height: 44px; padding: 0 22px; border-radius: 999px; border: none; cursor: pointer;
  background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 15px;
  box-shadow: ${sombrasWeb.brillo};
}
.zd-guardar:disabled { opacity: 0.6; cursor: default; }
.zd-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
`;
