import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Inbox, Search, WifiOff, X } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type EstadoProfesional, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton } from '@/componentes/base';
import { fechaCorta } from '@/datos/registro-profesional';
import { colores, fuentes } from '@/tema/tokens';

/**
 * Lista del panel del equipo (profesionales o negocios): pestañas por estado, buscador, filtros,
 * tabla ordenable con páginas, y el registro elegido en un panel lateral que se recorre con ← y →.
 */

export type Situacion = 'vencida' | 'vence_pronto' | 'prueba' | 'pagada';
export type Orden = 'reciente' | 'antiguo' | 'nombre' | 'vence';

export interface FilaBase {
  id: string;
  nombre: string;
  estado: EstadoProfesional;
  documento: boolean;
  registradoEn: string;
  cubiertoHasta: string | null;
  situacion: Situacion;
  ciudades: string[];
}

interface Respuesta<F> {
  filas: F[];
  total: number;
  pagina: number;
  porPagina: number;
  orden: Orden;
  totales: Record<EstadoProfesional, number>;
}

export interface OpcionFiltro {
  valor: string;
  texto?: string;
  n: number;
}

export interface Opciones {
  ciudades: OpcionFiltro[];
  situaciones: Partial<Record<Situacion, number>>;
  [clave: string]: unknown;
}

export interface Columna<F> {
  id: string;
  titulo: string;
  celda: (f: F) => ReactNode;
  /** Orden que aplica al pulsar el encabezado; con dos, el segundo clic invierte. */
  orden?: [Orden] | [Orden, Orden];
  /** Solo se muestra en estas pestañas. */
  estados?: EstadoProfesional[];
  ancho?: string;
  /** Se oculta en pantallas medianas; el dato sigue en el panel lateral. */
  secundaria?: boolean;
}

export interface FiltroExtra {
  clave: string;
  etiqueta: string;
  /** Lo que se lee sin filtrar: «Todas las profesiones». */
  todas: string;
  opciones: (o: Opciones) => OpcionFiltro[];
}

const PESTANAS: { estado: EstadoProfesional; texto: string }[] = [
  { estado: 'pendiente', texto: 'Por revisar' },
  { estado: 'aprobado', texto: 'Aprobados' },
  { estado: 'rechazado', texto: 'Rechazados' },
  { estado: 'suspendido', texto: 'Suspendidos' },
];

export const SITUACION: Record<Situacion, { texto: string; clase: string }> = {
  vencida: { texto: 'Vencida', clase: 'ad-estado-mal' },
  vence_pronto: { texto: 'Vence pronto', clase: 'ad-estado-ojo' },
  prueba: { texto: 'En prueba', clase: 'ad-estado-info' },
  pagada: { texto: 'Pagada', clase: 'ad-estado-bien' },
};

const POR_PAGINA = 25;

const fecha = new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Caracas' });
export const fechaRegistro = (iso: string) => fecha.format(new Date(iso));

/** Celdas que comparten las dos listas. */
export function CeldaDocumento({ si }: { si: boolean }) {
  return <span className={si ? 'ad-estado ad-estado-bien' : 'ad-estado ad-estado-ojo'}>{si ? 'Subido' : 'Falta'}</span>;
}

export function CeldaSuscripcion({ f }: { f: FilaBase }) {
  const s = SITUACION[f.situacion];
  return (
    <span className="ad-celda-doble">
      <span className={`ad-estado ${s.clase}`}>{s.texto}</span>
      <span className="ad-tenue">{f.cubiertoHasta ? `hasta el ${fechaCorta(f.cubiertoHasta)}` : 'sin suscripción'}</span>
    </span>
  );
}

export function CeldaCiudades({ ciudades }: { ciudades: string[] }) {
  if (ciudades.length === 0) return <span className="ad-tenue">—</span>;
  return (
    <span title={ciudades.join(', ')}>
      {ciudades[0]}
      {ciudades.length > 1 ? <span className="ad-tenue"> +{ciudades.length - 1}</span> : null}
    </span>
  );
}

/** Al abrir el panel lateral: lo que la ficha necesita para avisar de cambios. */
export interface AccionesFicha {
  /** Cambió el estado: se cierra el panel y se recarga la lista. */
  onCambio: () => void;
  /** Cambió algo que se ve en la lista (un pago): se recarga sin cerrar el panel. */
  onRefrescar: () => void;
}

