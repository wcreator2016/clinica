import { BadgeCheck, FileText, Inbox, MapPin, ShieldCheck, ShieldOff, WifiOff, X } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { type EstadoProfesional, ErrorApi, imagenPrivada, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { RevisionNegocios } from '@/componentes/web/admin-negocios';
import { Suscripcion, textoVencimiento } from '@/componentes/web/admin-pagos';
import { PaginaWeb } from '@/componentes/web/marco';
import { DIAS_PRUEBA, fechaCorta } from '@/datos/registro-profesional';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes } from '@/tema/tokens';

interface FilaProfesional {
  id: string;
  nombre: string;
  correo: string;
  telefono: string | null;
  registradoEn: string;
  estado: EstadoProfesional;
  titulo: string;
  profesion: string;
  cedula: string | null;
  matricula: string | null;
  documento: boolean;
  motivo: string | null;
  revisadoEn: string | null;
  pruebaHasta: string | null;
  consultorios: number;
  pagadoHasta: string | null;
  /** Último día con suscripción pagada o de prueba. */
  cubiertoHasta: string | null;
}

interface DetalleProfesional extends FilaProfesional {
  lugares: { nombre: string; direccion: string; ciudad: string | null; modalidad: 'consultorio' | 'domicilio'; lat: number; lng: number; activo: boolean }[];
}

interface Lista {
  profesionales: FilaProfesional[];
  totales: Record<EstadoProfesional, number>;
}

/** Las pestañas: un estado de registro, o «por vencer» (aprobados cuya suscripción se acaba). */
type Pestana = EstadoProfesional | 'vencen';

/** Días hacia delante en que se considera que una suscripción «vence pronto». */
const DIAS_AVISO = 14;

const PESTANAS: { estado: Pestana; texto: string }[] = [
  { estado: 'pendiente', texto: 'Por revisar' },
  { estado: 'aprobado', texto: 'Aprobados' },
  { estado: 'rechazado', texto: 'Rechazados' },
  { estado: 'suspendido', texto: 'Suspendidos' },
  { estado: 'vencen', texto: 'Por vencer' },
];

/** La lista de una pestaña. «Por vencer» no trae totales: se conservan los de la última carga. */
async function traerLista(p: Pestana, token: string): Promise<{ profesionales: FilaProfesional[]; totales?: Lista['totales'] }> {
  if (p === 'vencen') return { profesionales: await pedir<FilaProfesional[]>(`/admin/suscripciones?dias=${DIAS_AVISO}`, { token }) };
  return pedir<Lista>(`/admin/profesionales?estado=${p}`, { token });
}

const fecha = new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Caracas' });

/** Panel del equipo de Sanu: revisar los registros de profesionales. */
export default function AdminWeb() {
  return (
    <RequiereSesion titulo="Revisión">
      {(token) => (
        <SoloAdmin>
          <PanelAdmin token={token} />
        </SoloAdmin>
      )}
    </RequiereSesion>
  );
}

function SoloAdmin({ children }: { children: ReactNode }) {
  const { usuario } = useSesion();
  if (usuario?.rol !== 'admin') {
    return (
      <Pantalla>
        <Texto variante="display" accessibilityRole="header" style={{ marginTop: 8 }}>
          Revisión
        </Texto>
        <Aviso icono={ShieldCheck} titulo="Solo para el equipo de Sanu" texto="Esta sección es para revisar los registros de profesionales." />
      </Pantalla>
    );
  }
  return <>{children}</>;
}

