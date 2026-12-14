import { router, useLocalSearchParams } from 'expo-router';
import { Ambulance, ArrowLeft, Wrench } from 'lucide-react-native';
import { type FormEvent, useState } from 'react';
import { ErrorApi, type LineaServicio, pedir, type SolicitudDetalle } from '@/api/cliente';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { PaginaWeb } from '@/componentes/web/marco';
import { type Punto, SelectorUbicacion } from '@/componentes/web/selector-ubicacion';
import { CSS_SERVICIOS } from '@/componentes/web/servicios-estilos';
import { CATEGORIAS, MARCA_LINEA } from '@/datos/servicios';
import { colores } from '@/tema/tokens';

/** «2026-12-16T09:30» (hora de Venezuela, sin horario de verano) → ISO con su zona. */
const aIso = (local: string) => `${local}:00-04:00`;

/** Pedir un traslado programado o un servicio técnico. */
export default function NuevaSolicitudWeb() {
  const params = useLocalSearchParams<{ linea?: string }>();
  const linea: LineaServicio = params.linea === 'tecnica' ? 'tecnica' : 'traslados';
  return (
    <RequiereSesion titulo={linea === 'traslados' ? 'Pedir un traslado' : 'Pedir un técnico'}>
      {(token) => <Formulario key={linea} token={token} linea={linea} />}
    </RequiereSesion>
  );
}

type Lugar = { direccion: string; ciudad: string; punto: Punto | null };
const lugarVacio: Lugar = { direccion: '', ciudad: '', punto: null };

