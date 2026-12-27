import { Check, ChevronDown, HeartPulse, MapPin, Search, Stethoscope, X, type LucideIcon } from 'lucide-react-native';
import { type CSSProperties, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { colorDe } from '@/componentes/web/profesionales/al-entrar';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';

type Opcion = { valor: string; nombre: string };

/**
 * Barra de filtros del directorio (solo web): una cápsula flotante con el buscador y los desplegables
 * de profesión, especialidad y ciudad como segmentos. Al escribir o elegir, la cápsula se enciende con un borde
 * de luz que gira; un filtro elegido pinta su icono. Los desplegables abren una lista propia, accesible
 * con teclado y lector de pantalla.
 */
export function FiltrosDirectorio({
  q,
  onQ,
  placeholder,
  profesiones = null,
  profesion = null,
  onProfesion,
  etiquetaEspecialidad = 'Especialidad',
  especialidades,
  especialidad,
  onEspecialidad,
  ciudades,
  ciudad,
  onCiudad,
  estrecho,
  etiquetaBusqueda = 'Buscar en el directorio',
}: {
  q: string;
  onQ: (q: string) => void;
  placeholder: string;
  /** Sin lista no se muestra el desplegable de profesión (por ejemplo, en clínicas o en el mapa). */
  profesiones?: Opcion[] | null;
  profesion?: string | null;
  onProfesion?: (v: string | null) => void;
  /** «Especialidad» para los médicos; «Servicio» para el resto de profesiones. */
  etiquetaEspecialidad?: string;
  /** Sin lista no se muestra el desplegable de especialidad (por ejemplo, en clínicas). */
  especialidades: Opcion[] | null;
  especialidad: string | null;
  onEspecialidad: (v: string | null) => void;
  ciudades: string[];
  ciudad: string | null;
  onCiudad: (v: string | null) => void;
  estrecho: boolean;
  /** Nombre del buscador para el lector de pantalla. */
  etiquetaBusqueda?: string;
}) {
  const azul = colorDe(0);
  return (
    <div className={`fd${estrecho ? ' fd-estrecho' : ''}${especialidades ? '' : ' fd-dos'}`} role="search">
      <style>{CSS_FILTROS}</style>
      <label className={`fd-segmento fd-buscar${q ? ' fd-lleno' : ''}`} style={vars(azul)}>
        <span className="fd-icono" aria-hidden>
          <Search size={17} color={q ? colores.superficie : azul.tono} strokeWidth={2.4} />
        </span>
        <span className="fd-cuerpo">
          <span className="fd-etiqueta">Buscar</span>
          <input
            id="buscar-directorio"
            name="buscar"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            className="fd-entrada"
            value={q}
            onChange={(e) => onQ(e.target.value)}
            placeholder={placeholder}
            aria-label={etiquetaBusqueda}
            maxLength={100}
          />
        </span>
        {q ? (
          <button type="button" className="fd-borrar" onClick={() => onQ('')} aria-label="Borrar búsqueda">
            <X size={14} color={colores.tinta} strokeWidth={2.6} />
          </button>
        ) : null}
      </label>

      {profesiones && onProfesion ? (
        <Desplegable
          etiqueta="Profesión"
          todas="Todas las profesiones"
          icono={HeartPulse}
          color={2}
          opciones={profesiones}
          valor={profesion}
          onCambiar={onProfesion}
        />
      ) : null}

      {especialidades ? (
        <Desplegable
          etiqueta={etiquetaEspecialidad}
          todas={etiquetaEspecialidad === 'Especialidad' ? 'Todas las especialidades' : 'Todos los servicios'}
          icono={Stethoscope}
          color={1}
          opciones={especialidades}
          valor={especialidad}
          onCambiar={onEspecialidad}
        />
      ) : null}

      <Desplegable
        etiqueta="Ciudad"
        todas="Todas las ciudades"
        icono={MapPin}
        color={4}
        opciones={ciudades.map((c) => ({ valor: c, nombre: c }))}
        valor={ciudad}
        onCambiar={onCiudad}
      />
    </div>
  );
}

/**
 * Desplegable propio (el del navegador no se puede pintar): un botón que abre una lista flotante con
 * el patrón «listbox» de ARIA. Con teclado: flechas, Inicio/Fin, Intro para elegir, Escape para cerrar
 * y, en listas largas, un campo para filtrar.
 */
function Desplegable({
  etiqueta,
  todas,
  icono: Icono,
  color,
  opciones,
  valor,
  onCambiar,
}: {
  etiqueta: string;
  todas: string;
  icono: LucideIcon;
  color: number;
  opciones: Opcion[];
  valor: string | null;
  onCambiar: (v: string | null) => void;
}) {
  const c = colorDe(color);
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const filtroRef = useRef<HTMLInputElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState('');
  const [activo, setActivo] = useState(0);

  const conFiltro = opciones.length > 8;
  const todasLas: Opcion[] = [{ valor: '', nombre: todas }, ...opciones];
  const visibles = filtro ? todasLas.filter((o) => o.valor !== '' && sinAcentos(o.nombre).includes(sinAcentos(filtro))) : todasLas;
  const elegido = opciones.find((o) => o.valor === valor)?.nombre;

  const abrir = () => {
    setFiltro('');
    setActivo(Math.max(0, todasLas.findIndex((o) => o.valor === (valor ?? ''))));
    setAbierto(true);
  };
  const cerrar = (devolverFoco: boolean) => {
    setAbierto(false);
    if (devolverFoco) disparador.current?.focus();
  };
  const elegir = (o: Opcion | undefined) => {
    if (!o) return;
    onCambiar(o.valor || null);
    cerrar(true);
  };

  // Al abrir, el foco va al filtro o a la lista; al hacer clic fuera, se cierra.
  useEffect(() => {
    if (!abierto) return;
    (conFiltro ? filtroRef.current : lista.current)?.focus();
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto, conFiltro]);

  // La opción activa siempre a la vista.
  useEffect(() => {
    if (abierto) lista.current?.querySelector(`[data-i="${activo}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [abierto, activo]);

  const teclas = (e: KeyboardEvent) => {
    const ultimo = visibles.length - 1;
    if (e.key === 'ArrowDown') setActivo((i) => Math.min(ultimo, i + 1));
    else if (e.key === 'ArrowUp') setActivo((i) => Math.max(0, i - 1));
    else if (e.key === 'Home') setActivo(0);
    else if (e.key === 'End') setActivo(ultimo);
    else if (e.key === 'Enter') elegir(visibles[activo]);
    else if (e.key === 'Escape') cerrar(true);
    else if (e.key === 'Tab') setAbierto(false);
    else return;
    if (e.key !== 'Tab') e.preventDefault();
  };

  return (
    <div ref={caja} className={`fd-segmento fd-elegir${elegido ? ' fd-lleno' : ''}${abierto ? ' fd-abierto' : ''}`} style={vars(c)}>
      <button
        ref={disparador}
        type="button"
        className="fd-disparador"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={abierto ? `${id}-lista` : undefined}
        aria-label={`${etiqueta}: ${elegido ?? todas}`}
        onClick={() => (abierto ? cerrar(false) : abrir())}
        onKeyDown={(e) => {
          if (!abierto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            abrir();
          }
        }}>
        <span className="fd-icono" aria-hidden>
          <Icono size={17} color={elegido ? colores.superficie : c.tono} strokeWidth={2.4} />
        </span>
        <span className="fd-cuerpo" aria-hidden>
          <span className="fd-etiqueta">{etiqueta}</span>
          <span className="fd-valor">{elegido ?? todas}</span>
        </span>
        <span className="fd-flecha" aria-hidden>
          <ChevronDown size={16} color={colores.tinta2} strokeWidth={2.4} />
        </span>
      </button>

      {abierto ? (
        <div className="fd-panel" onKeyDown={teclas}>
          {conFiltro ? (
            <div className="fd-filtro">
              <Search size={15} color={colores.tenue} strokeWidth={2.2} />
              <input
                ref={filtroRef}
                id={`${id}-filtro`}
                name={`${id}-filtro`}
                autoComplete="off"
                value={filtro}
                onChange={(e) => {
                  setFiltro(e.target.value);
                  setActivo(0);
                }}
                placeholder={`Filtrar ${etiqueta.toLowerCase()}`}
                aria-label={`Filtrar ${etiqueta.toLowerCase()}`}
                aria-controls={`${id}-lista`}
                aria-activedescendant={visibles[activo] ? `${id}-${activo}` : undefined}
              />
            </div>
          ) : null}
          <ul
            ref={lista}
            id={`${id}-lista`}
            role="listbox"
            aria-label={etiqueta}
            tabIndex={-1}
            aria-activedescendant={visibles[activo] ? `${id}-${activo}` : undefined}
            className="fd-lista">
            {visibles.map((o, i) => {
              const marcado = o.valor === (valor ?? '');
              return (
                <li
                  key={o.valor || '-'}
                  id={`${id}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={marcado}
                  className={`fd-opcion${i === activo ? ' fd-opcion-activa' : ''}${marcado ? ' fd-opcion-marcada' : ''}`}
                  style={{ animationDelay: `${Math.min(i, 8) * 22}ms` }}
                  onPointerMove={() => i !== activo && setActivo(i)}
                  onClick={() => elegir(o)}>
                  <span className="fd-opcion-punto" aria-hidden />
                  <span className="fd-opcion-texto">{o.nombre}</span>
                  {marcado ? <Check size={16} color={c.tono} strokeWidth={2.8} /> : null}
                </li>
              );
            })}
            {visibles.length === 0 ? <li className="fd-nada">Sin coincidencias</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

const sinAcentos = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const vars = ({ fondo, tono, vivo }: { fondo: string; tono: string; vivo: string }) =>
  ({ '--fd-fondo': fondo, '--fd-tono': tono, '--fd-vivo': vivo }) as CSSProperties;

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';
const REBOTE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const CSS_FILTROS = `
@property --fd-angulo { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
.fd {
  display: flex; align-items: stretch; gap: 4px; padding: 6px; border-radius: 999px; border: 1.5px solid transparent;
  background:
    linear-gradient(${colores.superficie}, ${colores.superficie}) padding-box,
    linear-gradient(120deg, ${colores.aguaBorde}, ${colores.linea} 45%, ${colores.linea}) border-box;
  box-shadow: 0 22px 44px -28px rgba(${tonoSombra},0.45), 0 2px 6px -2px rgba(${tonoSombra},0.08);
  transition: box-shadow 320ms ease;
}
.fd:focus-within {
  background:
    linear-gradient(${colores.superficie}, ${colores.superficie}) padding-box,
    conic-gradient(from var(--fd-angulo), #8EC5FF, #B9A2FF, #6FD3A0, #8EC5FF) border-box;
  box-shadow: 0 26px 50px -26px rgba(100,71,192,0.45), 0 0 0 5px color-mix(in srgb, #B9A2FF 18%, transparent);
  animation: fd-girar 4s linear infinite;
}
@keyframes fd-girar { to { --fd-angulo: 360deg; } }

.fd-segmento {
  position: relative; flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 12px;
  min-height: 60px; padding: 0 16px 0 8px; border-radius: 999px; cursor: pointer;
  transition: background-color 220ms ease, box-shadow 260ms ease;
}
.fd-buscar { flex-grow: 1.5; cursor: text; }
/* Solo buscador y ciudad: la ciudad toma el ancho de su texto y el buscador el resto. */
.fd-dos:not(.fd-estrecho) .fd-segmento:not(.fd-buscar) { flex: 0 0 auto; max-width: 45%; }
/* Línea fina entre segmentos, que se esconde junto al segmento activo. */
.fd-segmento + .fd-segmento::before {
  content: ''; position: absolute; left: -3px; top: 16px; bottom: 16px; width: 1px; background: ${colores.linea};
  transition: opacity 200ms ease;
}
.fd-segmento:hover, .fd-segmento:focus-within { background: ${colores.superficie2}; }
.fd-segmento:focus-within { background: ${colores.superficie}; box-shadow: 0 10px 24px -14px rgba(${tonoSombra},0.45), inset 0 0 0 1px color-mix(in srgb, var(--fd-tono) 30%, transparent); }
.fd-segmento:hover::before, .fd-segmento:focus-within::before,
.fd-segmento:hover + .fd-segmento::before, .fd-segmento:focus-within + .fd-segmento::before { opacity: 0; }

.fd-icono {
  width: 44px; height: 44px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: var(--fd-fondo);
  transition: transform 460ms ${REBOTE}, background-color 260ms ease, box-shadow 260ms ease;
}
.fd-segmento:hover .fd-icono, .fd-segmento:focus-within .fd-icono { transform: rotate(-10deg) scale(1.08); }
.fd-lleno .fd-icono { background: var(--fd-tono); box-shadow: 0 8px 18px -8px var(--fd-tono); }

.fd-cuerpo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.fd-etiqueta {
  font-family: ${fuentes.semi}; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fd-tono);
}
.fd-entrada, .fd-valor {
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; line-height: 22px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.fd-entrada { width: 100%; border: 0; padding: 0; margin: 0; background: transparent; outline: none; }
.fd-entrada::placeholder { color: ${colores.tenue}; }
.fd-lleno .fd-valor { font-family: ${fuentes.semi}; }

.fd-borrar {
  width: 28px; height: 28px; flex-shrink: 0; border: 0; border-radius: 50%; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; background: ${colores.superficie2};
  animation: fd-aparecer 320ms ${REBOTE};
  transition: background-color 200ms ease, transform 260ms ${CURVA};
}
.fd-borrar:hover { background: ${colores.linea}; transform: rotate(90deg); }
.fd-borrar:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
@keyframes fd-aparecer { from { transform: scale(0.4); opacity: 0; } }

.fd-flecha {
  width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: ${colores.superficie2}; transition: transform 320ms ${CURVA}, background-color 220ms ease;
}
.fd-segmento:hover .fd-flecha { background: ${colores.superficie}; transform: translateY(2px); }
.fd-abierto .fd-flecha { transform: rotate(180deg); background: var(--fd-fondo); }

/* Desplegable propio: el botón ocupa todo el segmento y la lista flota debajo. */
.fd-elegir { padding: 0; }
.fd-abierto { z-index: 20; }
.fd-disparador {
  flex: 1; min-width: 0; align-self: stretch; display: flex; align-items: center; gap: 12px; padding: 0 16px 0 8px;
  border: 0; border-radius: 999px; background: transparent; cursor: pointer; font: inherit; text-align: left;
}
.fd-disparador:focus-visible { outline: 3px solid var(--fd-tono); outline-offset: 2px; }
.fd-panel {
  position: absolute; left: 0; right: 0; top: calc(100% + 12px); min-width: 240px; padding: 8px; border-radius: 22px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea};
  box-shadow: 0 30px 60px -24px rgba(${tonoSombra},0.45), 0 0 0 4px color-mix(in srgb, var(--fd-tono) 8%, transparent);
  transform-origin: top center; animation: fd-abrir 300ms ${REBOTE};
}
@keyframes fd-abrir { from { opacity: 0; transform: translateY(-8px) scale(0.96); } }
.fd-filtro {
  display: flex; align-items: center; gap: 8px; margin-bottom: 6px; padding: 0 14px; min-height: 42px; border-radius: 14px;
  background: ${colores.superficie2};
}
.fd-filtro input {
  flex: 1; min-width: 0; border: 0; outline: none; background: transparent; padding: 0;
  font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta};
}
.fd-filtro input::placeholder { color: ${colores.tenue}; }
.fd-filtro:focus-within { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--fd-tono) 50%, transparent); }
.fd-lista { list-style: none; margin: 0; padding: 0; max-height: 280px; overflow-y: auto; outline: none; scrollbar-width: thin; }
.fd-opcion {
  display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 12px; border-radius: 14px; cursor: pointer;
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta2};
  animation: fd-opcion 260ms ${CURVA} both; transition: background-color 160ms ease, color 160ms ease;
}
@keyframes fd-opcion { from { opacity: 0; transform: translateY(-4px); } }
.fd-opcion-texto { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fd-opcion-punto {
  width: 8px; height: 8px; flex-shrink: 0; border-radius: 50%; background: ${colores.linea};
  transition: transform 300ms ${REBOTE}, background-color 200ms ease;
}
.fd-opcion-activa { background: var(--fd-fondo); color: ${colores.tinta}; }
.fd-opcion-activa .fd-opcion-punto { background: var(--fd-tono); transform: scale(1.3); }
.fd-opcion-marcada { font-family: ${fuentes.semi}; color: ${colores.tinta}; }
.fd-opcion-marcada .fd-opcion-punto { background: var(--fd-tono); }
.fd-nada { padding: 14px 12px; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }

/* Teléfono: los segmentos uno debajo de otro. */
.fd-estrecho { flex-direction: column; border-radius: 26px; gap: 2px; }
.fd-estrecho .fd-segmento { flex: none; border-radius: 20px; min-height: 58px; }
.fd-estrecho .fd-segmento + .fd-segmento::before { left: 16px; right: 16px; top: -2px; bottom: auto; width: auto; height: 1px; }

@media (prefers-reduced-motion: reduce) {
  .fd, .fd-borrar, .fd-panel, .fd-opcion { animation: none !important; }
  .fd, .fd-segmento, .fd-icono, .fd-flecha, .fd-borrar, .fd-opcion, .fd-opcion-punto { transition: none; }
  .fd-segmento:hover .fd-icono, .fd-segmento:focus-within .fd-icono, .fd-segmento:hover .fd-flecha,
  .fd-abierto .fd-flecha, .fd-borrar:hover, .fd-opcion-activa .fd-opcion-punto { transform: none; }
}
`;
