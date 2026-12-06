import { Check, Minus, Sparkles } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import type { TipoProfesional } from '@/componentes/web/para-profesionales';
import { colorDe } from '@/componentes/web/profesionales/al-entrar';
import { AREAS, ORDEN_AREAS } from '@/componentes/web/profesionales/contenido';
import { colores, fuentes } from '@/tema/tokens';
import { COMPARATIVA, novedades, ORDEN_PLANES, PLANES, PRECIOS, RECOMENDADO, type Valor } from './contenido';

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Selector del área (solo web): cuatro pestañas con una pastilla del color del área que se desliza
 * hasta la elegida.
 */
export function SelectorArea({
  actual,
  estrecho,
  onCambiar,
}: {
  actual: TipoProfesional;
  estrecho: boolean;
  onCambiar: (t: TipoProfesional) => void;
}) {
  const indice = ORDEN_AREAS.indexOf(actual);
  const { fondo, tono } = colorDe(AREAS[actual].lavado);
  return (
    <div className="pl-selector" role="group" aria-label="Área">
      <span
        aria-hidden
        className="pl-selector-pastilla"
        style={{ width: `calc((100% - 12px) / ${ORDEN_AREAS.length})`, transform: `translateX(${indice * 100}%)`, background: fondo, boxShadow: `inset 0 0 0 1.5px ${tono}` }}
      />
      {ORDEN_AREAS.map((t) => {
        const area = AREAS[t];
        const Icono = area.icono;
        const activa = t === actual;
        const c = colorDe(area.lavado);
        return (
          <button
            key={t}
            type="button"
            aria-pressed={activa}
            className={`pl-selector-boton${activa ? ' pl-selector-activo' : ''}`}
            style={{ color: activa ? c.tono : colores.tinta2 }}
            onClick={() => onCambiar(t)}>
            {!estrecho ? <Icono size={17} color={activa ? c.tono : colores.tenue} strokeWidth={2.3} /> : null}
            {area.nombre}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Las tarjetas de los tres planes de cada área. Las cuatro áreas se apilan en la misma celda y solo
 * se ve la elegida, así la página no cambia de alto al cambiar de área. Al cambiar, las tarjetas
 * entran una tras otra.
 */
export function TarjetasPlanes({ actual, columnas }: { actual: TipoProfesional; columnas: number }) {
  return (
    <div className="pl-pila">
      {ORDEN_AREAS.map((t) => {
        const activa = t === actual;
        const { fondo, tono, vivo } = colorDe(AREAS[t].lavado);
        const filas = COMPARATIVA[t];
        return (
          <div
            key={t}
            className={`pl-tarjetas${activa ? ' pl-activa' : ''}`}
            inert={!activa}
            aria-hidden={!activa}
            style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))`, '--pl-fondo': fondo, '--pl-tono': tono, '--pl-vivo': vivo } as CSSProperties}>
            {ORDEN_PLANES.map((id, i) => {
              const plan = PLANES[id];
              const recomendado = id === RECOMENDADO;
              const precio = PRECIOS[t][id];
              const lista = novedades(filas, i);
              return (
                <article
                  key={id}
                  className={`pl-tarjeta${recomendado ? ' pl-recomendada' : ''}`}
                  style={{ '--pl-i': i } as CSSProperties}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <h3 className="pl-nombre">{plan.nombre}</h3>
                    {recomendado ? (
                      <span className="pl-insignia">
                        <Sparkles size={13} color={colores.tinta} strokeWidth={2.4} />
                        Recomendado
                      </span>
                    ) : null}
                  </div>
                  <p className="pl-para">{plan.para}</p>

                  <div className="pl-precio">
                    {precio !== null ? (
                      <span className="pl-cifra">
                        ${precio}
                        <span className="pl-periodo">/mes</span>
                      </span>
                    ) : (
                      <span className="pl-por-anunciar">Precio por anunciar</span>
                    )}
                    <span className="pl-moneda">En dólares y en bolívares a la tasa del BCV</span>
                  </div>

                  <button
                    type="button"
                    className={`pl-boton${recomendado ? ' pl-boton-claro' : ''}`}
                    onClick={() => abrirAsistente('profesional')}>
                    Elegir {plan.nombre}
                  </button>

                  <span className="pl-incluye">
                    {i === 0 ? 'Incluye' : `Todo lo de ${PLANES[ORDEN_PLANES[i - 1]].nombre}, y además:`}
                  </span>
                  <ul className="pl-lista">
                    {lista.map((texto) => (
                      <li key={texto}>
                        <span className="pl-marca">
                          <Check size={13} color={recomendado ? colores.tinta : tono} strokeWidth={3} />
                        </span>
                        {texto}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/** Tabla con todo lo que incluye cada plan del área elegida, con la columna recomendada resaltada. */
export function Comparativa({ actual, estrecho }: { actual: TipoProfesional; estrecho: boolean }) {
  const recomendada = ORDEN_PLANES.indexOf(RECOMENDADO);
  return (
    <div className="pl-pila">
      {ORDEN_AREAS.map((t) => {
        const activa = t === actual;
        const { fondo, tono } = colorDe(AREAS[t].lavado);
        return (
          <div
            key={t}
            className={`pl-tabla-caja${activa ? ' pl-activa' : ''}`}
            inert={!activa}
            aria-hidden={!activa}
            style={{ '--pl-fondo': fondo, '--pl-tono': tono } as CSSProperties}>
            <table className={`pl-tabla${estrecho ? ' pl-tabla-estrecha' : ''}`}>
              <caption className="pl-oculto">Comparativa de planes para {AREAS[t].nombre.toLowerCase()}</caption>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="pl-oculto">Qué incluye</span>
                  </th>
                  {ORDEN_PLANES.map((id, i) => (
                    <th key={id} scope="col" className={i === recomendada ? 'pl-col-recomendada' : undefined}>
                      {PLANES[id].nombre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARATIVA[t].map((fila, f) => (
                  <tr key={fila.texto} style={{ '--pl-f': f } as CSSProperties}>
                    <th scope="row">{fila.texto}</th>
                    {fila.valores.map((v, i) => (
                      <td key={i} className={i === recomendada ? 'pl-col-recomendada' : undefined}>
                        <Celda valor={v} tono={tono} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

function Celda({ valor, tono }: { valor: Valor; tono: string }) {
  if (typeof valor === 'string') return <span className="pl-limite">{valor}</span>;
  return valor ? (
    <span className="pl-si">
      <Check size={14} color={tono} strokeWidth={3} />
      <span className="pl-oculto">Incluido</span>
    </span>
  ) : (
    <span className="pl-no">
      <Minus size={14} color={colores.lineaFuerte} strokeWidth={2.6} />
      <span className="pl-oculto">No incluido</span>
    </span>
  );
}

export const CSS_PLANES = `
.pl-oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* Selector de área */
.pl-selector {
  position: relative; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 6px; width: 100%; max-width: 760px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 999px; box-shadow: 0 14px 30px -24px rgba(14,42,71,0.5);
}
.pl-selector-pastilla {
  position: absolute; left: 6px; top: 6px; bottom: 6px; border-radius: 999px;
  transition: transform 520ms ${CURVA}, background-color 320ms ease, box-shadow 320ms ease;
}
.pl-selector-boton {
  position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 0 10px;
  border: 0; border-radius: 999px; background: none; cursor: pointer; font-family: ${fuentes.semi}; font-size: 15px; white-space: nowrap;
  transition: color 220ms ease;
}
.pl-selector-boton:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
@media (max-width: 520px) { .pl-selector-boton { font-size: 13px; padding: 0 4px; min-height: 44px; } }

/* Pila: todas las áreas en la misma celda; solo se ve la activa. */
.pl-pila { display: grid; }
.pl-pila > * { grid-area: 1 / 1; visibility: hidden; opacity: 0; }
.pl-pila > .pl-activa { visibility: visible; opacity: 1; }

/* Tarjetas */
.pl-tarjetas { display: grid; gap: 20px; align-items: stretch; }
.pl-tarjeta {
  position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 14px; padding: 28px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 26px;
  box-shadow: 0 24px 50px -36px rgba(14,42,71,0.45);
  transition: transform 360ms ${CURVA}, box-shadow 360ms ease;
}
.pl-tarjeta::before {
  content: ''; position: absolute; left: 0; right: 0; top: 0; height: 5px; background: var(--pl-tono); opacity: 0.85;
}
.pl-activa .pl-tarjeta { animation: pl-entra 620ms ${CURVA} calc(var(--pl-i) * 90ms) both; }
@keyframes pl-entra { from { opacity: 0; transform: translateY(22px) scale(0.98); } to { opacity: 1; transform: none; } }
@media (hover: hover) {
  .pl-tarjeta:hover { transform: translateY(-6px); box-shadow: 0 34px 60px -34px rgba(14,42,71,0.5); }
}
.pl-recomendada {
  border-color: ${colores.tinta}; color: ${colores.sobreTinta};
  background:
    radial-gradient(360px 240px at 100% 0%, color-mix(in srgb, var(--pl-vivo) 38%, transparent), transparent 70%),
    radial-gradient(300px 220px at 0% 100%, color-mix(in srgb, var(--pl-vivo) 18%, transparent), transparent 70%),
    ${colores.tinta};
  box-shadow: 0 36px 70px -34px rgba(14,42,71,0.75);
}
.pl-recomendada::before { background: var(--pl-vivo); }
.pl-nombre { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 22px; line-height: 28px; color: ${colores.tinta}; }
.pl-recomendada .pl-nombre { color: ${colores.sobreTinta}; }
.pl-insignia {
  display: inline-flex; align-items: center; gap: 5px; padding: 6px 11px; border-radius: 999px;
  background: var(--pl-vivo); color: ${colores.tinta}; font-family: ${fuentes.semi}; font-size: 12px; white-space: nowrap;
}
.pl-para { margin: 0; font-size: 15px; line-height: 22px; color: ${colores.tinta2}; min-height: 44px; }
.pl-recomendada .pl-para { color: ${colores.sobreTintaSuave}; }
.pl-precio { display: flex; flex-direction: column; gap: 4px; padding: 16px 0; border-top: 1px solid ${colores.linea}; border-bottom: 1px solid ${colores.linea}; }
.pl-recomendada .pl-precio { border-color: rgba(255,255,255,0.14); }
.pl-cifra { font-family: ${fuentes.negrita}; font-size: 40px; line-height: 44px; letter-spacing: -1px; }
.pl-periodo { font-family: ${fuentes.media}; font-size: 15px; letter-spacing: 0; color: ${colores.tenue}; margin-left: 4px; }
.pl-por-anunciar { font-family: ${fuentes.semi}; font-size: 22px; line-height: 44px; color: var(--pl-tono); }
.pl-recomendada .pl-por-anunciar { color: var(--pl-vivo); }
.pl-moneda { font-size: 13px; color: ${colores.tenue}; }
.pl-recomendada .pl-moneda { color: ${colores.sobreTintaSuave}; }
.pl-boton {
  display: inline-flex; align-items: center; justify-content: center; min-height: 50px; padding: 0 20px; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.lineaFuerte};
  transition: background-color 180ms ease, transform 180ms ${CURVA};
}
.pl-boton:hover { background: var(--pl-fondo); }
.pl-boton:active { transform: scale(0.98); }
.pl-boton:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.pl-boton-claro { background: ${colores.sobreTinta}; border-color: ${colores.sobreTinta}; }
.pl-boton-claro:hover { background: var(--pl-vivo); }
.pl-incluye { margin-top: 4px; font-family: ${fuentes.semi}; font-size: 13px; letter-spacing: 0.3px; color: ${colores.tenue}; }
.pl-recomendada .pl-incluye { color: ${colores.sobreTintaSuave}; }
.pl-lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 11px; }
.pl-lista li { display: flex; align-items: flex-start; gap: 10px; font-size: 15px; line-height: 22px; color: ${colores.tinta}; }
.pl-recomendada .pl-lista li { color: ${colores.sobreTinta}; }
.pl-marca {
  width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: var(--pl-fondo);
}
.pl-recomendada .pl-marca { background: var(--pl-vivo); }

.pl-ver-area { background: transparent; color: ${colores.sobreTinta}; border: 1px solid rgba(255,255,255,0.3); }
.pl-ver-area:hover { background: rgba(255,255,255,0.08); }

/* Comparativa */
.pl-tabla-caja { overflow-x: auto; background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 24px; }
.pl-activa.pl-tabla-caja tbody tr { animation: pl-fila 480ms ${CURVA} calc(var(--pl-f) * 45ms) both; }
@keyframes pl-fila { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: none; } }
.pl-tabla { width: 100%; border-collapse: collapse; font-size: 15px; }
.pl-tabla th, .pl-tabla td { padding: 16px 20px; text-align: center; border-bottom: 1px solid ${colores.linea}; }
.pl-tabla tbody tr:last-child th, .pl-tabla tbody tr:last-child td { border-bottom: 0; }
.pl-tabla thead th { font-family: ${fuentes.semi}; font-size: 16px; color: ${colores.tinta}; padding-top: 20px; padding-bottom: 20px; }
.pl-tabla tbody th { text-align: left; font-family: ${fuentes.media}; font-weight: 500; color: ${colores.tinta}; }
.pl-tabla th:first-child { width: 46%; }
.pl-col-recomendada { background: color-mix(in srgb, var(--pl-fondo) 55%, transparent); }
thead .pl-col-recomendada { color: var(--pl-tono) !important; }
.pl-si, .pl-no { display: inline-flex; width: 26px; height: 26px; border-radius: 50%; align-items: center; justify-content: center; }
.pl-si { background: var(--pl-fondo); }
.pl-limite { font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.pl-tabla-estrecha { font-size: 13px; }
.pl-tabla-estrecha th, .pl-tabla-estrecha td { padding: 12px 8px; }
.pl-tabla-estrecha thead th { font-size: 13px; }
.pl-tabla-estrecha th:first-child { width: 40%; padding-left: 14px; }
.pl-tabla-estrecha .pl-limite { font-size: 12px; }

@media (prefers-reduced-motion: reduce) {
  .pl-selector-pastilla, .pl-tarjeta, .pl-boton { transition: none; }
  .pl-activa .pl-tarjeta, .pl-activa.pl-tabla-caja tbody tr { animation: none; }
  .pl-tarjeta:hover { transform: none; }
}
`;
