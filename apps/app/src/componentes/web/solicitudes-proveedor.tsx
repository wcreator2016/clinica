import { CalendarClock, CircleCheck, Inbox, MapPin, MessageCircle, Navigation, Phone, Route, WifiOff } from 'lucide-react-native';
import { type FormEvent, useEffect, useState } from 'react';
import { ErrorApi, pedir, type SolicitudProveedor } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { categoria, enlaceMapa, enlaceWhatsapp, fechaServicio, montoServicio } from '@/datos/servicios';
import { colores, fuentes } from '@/tema/tokens';

interface Respuesta {
  activo: boolean;
  solicitudes: SolicitudProveedor[];
}

const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);

/**
 * Las solicitudes que ve un proveedor de Traslados o de Técnica: las abiertas de su zona (sin la
 * dirección exacta ni el contacto), con su presupuesto; y las que ya respondió. Si eligen su
 * presupuesto, aparece el contacto y la ruta.
 */
export function SolicitudesProveedor({ token }: { token: string }) {
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    pedir<Respuesta>('/proveedor/solicitudes', { token }).then(
      (r) => {
        if (!vigente) return;
        setDatos(r);
        setError(null);
      },
      (e: unknown) => vigente && setError(mensaje(e, 'No pudimos cargar las solicitudes.')),
    );
    return () => {
      vigente = false;
    };
  }, [token, intento]);

  if (error && !datos) {
    return (
      <section className="rp-tarjeta">
        <p className="rp-error" role="alert">
          <WifiOff size={16} color={colores.error} strokeWidth={2.2} /> {error}
        </p>
        <button type="button" className="rp-secundario" onClick={() => setIntento((n) => n + 1)}>
          Reintentar
        </button>
      </section>
    );
  }
  if (!datos) return <Cargando />;

  const abiertas = datos.solicitudes.filter((s) => s.estado === 'abierta' && s.miPresupuesto?.estado !== 'elegido');
  const elegidas = datos.solicitudes.filter((s) => s.miPresupuesto?.estado === 'elegido' && s.estado === 'asignada');
  const cerradas = datos.solicitudes.filter((s) => s.estado !== 'abierta' && !elegidas.includes(s));

  return (
    <div className="sp">
      <style>{CSS}</style>
      {!datos.activo ? (
        <div className="sp-aviso" role="status">
          Cuando tu cuenta esté aprobada y al día, aquí verás las solicitudes de tu zona para enviar tu presupuesto.
        </div>
      ) : null}

      {elegidas.length > 0 ? (
        <section className="sp-grupo" aria-labelledby="sp-elegidas">
          <h2 id="sp-elegidas">Te eligieron</h2>
          {elegidas.map((s) => (
            <Tarjeta key={s.id} s={s} token={token} onDatos={setDatos} />
          ))}
        </section>
      ) : null}

      {datos.activo ? (
        <section className="sp-grupo" aria-labelledby="sp-abiertas">
          <h2 id="sp-abiertas">Solicitudes de tu zona</h2>
          {abiertas.length === 0 ? (
            <div className="sp-vacio">
              <Inbox size={22} color={colores.tenue} strokeWidth={2} />
              <p>Ahora mismo no hay solicitudes abiertas en tu zona. Te avisaremos en tu bandeja cuando llegue una.</p>
            </div>
          ) : (
            abiertas.map((s) => <Tarjeta key={s.id} s={s} token={token} onDatos={setDatos} />)
          )}
        </section>
      ) : null}

      {cerradas.length > 0 ? (
        <section className="sp-grupo" aria-labelledby="sp-cerradas">
          <h2 id="sp-cerradas">Ya cerradas</h2>
          {cerradas.map((s) => (
            <Tarjeta key={s.id} s={s} token={token} onDatos={setDatos} />
          ))}
        </section>
      ) : null}
    </div>
  );
}

const ESTADO_PRESUPUESTO = {
  enviado: 'Enviaste',
  elegido: 'Elegido',
  descartado: 'Eligieron otro',
  retirado: 'Retiraste',
} as const;