export function Listado<F extends FilaBase>({
  token,
  ruta,
  etiqueta,
  pista,
  columnas,
  filtros,
  vacio,
  ficha,
}: {
  token: string;
  /** `/admin/profesionales` o `/admin/negocios`; las opciones de filtro están en `${ruta}/opciones`. */
  ruta: string;
  /** «profesionales» o «negocios», para lectores de pantalla y textos. */
  etiqueta: string;
  pista: string;
  columnas: Columna<F>[];
  filtros: FiltroExtra[];
  vacio: Record<EstadoProfesional, string>;
  ficha: (id: string, acciones: AccionesFicha) => ReactNode;
}) {
  const [estado, setEstado] = useState<EstadoProfesional>('pendiente');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [valores, setValores] = useState<Record<string, string>>({});
  const [orden, setOrden] = useState<Orden | null>(null);
  const [pagina, setPagina] = useState(1);
  const [version, setVersion] = useState(0);
  const [datos, setDatos] = useState<Respuesta<F> | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [opciones, setOpciones] = useState<Opciones | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const botones = useRef(new Map<string, HTMLButtonElement>());

  // La búsqueda se lanza cuando se deja de escribir.
  useEffect(() => {
    const nuevo = texto.trim();
    if (nuevo === q) return;
    const t = setTimeout(() => {
      setQ(nuevo);
      setPagina(1);
      setElegido(null);
      setCargando(true);
    }, 300);
    return () => clearTimeout(t);
  }, [texto, q]);

  const consulta = useMemo(() => {
    const p = new URLSearchParams({ estado, pagina: String(pagina), porPagina: String(POR_PAGINA) });
    if (q) p.set('q', q);
    if (orden) p.set('orden', orden);
    for (const [clave, valor] of Object.entries(valores)) if (valor) p.set(clave, valor);
    return p.toString();
  }, [estado, pagina, q, orden, valores]);

  useEffect(() => {
    let vigente = true;
    pedir<Respuesta<F>>(`${ruta}?${consulta}`, { token }).then(
      (r) => {
        if (!vigente) return;
        // Si la página se quedó vacía (se aprobó el último de ella), vuelve a la última que tenga.
        if (r.filas.length === 0 && r.total > 0 && r.pagina > 1) {
          setPagina(Math.ceil(r.total / r.porPagina));
          return;
        }
        setDatos(r);
        setError(null);
        setCargando(false);
      },
      (e: unknown) => {
        if (!vigente) return;
        setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar los registros.');
        setCargando(false);
      },
    );
    return () => {
      vigente = false;
    };
  }, [ruta, consulta, token, version]);

  useEffect(() => {
    let vigente = true;
    pedir<Opciones>(`${ruta}/opciones?estado=${estado}`, { token }).then(
      (o) => {
        if (vigente) setOpciones(o);
      },
      () => {
        if (vigente) setOpciones(null);
      },
    );
    return () => {
      vigente = false;
    };
  }, [ruta, estado, token, version]);

  const recargar = useCallback(() => {
    setCargando(true);
    setVersion((v) => v + 1);
  }, []);

  /** Cualquier cambio de filtro vuelve a la primera página y cierra el panel. */
  const filtrar = (cambio: () => void) => {
    cambio();
    setPagina(1);
    setElegido(null);
    setCargando(true);
  };

  const cambiarEstado = (e: EstadoProfesional) =>
    filtrar(() => {
      setEstado(e);
      setOrden(null);
      // La suscripción solo tiene sentido con aprobados y suspendidos.
      setValores(({ suscripcion: _s, ...resto }) => {
        void _s;
        return resto;
      });
    });

  const visibles = columnas.filter((c) => !c.estados || c.estados.includes(estado));
  const filas = datos?.filas ?? [];
  const indice = elegido ? filas.findIndex((f) => f.id === elegido) : -1;
  const conSuscripcion = estado === 'aprobado' || estado === 'suspendido';
  const activos = Object.values(valores).filter(Boolean).length + (q ? 1 : 0);

  const listaFiltros: { clave: string; etiqueta: string; todas: string; opciones: OpcionFiltro[] }[] = [
    ...filtros.map((f) => ({ clave: f.clave, etiqueta: f.etiqueta, todas: f.todas, opciones: opciones ? f.opciones(opciones) : [] })),
    { clave: 'ciudad', etiqueta: 'Ciudad', todas: 'Todas las ciudades', opciones: opciones?.ciudades ?? [] },
    {
      clave: 'documento',
      etiqueta: 'Documento',
      todas: 'Con y sin documento',
      opciones: [
        { valor: 'si', texto: 'Documento subido', n: -1 },
        { valor: 'no', texto: 'Falta el documento', n: -1 },
      ],
    },
    ...(conSuscripcion
      ? [
          {
            clave: 'suscripcion',
            etiqueta: 'Suscripción',
            todas: 'Todas las suscripciones',
            opciones: (Object.keys(SITUACION) as Situacion[]).map((s) => ({
              valor: s,
              texto: SITUACION[s].texto,
              n: opciones?.situaciones[s] ?? 0,
            })),
          },
        ]
      : []),
  ];

  const ordenar = (c: Columna<F>) => {
    if (!c.orden) return;
    const actual = orden ?? datos?.orden;
    const siguiente = c.orden.length === 2 && actual === c.orden[0] ? c.orden[1] : c.orden[0];
    filtrar(() => setOrden(siguiente));
  };

  const cerrar = useCallback(() => {
    const id = elegido;
    setElegido(null);
    if (id) requestAnimationFrame(() => botones.current.get(id)?.focus());
  }, [elegido]);

  const total = datos?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const desde = total === 0 ? 0 : (pagina - 1) * POR_PAGINA + 1;
  const hasta = Math.min(total, pagina * POR_PAGINA);

  return (
    <>
      <style>{CSS_LISTADO}</style>
      <div className="ad-pestanas" role="tablist" aria-label="Estado">
        {PESTANAS.map((p) => (
          <button key={p.estado} type="button" role="tab" aria-selected={estado === p.estado} className="ad-pestana" onClick={() => cambiarEstado(p.estado)}>
            {p.texto}
            {datos ? <span className="ad-cuenta">{datos.totales[p.estado]}</span> : null}
          </button>
        ))}
      </div>

      <div className="ad-herramientas">
        <label className="ad-buscador">
          <Search size={18} color={colores.tenue} strokeWidth={2.2} />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={pista}
            aria-label={`Buscar ${etiqueta}`}
          />
          {texto ? (
            <button type="button" className="ad-limpiar-busqueda" aria-label="Borrar la búsqueda" onClick={() => setTexto('')}>
              <X size={16} color={colores.tenue} strokeWidth={2.4} />
            </button>
          ) : null}
        </label>
        <div className="ad-filtros">
          {listaFiltros.map((f) => (
            <select
              key={f.clave}
              className="ad-filtro"
              data-activo={valores[f.clave] ? 'si' : undefined}
              aria-label={f.etiqueta}
              value={valores[f.clave] ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                filtrar(() => setValores((anteriores) => ({ ...anteriores, [f.clave]: v })));
              }}>
              <option value="">{f.todas}</option>
              {f.opciones.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto ?? o.valor}
                  {o.n >= 0 ? ` (${o.n})` : ''}
                </option>
              ))}
            </select>
          ))}
          {activos > 0 ? (
            <button
              type="button"
              className="ad-quitar-filtros"
              onClick={() =>
                filtrar(() => {
                  setValores({});
                  setTexto('');
                  setQ('');
                })
              }>
              Quitar filtros
            </button>
          ) : null}
        </div>
      </div>

      {error && !datos ? (
        <Aviso icono={WifiOff} titulo="No pudimos cargar los registros" texto={error} accion={<Boton titulo="Reintentar" variante="secundario" onPress={recargar} />} />
      ) : (
        <div className="ad-tabla-marco" aria-busy={cargando}>
          <table className="ad-tabla" aria-label={etiqueta}>
            <thead>
              <tr>
                {visibles.map((c) => {
                  const actual = orden ?? datos?.orden;
                  const activa = c.orden?.includes(actual as Orden);
                  return (
                    <th
                      key={c.id}
                      scope="col"
                      className={c.secundaria ? 'ad-secundaria' : undefined}
                      style={c.ancho ? { width: c.ancho } : undefined}
                      aria-sort={activa ? (actual === 'antiguo' || actual === 'nombre' || actual === 'vence' ? 'ascending' : 'descending') : undefined}>
                      {c.orden ? (
                        <button type="button" className="ad-orden" data-activa={activa ? 'si' : undefined} onClick={() => ordenar(c)}>
                          {c.titulo}
                          {activa ? (
                            actual === 'reciente' ? (
                              <ArrowDown size={14} color={colores.tinta} strokeWidth={2.4} />
                            ) : (
                              <ArrowUp size={14} color={colores.tinta} strokeWidth={2.4} />
                            )
                          ) : null}
                        </button>
                      ) : (
                        c.titulo
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id} aria-selected={elegido === f.id} onClick={() => setElegido(f.id)}>
                  {visibles.map((c, i) => (
                    <td key={c.id} data-columna={c.titulo} className={c.secundaria ? 'ad-secundaria' : undefined}>
                      {i === 0 ? (
                        <button
                          type="button"
                          className="ad-abrir"
                          ref={(b) => {
                            if (b) botones.current.set(f.id, b);
                            else botones.current.delete(f.id);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setElegido(f.id);
                          }}>
                          {c.celda(f)}
                        </button>
                      ) : (
                        c.celda(f)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {datos && filas.length === 0 ? (
            <div className="ad-sin-filas">
              <Inbox size={22} color={colores.tenue} strokeWidth={2} />
              <p>{activos > 0 ? 'Ningún registro coincide con la búsqueda o los filtros.' : vacio[estado]}</p>
            </div>
          ) : null}
          {!datos ? <div className="ad-sin-filas"><p>Cargando…</p></div> : null}
          {total > 0 ? (
            <div className="ad-paginas">
              <span>
                {desde}–{hasta} de {total}
              </span>
              <div>
                <button
                  type="button"
                  className="ad-pagina"
                  disabled={pagina <= 1}
                  aria-label="Página anterior"
                  onClick={() => {
                    setElegido(null);
                    setCargando(true);
                    setPagina((n) => n - 1);
                  }}>
                  <ChevronLeft size={18} color={colores.tinta} strokeWidth={2.2} />
                </button>
                <span>
                  Página {pagina} de {paginas}
                </span>
                <button
                  type="button"
                  className="ad-pagina"
                  disabled={pagina >= paginas}
                  aria-label="Página siguiente"
                  onClick={() => {
                    setElegido(null);
                    setCargando(true);
                    setPagina((n) => n + 1);
                  }}>
                  <ChevronRight size={18} color={colores.tinta} strokeWidth={2.2} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {elegido && indice >= 0 ? (
        <Cajon
          titulo={filas[indice].nombre}
          posicion={`${desde + indice} de ${total}`}
          anterior={indice > 0 ? () => setElegido(filas[indice - 1].id) : null}
          siguiente={indice < filas.length - 1 ? () => setElegido(filas[indice + 1].id) : null}
          onCerrar={cerrar}>
          {ficha(elegido, {
            onCambio: () => {
              setElegido(null);
              recargar();
            },
            onRefrescar: recargar,
          })}
        </Cajon>
      ) : null}
    </>
  );
}

/** Panel lateral con el registro elegido. Esc lo cierra; ← y → pasan al anterior o al siguiente. */
function Cajon({
  titulo,
  posicion,
  anterior,
  siguiente,
  onCerrar,
  children,
}: {
  titulo: string;
  posicion: string;
  anterior: (() => void) | null;
  siguiente: (() => void) | null;
  onCerrar: () => void;
  children: ReactNode;
}) {
  const caja = useRef<HTMLElement>(null);

  useEffect(() => {
    caja.current?.focus();
    const previo = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previo;
    };
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCerrar();
        return;
      }
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.key === 'ArrowLeft' && anterior) {
        e.preventDefault();
        anterior();
      } else if (e.key === 'ArrowRight' && siguiente) {
        e.preventDefault();
        siguiente();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [anterior, siguiente, onCerrar]);

  // Al pasar a otro registro, se vuelve arriba.
  useEffect(() => {
    caja.current?.scrollTo({ top: 0 });
  }, [titulo]);

  return (
    <>
      <div className="ad-velo" onClick={onCerrar} aria-hidden />
      <aside ref={caja} className="ad-cajon" role="dialog" aria-modal="true" aria-label={`Registro de ${titulo}`} tabIndex={-1}>
        <div className="ad-cajon-barra">
          <div className="ad-cajon-navegar">
            <button type="button" className="ad-pagina" disabled={!anterior} onClick={anterior ?? undefined} aria-label="Registro anterior" title="Anterior (←)">
              <ChevronLeft size={18} color={colores.tinta} strokeWidth={2.2} />
            </button>
            <button type="button" className="ad-pagina" disabled={!siguiente} onClick={siguiente ?? undefined} aria-label="Registro siguiente" title="Siguiente (→)">
              <ChevronRight size={18} color={colores.tinta} strokeWidth={2.2} />
            </button>
            <span>{posicion}</span>
          </div>
          <button type="button" className="ad-pagina" aria-label="Cerrar" title="Cerrar (Esc)" onClick={onCerrar}>
            <X size={18} color={colores.tinta} strokeWidth={2.2} />
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}

const CSS_LISTADO = `
.ad-pestanas { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 16px; border-bottom: 1px solid ${colores.linea}; }
.ad-pestana { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 14px; margin-bottom: -1px;
  border: none; border-bottom: 2.5px solid transparent; background: none; font-family: ${fuentes.semi}; font-size: 15px;
  color: ${colores.tenue}; cursor: pointer; }
.ad-pestana:hover { color: ${colores.tinta}; }
.ad-pestana[aria-selected="true"] { color: ${colores.tinta}; border-bottom-color: ${colores.tinta}; }
.ad-cuenta { min-width: 24px; padding: 0 7px; border-radius: 999px; background: ${colores.superficie2}; color: ${colores.tinta2};
  font-size: 12px; line-height: 22px; text-align: center; font-variant-numeric: tabular-nums; }
.ad-pestana[aria-selected="true"] .ad-cuenta { background: ${colores.tinta}; color: ${colores.sobreTinta}; }

.ad-herramientas { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px; }
.ad-buscador { flex: 1 1 280px; max-width: 420px; display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 12px;
  border-radius: 12px; border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie}; }
.ad-buscador:focus-within { border-color: ${colores.tinta}; box-shadow: 0 0 0 3px ${colores.aguaSuave}; }
.ad-buscador input { flex: 1; min-width: 0; border: none; outline: none; background: none; font-family: ${fuentes.media};
  font-size: 15px; color: ${colores.tinta}; }
.ad-buscador input::-webkit-search-cancel-button { display: none; }
.ad-limpiar-busqueda { display: grid; place-items: center; width: 26px; height: 26px; border: none; border-radius: 999px;
  background: ${colores.superficie2}; cursor: pointer; }
.ad-filtros { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.ad-filtro { height: 42px; max-width: 220px; padding: 0 12px; border-radius: 12px; border: 1px solid ${colores.linea};
  background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta2}; cursor: pointer; }
.ad-filtro[data-activo="si"] { border-color: ${colores.tinta}; color: ${colores.tinta}; background: ${colores.aguaSuave}; }
.ad-quitar-filtros { height: 42px; padding: 0 12px; border: none; background: none; font-family: ${fuentes.semi}; font-size: 14px;
  color: ${colores.tinta}; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }

.ad-tabla-marco { border-radius: 16px; border: 1px solid ${colores.linea}; background: ${colores.superficie}; overflow: hidden;
  transition: opacity 120ms ease-out; }
.ad-tabla-marco[aria-busy="true"] { opacity: 0.6; }
.ad-tabla { width: 100%; border-collapse: collapse; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.ad-tabla th { position: sticky; top: 0; padding: 0 14px; height: 42px; text-align: left; background: ${colores.superficie2};
  border-bottom: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-weight: normal; font-size: 12px;
  letter-spacing: 0.3px; text-transform: uppercase; color: ${colores.tenue}; white-space: nowrap; }
.ad-orden { display: inline-flex; align-items: center; gap: 4px; padding: 0; border: none; background: none; cursor: pointer;
  font: inherit; letter-spacing: inherit; text-transform: inherit; color: inherit; }
.ad-orden:hover, .ad-orden[data-activa="si"] { color: ${colores.tinta}; }
.ad-tabla td { padding: 10px 14px; border-bottom: 1px solid ${colores.linea}; vertical-align: middle; }
.ad-tabla tbody tr { cursor: pointer; }
.ad-tabla tbody tr:last-child td { border-bottom: none; }
.ad-tabla tbody tr:hover { background: ${colores.superficie2}; }
.ad-tabla tbody tr[aria-selected="true"] { background: ${colores.aguaSuave}; }
.ad-abrir { display: grid; gap: 1px; padding: 0; border: none; background: none; text-align: left; cursor: pointer; font: inherit; color: inherit; }
.ad-abrir:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 4px; border-radius: 6px; }
.ad-nombre { font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; }
.ad-tenue { color: ${colores.tenue}; font-size: 13px; }
.ad-celda-doble { display: grid; gap: 3px; justify-items: start; }
.ad-celda-doble .ad-tenue { white-space: nowrap; }
.ad-estado { display: inline-block; padding: 2px 9px; border-radius: 999px; font-family: ${fuentes.semi}; font-size: 12px; white-space: nowrap; }
.ad-estado-bien { background: #D4EEDB; color: #1D6B3A; }
.ad-estado-ojo { background: #FBE6BF; color: #7A4F00; }
.ad-estado-mal { background: #F6DAD5; color: #9B2C1F; }
.ad-estado-info { background: ${colores.aguaSuave}; color: ${colores.tinta}; }
.ad-sin-filas { display: grid; justify-items: center; gap: 8px; padding: 40px 20px; text-align: center; }
.ad-sin-filas p { margin: 0; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tenue}; }
.ad-paginas { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 14px;
  border-top: 1px solid ${colores.linea}; background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 14px;
  color: ${colores.tinta2}; font-variant-numeric: tabular-nums; }
.ad-paginas > div { display: flex; align-items: center; gap: 10px; }
.ad-pagina { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; border: 1px solid ${colores.linea};
  background: ${colores.superficie}; cursor: pointer; }
.ad-pagina:disabled { opacity: 0.4; cursor: default; }
.ad-pestana:focus-visible, .ad-pagina:focus-visible, .ad-filtro:focus-visible, .ad-orden:focus-visible, .ad-quitar-filtros:focus-visible {
  outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }

.ad-velo { position: fixed; inset: 0; z-index: 40; background: rgba(15, 23, 42, 0.28); animation: ad-aparece 160ms ease-out; }
.ad-cajon { position: fixed; top: 0; right: 0; bottom: 0; z-index: 41; width: min(640px, 100vw); overflow-y: auto;
  background: ${colores.superficie}; box-shadow: -24px 0 48px -24px rgba(15, 23, 42, 0.35); outline: none;
  animation: ad-entra 220ms cubic-bezier(0.32, 0.72, 0, 1); }
.ad-cajon-barra { position: sticky; top: 0; z-index: 1; display: flex; justify-content: space-between; align-items: center; gap: 10px;
  padding: 12px 20px; background: ${colores.superficie}; border-bottom: 1px solid ${colores.linea}; }
.ad-cajon-navegar { display: flex; align-items: center; gap: 8px; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue};
  font-variant-numeric: tabular-nums; }
.ad-cajon .ad-ficha { margin: 0; border: none; border-radius: 0; background: none; }
@keyframes ad-entra { from { transform: translateX(32px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes ad-aparece { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .ad-velo, .ad-cajon { animation: none; } .ad-tabla-marco { transition: none; } }

@media (max-width: 1100px) { .ad-tabla .ad-secundaria { display: none; } }
@media (max-width: 760px) {
  .ad-buscador { max-width: none; }
  .ad-filtros { width: 100%; }
  .ad-filtro { flex: 1 1 calc(50% - 8px); min-width: 0; max-width: none; height: 40px; font-size: 13px; }
  .ad-tabla thead { display: none; }
  .ad-tabla, .ad-tabla tbody, .ad-tabla tr, .ad-tabla td { display: block; }
  .ad-tabla tr { padding: 12px 14px; border-bottom: 1px solid ${colores.linea}; }
  .ad-tabla td { display: flex; justify-content: space-between; gap: 12px; padding: 3px 0; border: none; }
  .ad-tabla td::before { content: attr(data-columna); font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tenue}; }
  .ad-tabla td:first-child { padding-bottom: 6px; }
  .ad-tabla td:first-child::before { content: none; }
}
`;
