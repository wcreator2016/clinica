import { router, useLocalSearchParams } from 'expo-router';
import { Ambulance, ArrowLeft, CircleCheck, MessageCircle, Phone, Wrench } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ErrorApi, pedir, type PresupuestoRecibido, type SolicitudDetalle } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { PaginaWeb } from '@/componentes/web/marco';
import { CSS_SERVICIOS } from '@/componentes/web/servicios-estilos';
import { categoria, enlaceWhatsapp, ESTADO_SOLICITUD, fechaServicio, MARCA_LINEA, montoServicio } from '@/datos/servicios';
import { colores } from '@/tema/tokens';

const mensaje = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);

/** Una solicitud propia: sus datos, los presupuestos que llegan y la elección. */
export default function SolicitudWeb() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RequiereSesion titulo="Tu solicitud">{(token) => <Detalle key={id} token={token} id={id} />}</RequiereSesion>;
}

function Detalle({ token, id }: { token: string; id: string }) {
  const [s, setS] = useState<SolicitudDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [cumpliendo, setCumpliendo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    pedir<SolicitudDetalle>(`/servicios/solicitudes/${id}`, { token }).then(
      (r) => vigente && setS(r),
      (e: unknown) => vigente && setError(mensaje(e, 'No pudimos cargar la solicitud.')),
    );
    return () => {
      vigente = false;
    };
  }, [id, token]);

  const accion = async (ruta: string, cuerpo?: unknown) => {
    setEnviando(true);
    setError(null);
    try {
      setS(await pedir<SolicitudDetalle>(ruta, { metodo: 'POST', token, cuerpo }));
      setEligiendo(null);
      setCancelando(false);
      setCumpliendo(false);
    } catch (e) {
      setError(mensaje(e, 'No pudimos guardar el cambio.'));
    } finally {
      setEnviando(false);
    }
  };

  if (!s) {
    return (
      <PaginaWeb ancho={820}>
        <style>{CSS_SERVICIOS}</style>
        {error ? (
          <p className="rp-error" role="alert">
            {error}
          </p>
        ) : (
          <Cargando />
        )}
      </PaginaWeb>
    );
  }

  const Icono = s.linea === 'traslados' ? Ambulance : Wrench;
  const abierta = s.estado === 'abierta';
  const asignada = s.estado === 'asignada';

  return (
    <PaginaWeb ancho={820}>
      <style>{CSS_SERVICIOS}</style>
      <div className="sv">
        <a className="rp-volver" href="/servicios" onClick={(e) => (e.preventDefault(), router.push('/servicios'))}>
          <ArrowLeft size={18} color={colores.tinta2} strokeWidth={2} />
          Mis solicitudes
        </a>
        <header className="sv-cabeza">
          <span className="sv-sello">
            <Icono size={14} color={colores.agua} strokeWidth={2.4} />
            {MARCA_LINEA[s.linea]} · {ESTADO_SOLICITUD[s.estado]}
          </span>
          <h1>{categoria(s.linea, s.categoria)}</h1>
          <p>{s.descripcion}</p>
        </header>

        <section className="rp-tarjeta">
          <dl className="sv-datos">
            <div>
              <dt>{s.destinoDireccion ? 'Recogida' : 'Lugar'}</dt>
              <dd>
                {s.direccion}, {s.ciudad}
              </dd>
            </div>
            {s.destinoDireccion ? (
              <div>
                <dt>Destino{s.idaYVuelta ? ' (ida y vuelta)' : ''}</dt>
                <dd>
                  {s.destinoDireccion}, {s.destinoCiudad}
                </dd>
              </div>
            ) : null}
            {s.fechaDeseada ? (
              <div>
                <dt>Cuándo</dt>
                <dd>{fechaServicio(s.fechaDeseada)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Tu teléfono</dt>
              <dd>{s.telefono}</dd>
            </div>
          </dl>
        </section>

        <h2 className="sv-titulo">Presupuestos</h2>
        {s.presupuestos.length === 0 ? (
          <p className="sv-vacio">
            {abierta
              ? 'Avisamos a los proveedores verificados de la zona. Te llegará un aviso a tu bandeja con cada presupuesto.'
              : s.estado === 'vencida'
                ? 'Ningún proveedor de la zona respondió a tiempo.'
                : 'Esta solicitud se cerró sin presupuestos.'}
          </p>
        ) : (
          s.presupuestos.map((p) => (
            <Presupuesto
              key={p.id}
              p={p}
              abierta={abierta}
              confirmando={eligiendo === p.id}
              enviando={enviando}
              onElegir={() => setEligiendo(p.id)}
              onCancelar={() => setEligiendo(null)}
              onConfirmar={() => void accion(`/servicios/solicitudes/${id}/elegir`, { presupuestoId: p.id })}
            />
          ))
        )}

        {error ? (
          <p className="rp-error" role="alert">
            {error}
          </p>
        ) : null}

        {asignada ? (
          <section className="sv-cierre" aria-labelledby="sv-cierre-titulo">
            <h2 id="sv-cierre-titulo">¿Cómo salió el servicio?</h2>
            {cancelando ? (
              <>
                <label className="rp-campo">
                  ¿Por qué lo cancelas?
                  <small>Se lo contamos al proveedor, que deja de ver tu dirección y tu teléfono.</small>
                  <textarea
                    className="sv-area"
                    rows={3}
                    maxLength={300}
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Por ejemplo: cambiaron la fecha del alta."
                  />
                </label>
                <div className="rp-acciones">
                  <button
                    type="button"
                    className="rp-primario"
                    disabled={enviando || motivo.trim().length < 5}
                    onClick={() => void accion(`/servicios/solicitudes/${id}/cancelar`, { motivo: motivo.trim() })}
                  >
                    {enviando ? 'Cancelando…' : 'Cancelar el servicio'}
                  </button>
                  <button type="button" className="rp-secundario" onClick={() => setCancelando(false)}>
                    Volver
                  </button>
                </div>
              </>
            ) : cumpliendo ? (
              <>
                <p>Confírmalo solo si el proveedor ya hizo el servicio. Le avisaremos.</p>
                <div className="rp-acciones">
                  <button type="button" className="rp-primario" disabled={enviando} onClick={() => void accion(`/servicios/solicitudes/${id}/cumplida`)}>
                    {enviando ? 'Guardando…' : 'Sí, se hizo el servicio'}
                  </button>
                  <button type="button" className="rp-secundario" onClick={() => setCumpliendo(false)}>
                    Volver
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>Cuando el proveedor haga el servicio, márcalo como cumplido. Si ya no lo necesitas, puedes cancelarlo.</p>
                <div className="rp-acciones">
                  <button type="button" className="rp-primario" onClick={() => setCumpliendo(true)}>
                    Marcar como cumplido
                  </button>
                  <button type="button" className="rp-secundario" onClick={() => setCancelando(true)}>
                    Cancelar el servicio
                  </button>
                </div>
              </>
            )}
          </section>
        ) : null}

        {s.estado === 'vencida' ? (
          <section className="sv-cierre" aria-labelledby="sv-vencida-titulo">
            <h2 id="sv-vencida-titulo">Esta solicitud ya cerró</h2>
            <p>
              {s.presupuestos.length
                ? 'Pasó el plazo sin que eligieras un presupuesto. Si aún lo necesitas, publícala de nuevo.'
                : 'Pasó el plazo sin respuestas. Si aún lo necesitas, publícala de nuevo con más detalles o con otra fecha.'}
              {s.linea === 'traslados' ? ' Ante una emergencia, llama al 911.' : ''}
            </p>
            <div className="rp-acciones">
              <button
                type="button"
                className="rp-primario"
                onClick={() => router.push({ pathname: '/servicios/nueva', params: { linea: s.linea } })}
              >
                Publicar una nueva solicitud
              </button>
            </div>
          </section>
        ) : null}

        {s.estado === 'cumplida' ? (
          <p className="sv-aviso" role="status">
            Marcaste este servicio como cumplido. ¡Gracias por contárnoslo!
          </p>
        ) : null}
        {s.estado === 'cancelada' && s.motivoCierre ? (
          <p className="sv-aviso" role="status">
            Cancelaste el servicio. Motivo: {s.motivoCierre}
          </p>
        ) : null}

        {abierta ? (
          <div className="rp-acciones">
            {cancelando ? (
              <>
                <button type="button" className="rp-primario" disabled={enviando} onClick={() => void accion(`/servicios/solicitudes/${id}/cancelar`)}>
                  {enviando ? 'Cancelando…' : 'Sí, cancelar la solicitud'}
                </button>
                <button type="button" className="rp-secundario" onClick={() => setCancelando(false)}>
                  No
                </button>
              </>
            ) : (
              <button type="button" className="rp-secundario" onClick={() => setCancelando(true)}>
                Cancelar la solicitud
              </button>
            )}
          </div>
        ) : null}
      </div>
    </PaginaWeb>
  );
}

function Presupuesto({
  p,
  abierta,
  confirmando,
  enviando,
  onElegir,
  onCancelar,
  onConfirmar,
}: {
  p: PresupuestoRecibido;
  abierta: boolean;
  confirmando: boolean;
  enviando: boolean;
  onElegir: () => void;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  const elegido = p.estado === 'elegido';
  return (
    <article className={elegido ? 'sv-presupuesto sv-presupuesto-elegido' : 'sv-presupuesto'}>
      <div className="sv-presupuesto-cabeza">
        <strong>
          {elegido ? <CircleCheck size={16} color={colores.aguaTexto} strokeWidth={2.4} /> : null} {p.proveedor.nombre}
        </strong>
        <span className="sv-monto">{montoServicio(p.monto, p.moneda)}</span>
      </div>
      <p>
        {p.proveedor.ciudad}
        {p.proveedor.descripcion ? ` · ${p.proveedor.descripcion}` : ''}
      </p>
      {p.mensaje ? <p>«{p.mensaje}»</p> : null}

      {p.contacto ? (
        <div className="rp-acciones">
          {p.contacto.telefono ? (
            <a className="rp-primario sv-enlace" href={`tel:${p.contacto.telefono.replace(/\s/g, '')}`}>
              <Phone size={17} color={colores.sobreTinta} strokeWidth={2.2} /> {p.contacto.telefono}
            </a>
          ) : null}
          {p.contacto.whatsapp ? (
            <a className="rp-secundario sv-enlace" href={enlaceWhatsapp(p.contacto.whatsapp)} target="_blank" rel="noreferrer">
              <MessageCircle size={17} color={colores.tinta} strokeWidth={2.2} /> WhatsApp
            </a>
          ) : null}
        </div>
      ) : abierta ? (
        confirmando ? (
          <div className="rp-acciones">
            <button type="button" className="rp-primario" disabled={enviando} onClick={onConfirmar}>
              {enviando ? 'Eligiendo…' : 'Confirmar: elegir este'}
            </button>
            <button type="button" className="rp-secundario" onClick={onCancelar}>
              Volver
            </button>
          </div>
        ) : (
          <div className="rp-acciones">
            <button type="button" className="rp-secundario" onClick={onElegir}>
              Elegir este presupuesto
            </button>
          </div>
        )
      ) : null}
      {confirmando ? (
        <p>Al elegirlo, le pasamos tu teléfono y la dirección, y recibes su contacto. Los demás presupuestos se descartan.</p>
      ) : null}
    </article>
  );
}
