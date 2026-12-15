import { BadgeCheck, FileText, MapPin, ShieldOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { type EstadoProfesional, ErrorApi, imagenPrivada, pedir, type TipoNegocio } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import {
  type AccionesFicha,
  CeldaCiudades,
  CeldaDocumento,
  CeldaNombre,
  CeldaSuscripcion,
  type Columna,
  type FilaBase,
  type FiltroExtra,
  fechaRegistro,
  Listado,
  type OpcionFiltro,
} from '@/componentes/web/admin-listado';
import { Suscripcion } from '@/componentes/web/admin-pagos';
import { fechaCorta } from '@/datos/registro-profesional';
import { colores } from '@/tema/tokens';
import { BotonEscribir } from '@/componentes/web/admin-soporte';

/**
 * Revisión de negocios (Sanu Clínica, Farma y Lab) en el panel del equipo: mismas pestañas y mismas
 * decisiones que con los profesionales. Usa los estilos `ad-*` de la página del panel.
 */

interface FilaNegocio extends FilaBase {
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

export const TIPO: Record<TipoNegocio, string> = {
  clinica: 'Clínica',
  farmacia: 'Farmacia',
  laboratorio: 'Laboratorio',
  imagen: 'Centro de imagen',
  traslados: 'Traslados',
  tecnica: 'Servicio técnico',
};

const COLUMNAS: Columna<FilaNegocio>[] = [
  {
    id: 'nombre',
    titulo: 'Negocio',
    orden: ['nombre'],
    celda: (n) => <CeldaNombre id={n.id} nombre={n.nombre} debajo={n.responsable} />,
  },
  { id: 'tipo', titulo: 'Tipo', celda: (n) => TIPO[n.tipo] },
  { id: 'rif', secundaria: true, titulo: 'RIF', celda: (n) => <span className="ad-cifra">{n.rif}</span> },
  { id: 'ciudad', titulo: 'Ciudad', celda: (n) => <CeldaCiudades ciudades={n.ciudades} /> },
  { id: 'documento', titulo: 'Documento', celda: (n) => <CeldaDocumento si={n.documento} /> },
  { id: 'suscripcion', titulo: 'Suscripción', orden: ['vence'], estados: ['aprobado', 'suspendido'], celda: (n) => <CeldaSuscripcion f={n} /> },
  { id: 'registro', titulo: 'Registro', orden: ['reciente', 'antiguo'], celda: (n) => fechaRegistro(n.registradoEn) },
];

const FILTROS: FiltroExtra[] = [
  {
    clave: 'tipo',
    etiqueta: 'Tipo',
    todas: 'Todos los tipos',
    opciones: (o) => ((o.tipos as OpcionFiltro[] | undefined) ?? []).map((t) => ({ ...t, texto: TIPO[t.valor as TipoNegocio] })),
  },
];

const VACIO = {
  pendiente: 'No hay negocios esperando revisión.',
  aprobado: 'Todavía no hay negocios aprobados.',
  rechazado: 'No hay negocios rechazados.',
  suspendido: 'No hay negocios suspendidos.',
};

export function RevisionNegocios({ token }: { token: string }) {
  return (
    <Listado<FilaNegocio>
      token={token}
      ruta="/admin/negocios"
      etiqueta="negocios"
      pista="Buscar por nombre, responsable, RIF, correo o teléfono"
      columnas={COLUMNAS}
      filtros={FILTROS}
      vacio={VACIO}
      ficha={(id, acciones) => <FichaNegocio key={id} token={token} id={id} {...acciones} />}
    />
  );
}

function FichaNegocio({
  token,
  id,
  onCambio,
  onRefrescar,
}: {
  token: string;
  id: string;
} & AccionesFicha) {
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
          <dd>
            {n.correo}
            <BotonEscribir usuarioId={n.id} />
          </dd>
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
          <dd>{fechaRegistro(n.registradoEn)}</dd>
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