/** Arriba, qué se revisa: profesionales (Sanu Pro) o negocios (Sanu Clínica, Farma y Lab). */
function PanelAdmin({ token }: { token: string }) {
  const [grupo, setGrupo] = useState<'profesionales' | 'negocios'>('profesionales');
  return (
    <PaginaWeb ancho={1280}>
      <style>{CSS}</style>
      <header className="ad-cabeza">
        <span className="ad-etiqueta">
          <ShieldCheck size={14} color={colores.agua} strokeWidth={2.4} />
          Equipo de Sanu
        </span>
        <h1>{grupo === 'profesionales' ? 'Registros de profesionales' : 'Registros de negocios'}</h1>
        <p>
          {grupo === 'profesionales'
            ? 'Comprueba que el nombre y el número de registro del documento coinciden con los datos.'
            : 'Comprueba que la razón social y el RIF del documento coinciden con los datos, y que sus lugares están bien marcados.'}{' '}
          Al aprobar, la ficha se publica con {DIAS_PRUEBA} días de prueba gratis.
        </p>
        <div className="ad-grupos" role="tablist" aria-label="Qué revisar">
          {(
            [
              ['profesionales', 'Profesionales'],
              ['negocios', 'Clínicas, farmacias y laboratorios'],
            ] as const
          ).map(([g, texto]) => (
            <button key={g} type="button" role="tab" aria-selected={grupo === g} className="ad-grupo" onClick={() => setGrupo(g)}>
              {texto}
            </button>
          ))}
        </div>
      </header>
      {grupo === 'profesionales' ? <PanelRevision token={token} /> : <RevisionNegocios token={token} />}
    </PaginaWeb>
  );
}

