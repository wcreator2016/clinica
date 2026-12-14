import { BadgeCheck, FileText, Inbox, MapPin, ShieldOff, WifiOff, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { type EstadoProfesional, ErrorApi, imagenPrivada, pedir, type TipoNegocio } from '@/api/cliente';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { Suscripcion, textoVencimiento } from '@/componentes/web/admin-pagos';
import { fechaCorta } from '@/datos/registro-profesional';
import { colores } from '@/tema/tokens';

/**
 * Revisión de negocios (Sanu Clínica, Farma y Lab) en el panel del equipo: mismas pestañas y mismas
 * decisiones que con los profesionales. Usa los estilos `ad-*` de la página del panel.
 */

interface FilaNegocio {
  id: string;
  responsable: string;
  correo: string;
  telefono: string | null;
  registradoEn: string;
  tipo: TipoNegocio;
  estado: EstadoProfesional;
  rif: string;
  documento: boolean;
  motivo: string | null;
  revisadoEn: string | null;
  pruebaHasta: string | null;
  nombre: string;
  slug: string;
  telefonoNegocio: string | null;
  whatsapp: string | null;
  descripcion: string | null;
  horario: string | null;
  ciudad: string | null;
  lugares: number;
  pagadoHasta: string | null;
  cubiertoHasta: string | null;
}

interface DetalleNegocio extends FilaNegocio {
  sedes: { nombre: string; direccion: string | null; ciudad: string | null; lat: number | null; lng: number | null }[];
}

type Pestana = EstadoProfesional | 'vencen';

const DIAS_AVISO = 14;

const PESTANAS: { estado: Pestana; texto: string }[] = [
  { estado: 'pendiente', texto: 'Por revisar' },
  { estado: 'aprobado', texto: 'Aprobados' },
  { estado: 'rechazado', texto: 'Rechazados' },
  { estado: 'suspendido', texto: 'Suspendidos' },
  { estado: 'vencen', texto: 'Por vencer' },
];

const TIPO: Record<TipoNegocio, string> = {
  clinica: 'Clínica',
  farmacia: 'Farmacia',
  laboratorio: 'Laboratorio',
  imagen: 'Centro de imagen',
  traslados: 'Traslados',
  tecnica: 'Servicio técnico',
};

const fecha = new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Caracas' });

async function traerLista(p: Pestana, token: string): Promise<{ negocios: FilaNegocio[]; totales?: Record<EstadoProfesional, number> }> {
  if (p === 'vencen') return { negocios: await pedir<FilaNegocio[]>(`/admin/negocios/por-vencer?dias=${DIAS_AVISO}`, { token }) };
  return pedir(`/admin/negocios?estado=${p}`, { token });
}

export function RevisionNegocios({ token }: { token: string }) {
  const ancho = useWindowDimensions().width >= 1100;
  const [estado, setEstado] = useState<Pestana>('pendiente');
  const [lista, setLista] = useState<FilaNegocio[] | null>(null);
  const [totales, setTotales] = useState<Record<EstadoProfesional, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);

  const cargar = useCallback(
    async (e: Pestana) => {
      try {
        const r = await traerLista(e, token);
        setLista(r.negocios);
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
        setLista(r.negocios);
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

  const ficha = (id: string) => (
    <FichaNegocio
      key={id}
      token={token}
      id={id}
      onCerrar={() => setElegido(null)}
      onCambio={() => {
        setElegido(null);
        void cargar(estado);
      }}
      onRefrescar={() => void cargar(estado)}
    />
  );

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
              ? 'No hay negocios esperando revisión.'
              : estado === 'vencen'
                ? `Ninguna suscripción vence en los próximos ${DIAS_AVISO} días.`
                : 'No hay negocios en este estado.'
          }
        />
      ) : (
        <div className="ad-cuerpo" style={{ gridTemplateColumns: ancho ? 'minmax(0, 2fr) minmax(0, 3fr)' : '1fr' }}>
          <ul className="ad-lista" aria-label="Negocios">
            {lista.map((n) => (
              <li key={n.id}>
                <button type="button" className="ad-fila" aria-current={elegido === n.id} onClick={() => setElegido(n.id)}>
                  <span className="ad-fila-nombre">{n.nombre}</span>
                  <span className="ad-fila-datos">
                    {TIPO[n.tipo]}
                    {n.ciudad ? ` en ${n.ciudad}` : ''} ·{' '}
                    {estado === 'vencen' || estado === 'aprobado'
                      ? textoVencimiento(n.cubiertoHasta)
                      : `registrado el ${fecha.format(new Date(n.registradoEn))}`}
                  </span>
                  {estado === 'vencen' ? (
                    <span className="ad-fila-datos">
                      {n.telefono ?? 'Sin teléfono'} · {n.correo}
                    </span>
                  ) : null}
                  <span className="ad-fila-sellos">
                    <span className={n.documento ? 'ad-sello ad-sello-si' : 'ad-sello'}>{n.documento ? 'Con documento' : 'Sin documento'}</span>
                    {n.tipo === 'clinica' ? (
                      <span className={n.lugares > 0 ? 'ad-sello ad-sello-si' : 'ad-sello'}>{n.lugares === 1 ? '1 sede' : `${n.lugares} sedes`}</span>
                    ) : null}
                  </span>
                </button>
                {!ancho && elegido === n.id ? ficha(n.id) : null}
              </li>
            ))}
          </ul>
          {ancho ? elegido ? ficha(elegido) : <div className="ad-vacio">Elige un registro para revisarlo.</div> : null}
        </div>
      )}
    </>
  );
}

