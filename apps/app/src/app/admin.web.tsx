import { BadgeCheck, FileText, MapPin, ShieldCheck, ShieldOff } from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { type EstadoProfesional, ErrorApi, imagenPrivada, pedir } from '@/api/cliente';
import { Aviso, Cargando, Pantalla, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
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
  Pildora,
} from '@/componentes/web/admin-listado';
import { RevisionNegocios } from '@/componentes/web/admin-negocios';
import { BotonEscribir, AvisosGenerales } from '@/componentes/web/admin-soporte';
import { MetricasPiloto } from '@/componentes/web/admin-metricas';
import { Suscripcion } from '@/componentes/web/admin-pagos';
import { PaginaWeb } from '@/componentes/web/marco';
import { DIAS_PRUEBA, fechaCorta } from '@/datos/registro-profesional';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes, tonoSombra, sombrasWeb } from '@/tema/tokens';

interface FilaProfesional extends FilaBase {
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

const COLUMNAS: Columna<FilaProfesional>[] = [
  {
    id: 'nombre',
    titulo: 'Profesional',
    orden: ['nombre'],
    celda: (p) => <CeldaNombre id={p.id} nombre={p.nombre} debajo={p.correo} />,
  },
  { id: 'profesion', titulo: 'Profesión', celda: (p) => p.titulo },
  { id: 'matricula', secundaria: true, titulo: 'Registro profesional', celda: (p) => <span className="ad-cifra">{p.matricula ?? '—'}</span> },
  { id: 'ciudad', titulo: 'Ciudad', celda: (p) => <CeldaCiudades ciudades={p.ciudades} /> },
  { id: 'documento', titulo: 'Documento', celda: (p) => <CeldaDocumento si={p.documento} /> },
  {
    id: 'lugares',
    secundaria: true,
    titulo: 'Lugares',
    celda: (p) => (p.consultorios > 0 ? p.consultorios : <Pildora tono="ojo">Ninguno</Pildora>),
  },
  { id: 'suscripcion', titulo: 'Suscripción', orden: ['vence'], estados: ['aprobado', 'suspendido'], celda: (p) => <CeldaSuscripcion f={p} /> },
  { id: 'registro', titulo: 'Registro', orden: ['reciente', 'antiguo'], celda: (p) => fechaRegistro(p.registradoEn) },
];

const FILTROS: FiltroExtra[] = [
  { clave: 'profesion', etiqueta: 'Profesión', todas: 'Todas las profesiones', opciones: (o) => (o.profesiones as OpcionFiltro[] | undefined) ?? [] },
];

const VACIO = {
  pendiente: 'No hay registros esperando revisión.',
  aprobado: 'Todavía no hay profesionales aprobados.',
  rechazado: 'No hay registros rechazados.',
  suspendido: 'No hay profesionales suspendidos.',
};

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

type Grupo = 'profesionales' | 'negocios' | 'metricas' | 'avisos';

const GRUPOS: { id: Grupo; pestana: string; titulo: string }[] = [
  { id: 'profesionales', pestana: 'Profesionales', titulo: 'Registros de profesionales' },
  { id: 'negocios', pestana: 'Negocios y servicios', titulo: 'Registros de negocios' },
  { id: 'metricas', pestana: 'Métricas', titulo: 'Métricas del piloto' },
  { id: 'avisos', pestana: 'Avisos generales', titulo: 'Avisos generales' },
];

/**
 * Arriba, qué se revisa: profesionales (Sanu Pro) o negocios (Clínica, Farma, Lab, Traslados y Técnica);
 * además, las métricas del piloto y los avisos generales a un grupo.
 */
function PanelAdmin({ token }: { token: string }) {
  const [grupo, setGrupo] = useState<Grupo>('profesionales');
  return (
    <PaginaWeb ancho={1280}>
      <style>{CSS}</style>
      <header className="ad-cabeza">
        <div className="ad-cabeza-texto">
          <span className="ad-etiqueta">
            <ShieldCheck size={14} color={colores.agua} strokeWidth={2.4} />
            Equipo de Sanu
          </span>
          <h1>{GRUPOS.find((g) => g.id === grupo)?.titulo}</h1>
          <p>
            {grupo === 'metricas' ? (
              'Cómo va el piloto: citas atendidas, reservas, dónde faltan horas y cómo responden Traslados y Técnica. Solo cuentas, sin datos de nadie.'
            ) : grupo === 'avisos' ? (
              'Un aviso a pacientes, profesionales o negocios, de todo el país o de una ciudad. Les llega a la Bandeja, en Avisos. Para hablar con una persona, usa «Escribirle» en su ficha o tu Bandeja.'
            ) : (
              <>
                {grupo === 'profesionales'
                  ? 'Comprueba que el nombre y el número de registro del documento coinciden con los datos.'
                  : 'Comprueba que la razón social y el RIF del documento coinciden con los datos, y que sus lugares están bien marcados.'}{' '}
                Al aprobar, la ficha se publica con {DIAS_PRUEBA} días de prueba gratis.
              </>
            )}
          </p>
        </div>
        <div className="ad-grupos" role="tablist" aria-label="Qué revisar">
          {GRUPOS.map((g) => (
            <button key={g.id} type="button" role="tab" aria-selected={grupo === g.id} className="ad-grupo" onClick={() => setGrupo(g.id)}>
              {g.pestana}
            </button>
          ))}
        </div>
      </header>
      {grupo === 'profesionales' ? (
        <PanelRevision token={token} />
      ) : grupo === 'negocios' ? (
        <RevisionNegocios token={token} />
      ) : grupo === 'metricas' ? (
        <MetricasPiloto token={token} />
      ) : (
        <AvisosGenerales token={token} />
      )}
    </PaginaWeb>
  );
}

function PanelRevision({ token }: { token: string }) {
  return (
    <Listado<FilaProfesional>
      token={token}
      ruta="/admin/profesionales"
      etiqueta="profesionales"
      pista="Buscar por nombre, cédula, registro, correo o teléfono"
      columnas={COLUMNAS}
      filtros={FILTROS}
      vacio={VACIO}
      ficha={(id, acciones) => <Ficha key={id} token={token} id={id} {...acciones} />}
    />
  );
}

function Ficha({
  token,
  id,
  onCambio,
  onRefrescar,
}: {
  token: string;
  id: string;
} & AccionesFicha) {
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
          <dd>
            {p.correo}
            <BotonEscribir usuarioId={p.id} />
          </dd>
        </div>
        <div>
          <dt>Teléfono</dt>
          <dd>{p.telefono ?? '—'}</dd>
        </div>
        <div>
          <dt>Registrado</dt>
          <dd>{fechaRegistro(p.registradoEn)}</dd>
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
.ad-grupos { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 999px;
  background: ${colores.superficie2}; box-shadow: inset 0 0 0 1px rgba(${tonoSombra}, 0.08); }
.ad-grupo { min-height: 40px; padding: 0 18px; border-radius: 999px; border: none; background: none; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta2}; }
.ad-grupo[aria-selected="true"] { background: ${colores.superficie}; color: ${colores.tinta};
  box-shadow: 0 1px 2px rgba(${tonoSombra}, 0.08), 0 4px 12px -6px rgba(${tonoSombra}, 0.25); }
.ad-grupo:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.ad-cabeza { padding: 28px 0 20px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; }
.ad-cabeza-texto { display: grid; gap: 6px; }
.ad-cifra { font-variant-numeric: tabular-nums; white-space: nowrap; }
.ad-etiqueta { display: inline-flex; align-items: center; gap: 6px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.aguaTexto}; }
.ad-cabeza h1 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 32px; letter-spacing: -0.8px; color: ${colores.tinta}; }
.ad-cabeza p { margin: 0; max-width: 720px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tinta2}; }
.ad-ficha { padding: 24px; border-radius: 24px; background: ${colores.superficie}; border: 1px solid ${colores.linea};
  display: grid; gap: 18px; margin-top: 8px; }
.ad-ficha-cabeza { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.ad-ficha-cabeza h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 24px; color: ${colores.tinta}; }
.ad-ficha-cabeza p { margin: 2px 0 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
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
.ad-primario { border: none; background: ${colores.relleno}; color: ${colores.sobreTinta}; box-shadow: ${sombrasWeb.brillo}; }
.ad-peligro { border: none; background: #9B2C1F; color: #FFFFFF; }
.ad-secundario { border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie}; color: ${colores.tinta}; }
.ad-primario:disabled, .ad-peligro:disabled { opacity: 0.5; cursor: default; }
.ad-primario:focus-visible, .ad-secundario:focus-visible, .ad-peligro:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.ad-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
`;