function Tarjeta({ s, token, onDatos }: { s: SolicitudProveedor; token: string; onDatos: (r: Respuesta) => void }) {
  const [editando, setEditando] = useState(false);
  const mio = s.miPresupuesto;
  const abierta = s.estado === 'abierta';
  const puedePresupuestar = abierta && (!mio || mio.estado === 'enviado' || mio.estado === 'retirado');

  return (
    <article className="sp-tarjeta">
      <div className="sp-cabeza">
        <div>
          <h3>{categoria(s.linea, s.categoria)}</h3>
          <p className="sp-ruta">
            {s.destinoCiudad ? (
              <>
                <Route size={15} color={colores.tinta2} strokeWidth={2.2} /> {s.ciudad} → {s.destinoCiudad}
                {s.trayectoKm !== null ? ` · ${s.trayectoKm.toLocaleString('es-VE')} km` : ''}
                {s.idaYVuelta ? ' · ida y vuelta' : ''}
              </>
            ) : (
              <>
                <MapPin size={15} color={colores.tinta2} strokeWidth={2.2} /> {s.ciudad}
              </>
            )}
          </p>
        </div>
        {mio?.estado === 'elegido' && s.estado === 'cumplida' ? (
          <span className="sp-sello sp-sello-elegido">Cumplido</span>
        ) : mio?.estado === 'elegido' && s.estado === 'cancelada' ? (
          <span className="sp-sello sp-sello-descartado">Cancelado</span>
        ) : mio ? (
          <span className={`sp-sello sp-sello-${mio.estado}`}>{ESTADO_PRESUPUESTO[mio.estado]}</span>
        ) : null}
      </div>
      <p className="sp-texto">{s.descripcion}</p>
      <ul className="sp-datos">
        {s.fechaDeseada ? (
          <li>
            <CalendarClock size={15} color={colores.tinta2} strokeWidth={2.2} /> {fechaServicio(s.fechaDeseada)}
          </li>
        ) : null}
        <li>
          <Navigation size={15} color={colores.tinta2} strokeWidth={2.2} /> A {s.distanciaKm.toLocaleString('es-VE')} km de tu base
        </li>
        <li>{s.presupuestos === 1 ? '1 presupuesto' : `${s.presupuestos} presupuestos`}</li>
      </ul>

      {s.motivoCancelacion ? (
        <p className="sp-texto" role="note">
          <strong>Quien lo pidió canceló el servicio.</strong> Motivo: {s.motivoCancelacion}
        </p>
      ) : null}
      {s.contacto ? (
        <div className="sp-contacto">
          <p className="sp-contacto-titulo">
            <CircleCheck size={16} color={colores.aguaTexto} strokeWidth={2.4} /> Coordina con {s.contacto.nombre}
          </p>
          <p>
            <strong>{s.destinoCiudad ? 'Recogida' : 'Dirección'}:</strong> {s.contacto.direccion} ·{' '}
            <a href={enlaceMapa(s.contacto.lat, s.contacto.lng)} target="_blank" rel="noreferrer">
              Abrir en el mapa
            </a>
          </p>
          {s.contacto.destinoDireccion && s.contacto.destinoLat !== null && s.contacto.destinoLng !== null ? (
            <p>
              <strong>Destino:</strong> {s.contacto.destinoDireccion} ·{' '}
              <a href={enlaceMapa(s.contacto.destinoLat, s.contacto.destinoLng)} target="_blank" rel="noreferrer">
                Abrir en el mapa
              </a>
            </p>
          ) : null}
          <div className="rp-acciones">
            <a className="rp-primario sp-enlace" href={`tel:${s.contacto.telefono.replace(/\s/g, '')}`}>
              <Phone size={17} color={colores.sobreTinta} strokeWidth={2.2} /> {s.contacto.telefono}
            </a>
            <a className="rp-secundario sp-enlace" href={enlaceWhatsapp(s.contacto.telefono)} target="_blank" rel="noreferrer">
              <MessageCircle size={17} color={colores.tinta} strokeWidth={2.2} /> WhatsApp
            </a>
          </div>
        </div>
      ) : mio && (mio.estado === 'enviado' || mio.estado === 'descartado') && !editando ? (
        <div className="sp-mio">
          <span>
            Tu presupuesto: <strong>{montoServicio(mio.monto, mio.moneda)}</strong>
            {mio.mensaje ? ` · ${mio.mensaje}` : ''}
          </span>
          {puedePresupuestar ? (
            <button type="button" className="rp-secundario sp-chico" onClick={() => setEditando(true)}>
              Cambiar
            </button>
          ) : null}
        </div>
      ) : puedePresupuestar ? (
        <FormularioPresupuesto
          id={s.id}
          token={token}
          inicial={mio}
          onCancelar={mio && mio.estado === 'enviado' ? () => setEditando(false) : undefined}
          onListo={(r) => {
            setEditando(false);
            onDatos(r);
          }}
        />
      ) : null}
    </article>
  );
}