function PanelRevision({ token }: { token: string }) {
  const { width } = useWindowDimensions();
  const ancho = width >= 1100;
  const [estado, setEstado] = useState<Pestana>('pendiente');
  const [lista, setLista] = useState<FilaProfesional[] | null>(null);
  const [totales, setTotales] = useState<Lista['totales'] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);

  const cargar = useCallback(
    async (e: Pestana) => {
      try {
        const r = await traerLista(e, token);
        setLista(r.profesionales);
        if (r.totales) setTotales(r.totales);
        setError(null);
      } catch (err) {
        setError(err instanceof ErrorApi ? err.message : 'No pudimos cargar los registros.');
      }
    },
    [token],
  );

  useEffect(() => {
    let vigente = true;
    traerLista(estado, token).then(
      (r) => {
        if (!vigente) return;
        setLista(r.profesionales);
        if (r.totales) setTotales(r.totales);
        setError(null);
      },
      (err: unknown) => {
        if (vigente) setError(err instanceof ErrorApi ? err.message : 'No pudimos cargar los registros.');
      },
    );
    return () => {
      vigente = false;
    };
  }, [estado, token]);

  const cambiarPestana = (e: Pestana) => {
    setEstado(e);
    setLista(null);
    setElegido(null);
  };

  return (
    <>
      <div className="ad-pestanas" role="tablist" aria-label="Estado">
        {PESTANAS.map((p) => (
          <button key={p.estado} type="button" role="tab" aria-selected={estado === p.estado} className="ad-pestana" onClick={() => cambiarPestana(p.estado)}>
            {p.texto}
            {p.estado === 'vencen' ? (
              estado === 'vencen' && lista ? <span className="ad-cuenta">{lista.length}</span> : null
            ) : totales ? (
              <span className="ad-cuenta">{totales[p.estado]}</span>
            ) : null}
          </button>
        ))}
      </div>

      {error && !lista ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar los registros"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar(estado)} />}
        />
      ) : !lista ? (
        <Cargando />
      ) : lista.length === 0 ? (
        <Aviso
          icono={Inbox}
          titulo="Nada por aquí"
          texto={
            estado === 'pendiente'
              ? 'No hay registros esperando revisión.'
              : estado === 'vencen'
                ? `Ninguna suscripción vence en los próximos ${DIAS_AVISO} días.`
                : 'No hay profesionales en este estado.'
          }
        />
      ) : (
        <div className="ad-cuerpo" style={{ gridTemplateColumns: ancho ? 'minmax(0, 2fr) minmax(0, 3fr)' : '1fr' }}>
          <ul className="ad-lista" aria-label="Profesionales">
            {lista.map((p) => (
              <li key={p.id}>
                <button type="button" className="ad-fila" aria-current={elegido === p.id} onClick={() => setElegido(p.id)}>
                  <span className="ad-fila-nombre">{p.nombre}</span>
                  <span className="ad-fila-datos">
                    {p.titulo} ·{' '}
                    {estado === 'vencen' || estado === 'aprobado'
                      ? textoVencimiento(p.cubiertoHasta)
                      : `registrado el ${fecha.format(new Date(p.registradoEn))}`}
                  </span>
                  {estado === 'vencen' ? (
                    <span className="ad-fila-datos">
                      {p.telefono ?? 'Sin teléfono'} · {p.correo}
                    </span>
                  ) : null}
                  <span className="ad-fila-sellos">
                    <span className={p.documento ? 'ad-sello ad-sello-si' : 'ad-sello'}>{p.documento ? 'Con documento' : 'Sin documento'}</span>
                    <span className={p.consultorios > 0 ? 'ad-sello ad-sello-si' : 'ad-sello'}>
                      {p.consultorios === 1 ? '1 lugar' : `${p.consultorios} lugares`}
                    </span>
                  </span>
                </button>
                {!ancho && elegido === p.id ? (
                  <Ficha
                    key={p.id}
                    token={token}
                    id={p.id}
                    onCerrar={() => setElegido(null)}
                    onCambio={() => {
                      setElegido(null);
                      void cargar(estado);
                    }}
                    onRefrescar={() => void cargar(estado)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
          {ancho ? (
            elegido ? (
              <Ficha
                key={elegido}
                token={token}
                id={elegido}
                onCerrar={() => setElegido(null)}
                onCambio={() => {
                  setElegido(null);
                  void cargar(estado);
                }}
                onRefrescar={() => void cargar(estado)}
              />
            ) : (
              <div className="ad-vacio">Elige un registro para revisarlo.</div>
            )
          ) : null}
        </div>
      )}
    </>
  );
}

function Ficha({
  token,
  id,
  onCerrar,
  onCambio,
  onRefrescar,
}: {
  token: string;
  id: string;
  onCerrar: () => void;
  /** Cambió el estado: se cierra la ficha y se recarga la lista. */
  onCambio: () => void;
  /** Cambió algo que se ve en la lista (un pago): se recarga sin cerrar la ficha. */
  onRefrescar: () => void;
}) {
  const [p, setP] = useState<DetalleProfesional | null>(null);
  const [imagen, setImagen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accion, setAccion] = useState<'aprobar' | 'rechazar' | 'suspender' | null>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    let url: string | null = null;
    pedir<DetalleProfesional>(`/admin/profesionales/${id}`, { token })
      .then(async (d) => {
        if (!vigente) return;
        setP(d);
        if (d.documento) {
          url = await imagenPrivada(`/admin/profesionales/${id}/documento`, token);
          if (vigente) setImagen(url);
          else URL.revokeObjectURL(url);
        }
      })
      .catch((e: unknown) => {
        if (vigente) setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar el registro.');
      });
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, token]);

  const decidir = async () => {
    if (!accion) return;
    setEnviando(true);
    setError(null);
    try {
      await pedir(`/admin/profesionales/${id}/${accion}`, {
        metodo: 'POST',
        token,
        cuerpo: accion === 'aprobar' ? undefined : { motivo: motivo.trim() },
      });
      onCambio();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar la decisión.');
    } finally {
      setEnviando(false);
    }
  };

  if (!p) {
    return <section className="ad-ficha">{error ? <p className="ad-error">{error}</p> : <Cargando />}</section>;
  }

  return (
    <section className="ad-ficha" aria-labelledby="ad-ficha-nombre">
      <div className="ad-ficha-cabeza">
        <div>
          <h2 id="ad-ficha-nombre">{p.nombre}</h2>
          <p>
            {p.titulo} · {p.profesion}
          </p>
        </div>
        <button type="button" className="ad-cerrar" aria-label="Cerrar" onClick={onCerrar}>
          <X size={18} color={colores.tinta} strokeWidth={2.2} />
        </button>
      </div>

      <dl className="ad-datos">
        <div>
          <dt>Número de registro</dt>
          <dd className="ad-destacado">{p.matricula ?? '—'}</dd>
        </div>
        <div>
          <dt>Cédula</dt>
          <dd className="ad-destacado">{p.cedula ?? '—'}</dd>
        </div>
        <div>
          <dt>Correo</dt>
          <dd>{p.correo}</dd>
        </div>
        <div>
          <dt>Teléfono</dt>
          <dd>{p.telefono ?? '—'}</dd>
        </div>
        <div>
          <dt>Registrado</dt>
          <dd>{fecha.format(new Date(p.registradoEn))}</dd>
        </div>
        {p.pruebaHasta ? (
          <div>
            <dt>Prueba gratis</dt>
            <dd>Hasta el {fechaCorta(p.pruebaHasta)}</dd>
          </div>
        ) : null}
      </dl>
      {p.motivo ? <p className="ad-motivo">Último motivo: {p.motivo}</p> : null}

      <div className="ad-bloque">
        <h3>
          <FileText size={16} color={colores.tinta} strokeWidth={2.2} /> Documento
        </h3>
        {imagen ? (
          <a href={imagen} target="_blank" rel="noreferrer" className="ad-documento" title="Abrir a tamaño completo">
            <img src={imagen} alt={`Documento de ${p.nombre}`} />
          </a>
        ) : p.documento ? (
          <Cargando />
        ) : (
          <p className="ad-nota">Aún no ha subido la foto de su carnet o título: no se puede aprobar.</p>
        )}
      </div>

      <div className="ad-bloque">
        <h3>
          <MapPin size={16} color={colores.tinta} strokeWidth={2.2} /> Dónde atiende
        </h3>
        {p.lugares.length === 0 ? (
          <p className="ad-nota">Todavía no ha añadido consultorios ni zona a domicilio.</p>
        ) : (
          <ul className="ad-lugares">
            {p.lugares.map((l, i) => (
              <li key={i}>
                <strong>{l.modalidad === 'domicilio' ? 'A domicilio' : l.nombre}</strong> — {l.direccion}
                {l.ciudad && l.modalidad !== 'domicilio' ? `, ${l.ciudad}` : ''}{' '}
                <a href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=17/${l.lat}/${l.lng}`} target="_blank" rel="noreferrer">
                  Ver en el mapa
                </a>
                {l.activo ? '' : ' · pausado'}
              </li>
            ))}
          </ul>
        )}
      </div>

      {p.estado === 'aprobado' || p.estado === 'suspendido' ? <Suscripcion token={token} profesional={p} onCambio={onRefrescar} /> : null}

      {accion === 'rechazar' || accion === 'suspender' ? (
        <label className="ad-campo">
          {accion === 'rechazar' ? 'Qué debe corregir (lo verá el profesional)' : 'Motivo de la suspensión (lo verá el profesional)'}
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={500} />
        </label>
      ) : null}
      {error ? (
        <p className="ad-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="ad-acciones">
        {accion ? (
          <>
            <button
              type="button"
              className={accion === 'aprobar' ? 'ad-primario' : 'ad-peligro'}
              disabled={enviando || (accion !== 'aprobar' && motivo.trim().length < 5)}
              onClick={() => void decidir()}>
              {enviando
                ? 'Guardando…'
                : accion === 'aprobar'
                  ? 'Confirmar aprobación'
                  : accion === 'rechazar'
                    ? 'Rechazar y avisarle'
                    : 'Suspender y avisarle'}
            </button>
            <button type="button" className="ad-secundario" onClick={() => setAccion(null)}>
              Cancelar
            </button>
          </>
        ) : (
          <>
            {p.estado === 'pendiente' || p.estado === 'suspendido' ? (
              <button type="button" className="ad-primario" disabled={!p.documento} onClick={() => setAccion('aprobar')}>
                <BadgeCheck size={18} color={colores.sobreTinta} strokeWidth={2.2} />
                {p.estado === 'suspendido' ? 'Reactivar' : 'Aprobar'}
              </button>
            ) : null}
            {p.estado === 'pendiente' ? (
              <button type="button" className="ad-secundario" onClick={() => setAccion('rechazar')}>
                Rechazar
              </button>
            ) : null}
            {p.estado === 'aprobado' ? (
              <button type="button" className="ad-secundario" onClick={() => setAccion('suspender')}>
                <ShieldOff size={16} color={colores.tinta} strokeWidth={2.2} />
                Suspender
              </button>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

const CSS = `
.ad-grupos { display: inline-flex; flex-wrap: wrap; gap: 4px; margin-top: 10px; padding: 4px; border-radius: 999px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; justify-self: start; }
.ad-grupo { min-height: 40px; padding: 0 18px; border-radius: 999px; border: none; background: none; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta2}; }
.ad-grupo[aria-selected="true"] { background: ${colores.tinta}; color: ${colores.sobreTinta}; }
.ad-grupo:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.ad-cabeza { padding: 32px 0 20px; display: grid; gap: 8px; }
.ad-etiqueta { display: inline-flex; align-items: center; gap: 6px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.aguaTexto}; }
.ad-cabeza h1 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 40px; letter-spacing: -0.4px; color: ${colores.tinta}; }
.ad-cabeza p { margin: 0; max-width: 720px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tinta2}; }
.ad-pestanas { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
.ad-pestana { display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 16px; border-radius: 999px;
  border: 1.5px solid ${colores.linea}; background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 14px;
  color: ${colores.tinta}; cursor: pointer; }
.ad-pestana[aria-selected="true"] { background: ${colores.tinta}; border-color: ${colores.tinta}; color: ${colores.sobreTinta}; }
.ad-cuenta { min-width: 22px; padding: 0 6px; border-radius: 999px; background: ${colores.aguaSuave}; color: ${colores.tinta};
  font-size: 12px; line-height: 22px; text-align: center; }
.ad-cuerpo { display: grid; gap: 18px; align-items: start; }
.ad-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ad-fila { width: 100%; text-align: left; display: grid; gap: 4px; padding: 14px 16px; border-radius: 18px; cursor: pointer;
  border: 1.5px solid ${colores.linea}; background: ${colores.superficie}; }
.ad-fila[aria-current="true"] { border-color: ${colores.tinta}; }
.ad-fila-nombre { font-family: ${fuentes.semi}; font-size: 16px; color: ${colores.tinta}; }
.ad-fila-datos { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.ad-fila-sellos { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.ad-sello { padding: 3px 10px; border-radius: 999px; background: #FBE6BF; color: #7A4F00; font-family: ${fuentes.semi}; font-size: 12px; }
.ad-sello-si { background: ${colores.aguaSuave}; color: ${colores.tinta}; }
.ad-vacio { padding: 40px; border-radius: 24px; border: 1.5px dashed ${colores.linea}; text-align: center;
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tenue}; }
.ad-ficha { padding: 24px; border-radius: 24px; background: ${colores.superficie}; border: 1px solid ${colores.linea};
  display: grid; gap: 18px; margin-top: 8px; }
.ad-ficha-cabeza { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.ad-ficha-cabeza h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 24px; color: ${colores.tinta}; }
.ad-ficha-cabeza p { margin: 2px 0 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.ad-cerrar { width: 40px; height: 40px; border-radius: 999px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
  display: grid; place-items: center; cursor: pointer; flex-shrink: 0; }
.ad-datos { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px 20px; }
.ad-datos dt { font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tenue}; }
.ad-datos dd { margin: 2px 0 0; font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; overflow-wrap: anywhere; }
.ad-destacado { font-size: 18px !important; }
.ad-motivo { margin: 0; padding: 10px 14px; border-radius: 12px; background: #FDF6F4; border: 1px solid #E8B4AA;
  font-family: ${fuentes.media}; font-size: 14px; color: #9B2C1F; }
.ad-bloque { display: grid; gap: 10px; }
.ad-bloque h3 { margin: 0; display: flex; align-items: center; gap: 8px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.ad-documento { display: block; border-radius: 16px; overflow: hidden; border: 1px solid ${colores.linea}; background: ${colores.superficie2}; }
.ad-documento img { display: block; width: 100%; max-height: 520px; object-fit: contain; }
.ad-nota { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.ad-lugares { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.ad-lugares strong { font-family: ${fuentes.semi}; font-weight: normal; color: ${colores.tinta}; }
.ad-lugares a { color: ${colores.tinta}; font-family: ${fuentes.semi}; }
.ad-campo { display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.ad-campo textarea { padding: 10px 12px; border-radius: 12px; border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; resize: vertical; }
.ad-acciones { display: flex; flex-wrap: wrap; gap: 8px; }
.ad-primario, .ad-secundario, .ad-peligro { display: inline-flex; align-items: center; gap: 8px; min-height: 46px; padding: 0 20px;
  border-radius: 999px; cursor: pointer; font-family: ${fuentes.semi}; font-size: 15px; }
.ad-primario { border: none; background: ${colores.tinta}; color: ${colores.sobreTinta}; }
.ad-peligro { border: none; background: #9B2C1F; color: #FFFFFF; }
.ad-secundario { border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie}; color: ${colores.tinta}; }
.ad-primario:disabled, .ad-peligro:disabled { opacity: 0.5; cursor: default; }
.ad-pestana:focus-visible, .ad-fila:focus-visible, .ad-primario:focus-visible, .ad-secundario:focus-visible, .ad-peligro:focus-visible,
.ad-cerrar:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.ad-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
`;