function Formulario({ token, linea }: { token: string; linea: LineaServicio }) {
  const traslado = linea === 'traslados';
  const categorias = Object.entries(CATEGORIAS[linea]);
  const [cat, setCat] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [origen, setOrigen] = useState<Lugar>(lugarVacio);
  const [destino, setDestino] = useState<Lugar>(lugarVacio);
  const [idaYVuelta, setIdaYVuelta] = useState(false);
  const [fecha, setFecha] = useState('');
  const [telefono, setTelefono] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!cat) return setError(traslado ? 'Elige el tipo de traslado.' : 'Elige el tipo de equipo.');
    if (descripcion.trim().length < 10) return setError('Cuéntales un poco más: al menos 10 caracteres.');
    for (const [l, nombre] of traslado ? ([[origen, 'la recogida'], [destino, 'el destino']] as const) : ([[origen, 'el lugar']] as const)) {
      if (l.direccion.trim().length < 5) return setError(`Escribe la dirección de ${nombre}.`);
      if (l.ciudad.trim().length < 2) return setError(`Escribe la ciudad de ${nombre}.`);
      if (!l.punto) return setError(`Marca en el mapa ${nombre}.`);
    }
    if (traslado && !fecha) return setError('Indica el día y la hora del traslado.');
    if (telefono.trim().length < 7) return setError('Escribe un teléfono de contacto.');
    const aLugar = (l: Lugar) => ({ direccion: l.direccion.trim(), ciudad: l.ciudad.trim(), ...l.punto! });
    setEnviando(true);
    setError(null);
    try {
      const s = await pedir<SolicitudDetalle>('/servicios/solicitudes', {
        metodo: 'POST',
        token,
        cuerpo: {
          linea,
          categoria: cat,
          descripcion: descripcion.trim(),
          lugar: aLugar(origen),
          destino: traslado ? aLugar(destino) : undefined,
          idaYVuelta: traslado && idaYVuelta,
          fechaDeseada: fecha ? aIso(fecha) : undefined,
          telefono: telefono.trim(),
        },
      });
      router.replace({ pathname: '/servicios/[id]', params: { id: s.id } });
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No pudimos publicar tu solicitud.');
      setEnviando(false);
    }
  };

  return (
    <PaginaWeb ancho={760}>
      <style>{CSS_SERVICIOS}</style>
      <div className="sv">
        <a className="rp-volver" href="/servicios" onClick={(e) => (e.preventDefault(), router.push('/servicios'))}>
          <ArrowLeft size={18} color={colores.tinta2} strokeWidth={2} />
          Mis solicitudes
        </a>
        <form className="rp-tarjeta" onSubmit={(e) => void enviar(e)} noValidate>
          <span className="rp-etiqueta">{MARCA_LINEA[linea]}</span>
          <h2>{traslado ? 'Pide un traslado' : 'Pide un técnico'}</h2>
          <div className="rp-fichas" role="radiogroup" aria-label="Qué pides">
            {(['traslados', 'tecnica'] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={linea === l}
                className="rp-ficha"
                onClick={() => router.setParams({ linea: l })}>
                {l === 'traslados' ? (
                  <Ambulance size={16} color="currentColor" strokeWidth={2.2} />
                ) : (
                  <Wrench size={16} color="currentColor" strokeWidth={2.2} />
                )}{' '}
                {l === 'traslados' ? 'Traslado' : 'Servicio técnico'}
              </button>
            ))}
          </div>
          {traslado ? (
            <p className="sv-aviso" role="note">
              Para traslados programados o no urgentes. <strong>Ante una emergencia, llama al 911.</strong>
            </p>
          ) : null}

          <fieldset className="rp-grupo">
            <legend>{traslado ? 'Tipo de traslado' : 'Tipo de equipo'}</legend>
            <div className="rp-fichas" role="radiogroup" aria-label={traslado ? 'Tipo de traslado' : 'Tipo de equipo'}>
              {categorias.map(([clave, texto]) => (
                <button key={clave} type="button" role="radio" aria-checked={cat === clave} className="rp-ficha" onClick={() => setCat(clave)}>
                  {texto}
                </button>
              ))}
            </div>
            <label className="rp-campo">
              {traslado ? 'Detalles del traslado' : 'Qué le pasa al equipo'}
              <textarea
                className="sv-area"
                rows={3}
                maxLength={1000}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder={
                  traslado
                    ? 'Motivo (alta, diálisis, estudio…), si va en camilla o silla, si lleva oxígeno, si va un acompañante…'
                    : 'Equipo, marca y modelo, qué falla o qué servicio necesita (mantenimiento, reparación, calibración)…'
                }
              />
              <small>Lo ven los proveedores de la zona. No pongas datos personales: tu teléfono solo lo recibe a quien elijas.</small>
            </label>
          </fieldset>

          <CampoLugar titulo={traslado ? 'Dónde recogen al paciente' : 'Dónde está el equipo'} valor={origen} onCambiar={setOrigen} />
          {traslado ? (
            <>
              <CampoLugar titulo="A dónde va" valor={destino} onCambiar={setDestino} />
              <label className="rp-acepta">
                <input type="checkbox" checked={idaYVuelta} onChange={(e) => setIdaYVuelta(e.target.checked)} />
                Ida y vuelta
              </label>
            </>
          ) : null}

          <fieldset className="rp-grupo">
            <legend>Cuándo y cómo contactarte</legend>
            <div className="rp-fila">
              <label className="rp-campo">
                {traslado ? 'Día y hora' : 'Para cuándo (opcional)'}
                <input type="datetime-local" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
              <label className="rp-campo">
                Teléfono
                <input type="tel" value={telefono} autoComplete="tel" placeholder="0414 123 45 67" onChange={(e) => setTelefono(e.target.value)} />
              </label>
            </div>
          </fieldset>

          {error ? (
            <p className="rp-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="rp-primario rp-ancho" disabled={enviando}>
            {enviando ? 'Publicando…' : 'Publicar y recibir presupuestos'}
          </button>
        </form>
      </div>
    </PaginaWeb>
  );
}

function CampoLugar({ titulo, valor, onCambiar }: { titulo: string; valor: Lugar; onCambiar: (l: Lugar) => void }) {
  return (
    <fieldset className="rp-grupo">
      <legend>{titulo}</legend>
      <div className="rp-fila">
        <label className="rp-campo">
          Dirección
          <input
            value={valor.direccion}
            maxLength={300}
            placeholder="Avenida, edificio, punto de referencia…"
            onChange={(e) => onCambiar({ ...valor, direccion: e.target.value })}
          />
        </label>
        <label className="rp-campo">
          Ciudad
          <input value={valor.ciudad} maxLength={80} placeholder="Por ejemplo: Valencia" onChange={(e) => onCambiar({ ...valor, ciudad: e.target.value })} />
        </label>
      </div>
      <SelectorUbicacion valor={valor.punto} onCambiar={(p) => onCambiar({ ...valor, punto: p })} alto={240} />
      <small className="rp-campo">
        <small>La dirección exacta solo la ve el proveedor que elijas; los demás ven la ciudad y la distancia.</small>
      </small>
    </fieldset>
  );
}