function FormularioPresupuesto({
  id,
  token,
  inicial,
  onCancelar,
  onListo,
}: {
  id: string;
  token: string;
  inicial: SolicitudProveedor['miPresupuesto'];
  onCancelar?: () => void;
  onListo: (r: Respuesta) => void;
}) {
  const [monto, setMonto] = useState(inicial ? String(inicial.monto).replace('.', ',') : '');
  const [moneda, setMoneda] = useState<'USD' | 'VES'>(inicial?.moneda ?? 'USD');
  const [texto, setTexto] = useState(inicial?.mensaje ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const limpio = monto.trim();
    const valor = Number(limpio.includes(',') ? limpio.replace(/\./g, '').replace(',', '.') : limpio);
    if (!(valor > 0)) return setError('Escribe tu precio.');
    setEnviando(true);
    setError(null);
    try {
      onListo(
        await pedir<Respuesta>(`/proveedor/solicitudes/${id}/presupuesto`, {
          metodo: 'PUT',
          token,
          cuerpo: { monto: valor, moneda, mensaje: texto.trim() || undefined },
        }),
      );
    } catch (err) {
      setError(mensaje(err, 'No pudimos enviar tu presupuesto.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className="sp-form" onSubmit={(e) => void enviar(e)} noValidate>
      <div className="sp-fila">
        <label className="rp-campo">
          Tu precio
          <input inputMode="decimal" value={monto} placeholder="45" onChange={(e) => setMonto(e.target.value)} />
        </label>
        <div className="rp-campo">
          Moneda
          <div className="rp-fichas" role="radiogroup" aria-label="Moneda">
            {(['USD', 'VES'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={moneda === m} className="rp-ficha" onClick={() => setMoneda(m)}>
                {m === 'USD' ? 'Dólares' : 'Bolívares'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <label className="rp-campo">
        Mensaje (opcional)
        <input value={texto} maxLength={600} placeholder="Qué incluye, cuándo puedes ir…" onChange={(e) => setTexto(e.target.value)} />
      </label>
      {error ? (
        <p className="rp-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="rp-acciones">
        <button type="submit" className="rp-primario" disabled={enviando}>
          {enviando ? 'Enviando…' : inicial && inicial.estado === 'enviado' ? 'Guardar el cambio' : 'Enviar presupuesto'}
        </button>
        {onCancelar ? (
          <button type="button" className="rp-secundario" onClick={onCancelar}>
            Cancelar
          </button>
        ) : null}
      </div>
    </form>
  );
}

const CSS = `
.sp { display: grid; gap: 22px; }
.sp-grupo { display: grid; gap: 12px; }
.sp-grupo h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 22px; color: ${colores.tinta}; }
.sp-aviso { padding: 14px 18px; border-radius: 18px; background: ${colores.aguaSuave}; border: 1px solid ${colores.aguaBorde};
  font-family: ${fuentes.media}; font-size: 15px; line-height: 1.45; color: ${colores.tinta}; }
.sp-vacio { display: flex; gap: 12px; align-items: center; padding: 18px 20px; border-radius: 20px; border: 1px dashed ${colores.lineaFuerte}; }
.sp-vacio p { margin: 0; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta2}; }
.sp-tarjeta { display: grid; gap: 10px; padding: 20px 22px; border-radius: 22px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; }
.sp-cabeza { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.sp-cabeza h3 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 19px; color: ${colores.tinta}; }
.sp-ruta { margin: 4px 0 0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
  font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.sp-texto { margin: 0; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tinta}; overflow-wrap: anywhere; }
.sp-datos { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 16px; }
.sp-datos li { display: inline-flex; align-items: center; gap: 6px; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.sp-sello { flex-shrink: 0; padding: 5px 10px; border-radius: 999px; background: ${colores.fondo};
  font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta2}; }
.sp-sello-enviado { background: ${colores.aguaSuave}; color: ${colores.tinta}; }
.sp-sello-elegido { background: ${colores.relleno}; color: ${colores.sobreTinta}; }
.sp-mio { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 14px;
  border-radius: 14px; background: ${colores.fondo}; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; }
.sp-mio strong { font-family: ${fuentes.semi}; font-weight: normal; }
.sp-form { display: grid; gap: 12px; padding-top: 6px; border-top: 1px solid ${colores.linea}; }
.sp-fila { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
.sp-contacto { display: grid; gap: 8px; padding: 14px 16px; border-radius: 16px; background: ${colores.aguaSuave}; border: 1px solid ${colores.aguaBorde}; }
.sp-contacto p { margin: 0; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.45; color: ${colores.tinta}; overflow-wrap: anywhere; }
.sp-contacto p a { color: ${colores.tinta}; font-family: ${fuentes.semi}; }
.sp-contacto strong { font-family: ${fuentes.semi}; font-weight: normal; }
.sp-contacto-titulo { display: flex; align-items: center; gap: 8px; font-family: ${fuentes.semi} !important; }
.sp-enlace { text-decoration: none; }
.sp-chico { min-height: 40px; padding: 0 16px; font-size: 14px; }
`;