function FichaNegocio({
  token,
  id,
  onCerrar,
  onCambio,
  onRefrescar,
}: {
  token: string;
  id: string;
  onCerrar: () => void;
  onCambio: () => void;
  onRefrescar: () => void;
}) {
  const [n, setN] = useState<DetalleNegocio | null>(null);
  const [imagen, setImagen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accion, setAccion] = useState<'aprobar' | 'rechazar' | 'suspender' | null>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    let url: string | null = null;
    pedir<DetalleNegocio>(`/admin/negocios/${id}`, { token })
      .then(async (d) => {
        if (!vigente) return;
        setN(d);
        if (d.documento) {
          url = await imagenPrivada(`/admin/negocios/${id}/documento`, token);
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
      await pedir(`/admin/negocios/${id}/${accion}`, {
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

  if (!n) {
    return <section className="ad-ficha">{error ? <p className="ad-error">{error}</p> : <Cargando />}</section>;
  }
  const sinSedes = n.tipo === 'clinica' && n.sedes.length === 0;

  return (
    <section className="ad-ficha" aria-labelledby="ad-ficha-nombre">
      <div className="ad-ficha-cabeza">
        <div>
          <h2 id="ad-ficha-nombre">{n.nombre}</h2>
          <p>
            {TIPO[n.tipo]}
            {n.ciudad ? ` · ${n.ciudad}` : ''}
          </p>
        </div>
        <button type="button" className="ad-cerrar" aria-label="Cerrar" onClick={onCerrar}>
          <X size={18} color={colores.tinta} strokeWidth={2.2} />
        </button>
      </div>

      <dl className="ad-datos">
        <div>
          <dt>RIF</dt>
          <dd className="ad-destacado">{n.rif}</dd>
        </div>
        <div>
          <dt>Responsable</dt>
          <dd>{n.responsable}</dd>
        </div>
        <div>
          <dt>Correo</dt>
          <dd>{n.correo}</dd>
        </div>
        <div>
          <dt>Teléfono</dt>
          <dd>{n.telefono ?? '—'}</dd>
        </div>
        <div>
          <dt>Teléfono del negocio</dt>
          <dd>{n.telefonoNegocio ?? '—'}</dd>
        </div>
        {n.horario ? (
          <div>
            <dt>Horario</dt>
            <dd>{n.horario}</dd>
          </div>
        ) : null}
        <div>
          <dt>Registrado</dt>
          <dd>{fecha.format(new Date(n.registradoEn))}</dd>
        </div>
        {n.pruebaHasta ? (
          <div>
            <dt>Prueba gratis</dt>
            <dd>Hasta el {fechaCorta(n.pruebaHasta)}</dd>
          </div>
        ) : null}
      </dl>
      {n.motivo ? <p className="ad-motivo">Último motivo: {n.motivo}</p> : null}

      <div className="ad-bloque">
        <h3>
          <FileText size={16} color={colores.tinta} strokeWidth={2.2} /> RIF o permiso sanitario
        </h3>
        {imagen ? (
          <a href={imagen} target="_blank" rel="noreferrer" className="ad-documento" title="Abrir a tamaño completo">
            <img src={imagen} alt={`Documento de ${n.nombre}`} />
          </a>
        ) : n.documento ? (
          <Cargando />
        ) : (
          <p className="ad-nota">Aún no ha subido la foto del RIF o del permiso: no se puede aprobar.</p>
        )}
      </div>

      <div className="ad-bloque">
        <h3>
          <MapPin size={16} color={colores.tinta} strokeWidth={2.2} /> {n.tipo === 'clinica' ? 'Sedes' : 'Dónde está'}
        </h3>
        {sinSedes ? (
          <p className="ad-nota">Todavía no ha marcado sedes: no se puede aprobar.</p>
        ) : (
          <ul className="ad-lugares">
            {n.sedes.map((l, i) => (
              <li key={i}>
                <strong>{l.nombre}</strong> — {l.direccion ?? 'sin dirección'}
                {l.ciudad ? `, ${l.ciudad}` : ''}{' '}
                {l.lat !== null && l.lng !== null ? (
                  <a href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=17/${l.lat}/${l.lng}`} target="_blank" rel="noreferrer">
                    Ver en el mapa
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {n.estado === 'aprobado' || n.estado === 'suspendido' ? (
        <Suscripcion token={token} profesional={n} de="negocios" onCambio={onRefrescar} />
      ) : null}

      {accion === 'rechazar' || accion === 'suspender' ? (
        <label className="ad-campo">
          {accion === 'rechazar' ? 'Qué debe corregir (lo verá el negocio)' : 'Motivo de la suspensión (lo verá el negocio)'}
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
            {n.estado === 'pendiente' || n.estado === 'suspendido' ? (
              <button type="button" className="ad-primario" disabled={!n.documento || sinSedes} onClick={() => setAccion('aprobar')}>
                <BadgeCheck size={18} color={colores.sobreTinta} strokeWidth={2.2} />
                {n.estado === 'suspendido' ? 'Reactivar' : 'Aprobar'}
              </button>
            ) : null}
            {n.estado === 'pendiente' ? (
              <button type="button" className="ad-secundario" onClick={() => setAccion('rechazar')}>
                Rechazar
              </button>
            ) : null}
            {n.estado === 'aprobado' ? (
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
