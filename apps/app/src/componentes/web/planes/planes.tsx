import { ArrowRight, Check, Crown, Sparkles, Sprout, Zap } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import type { TipoArea, TipoProfesional } from '@/componentes/web/para-profesionales';
import { colorDe } from '@/componentes/web/profesionales/al-entrar';
import { AREAS, ORDEN_AREAS, ORDEN_TODAS } from '@/componentes/web/profesionales/contenido';
import { DIAS_PRUEBA } from '@/datos/registro-profesional';
import { useTextoPrecios } from '@/datos/tasa';
import { colores, fuentes, sombrasWeb, tonoSombra } from '@/tema/tokens';
import { COMPARATIVA, type IdPlan, novedades, ORDEN_PLANES, PLANES, PRECIOS, RECOMENDADO, type Valor } from './contenido';

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Icono de cada plan: brote, rayo y corona, de menos a más. */
const ICONOS_PLAN = { esencial: Sprout, profesional: Zap, destacado: Crown } satisfies Record<IdPlan, unknown>;

/**
 * Selector del área (solo web): las seis áreas de la portada, en una fila o en dos de tres, con una
 * pastilla del color del área que se desliza hasta la elegida.
 */
export function SelectorArea({
  actual,
  estrecho,
  columnas,
  onCambiar,
}: {
  actual: TipoArea;
  estrecho: boolean;
  /** Áreas por fila: 6 o 3. */
  columnas: 6 | 3;
  onCambiar: (t: TipoArea) => void;
}) {
  const indice = ORDEN_TODAS.indexOf(actual);
  const filas = ORDEN_TODAS.length / columnas;
  const { fondo, tono } = colorDe(AREAS[actual].lavado);
  return (
    <div
      className="pl-selector"
      role="group"
      aria-label="Área"
      style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))`, borderRadius: filas > 1 ? 30 : 999 }}>
      <span
        aria-hidden
        className="pl-selector-pastilla"
        style={{
          width: `calc((100% - 12px) / ${columnas})`,
          height: `calc((100% - 12px) / ${filas})`,
          transform: `translate(${(indice % columnas) * 100}%, ${Math.floor(indice / columnas) * 100}%)`,
          background: fondo,
          boxShadow: `inset 0 0 0 1.5px ${tono}`,
        }}
      />
      {ORDEN_TODAS.map((t) => {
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
            {area.marca}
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
  const textoPrecios = useTextoPrecios();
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
              const IconoPlan = ICONOS_PLAN[id];
              return (
                <article
                  key={id}
                  className={`pl-tarjeta${recomendado ? ' pl-recomendada' : ''}`}
                  style={{ '--pl-i': i } as CSSProperties}
                  onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty('--pl-x', `${e.clientX - r.left}px`);
                    e.currentTarget.style.setProperty('--pl-y', `${e.clientY - r.top}px`);
                  }}>
                  <span className="pl-capas" aria-hidden>
                    <span className="pl-foco" />
                    {recomendado ? (
                      <>
                        <span className="pl-aurora pl-aurora-1" />
                        <span className="pl-aurora pl-aurora-2" />
                      </>
                    ) : null}
                  </span>
                  {recomendado ? (
                    <span className="pl-insignia">
                      <Sparkles size={13} color={colores.tinta} strokeWidth={2.4} />
                      Recomendado
                    </span>
                  ) : null}

                  <div className="pl-cabeza">
                    <span className="pl-icono">
                      <IconoPlan size={20} color={recomendado ? colores.tinta : tono} strokeWidth={2.2} />
                    </span>
                    <span className="pl-nivel" aria-label={`Nivel ${i + 1} de ${ORDEN_PLANES.length}`}>
                      {ORDEN_PLANES.map((_, n) => (
                        <span key={n} className={n <= i ? 'pl-nivel-lleno' : undefined} />
                      ))}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <h3 className="pl-nombre">{plan.nombre}</h3>
                    <p className="pl-para">{plan.para}</p>
                  </div>

                  <div className="pl-precio">
                    {precio !== null ? (
                      <span className="pl-cifra">
                        ${precio}
                        <span className="pl-periodo">/mes</span>
                      </span>
                    ) : (
                      <span className="pl-cifra pl-por-anunciar">Por anunciar</span>
                    )}
                    <span className="pl-moneda">{textoPrecios('En dólares y en bolívares a la tasa del BCV')}</span>
                  </div>

                  <button
                    type="button"
                    className={`pl-boton${recomendado ? ' pl-boton-vivo' : ''}`}
                    onClick={() => abrirAsistente('profesional')}>
                    Elegir {plan.nombre}
                    <ArrowRight className="pl-flecha" size={17} color={colores.tinta} strokeWidth={2.4} />
                  </button>

                  <div className="pl-contenido">
                    <span className="pl-incluye">
                      {i === 0 ? 'Incluye' : `Todo lo de ${PLANES[ORDEN_PLANES[i - 1]].nombre}, más`}
                    </span>
                    <ul className="pl-lista">
                      {lista.map((texto) => (
                        <li key={texto}>
                          <Check size={16} color={recomendado ? vivo : tono} strokeWidth={2.8} style={{ flexShrink: 0, marginTop: 3 }} />
                          {textoPrecios(texto)}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Las áreas que ya reciben solicitudes pero todavía no tienen planes (Traslados y Técnica): se dice claro
 * que los planes llegan más adelante, qué incluye la cuenta hoy y cómo empezar.
 */
export function PlanesPorLlegar({ area, onRegistrar, onVer }: { area: 'traslados' | 'tecnica'; onRegistrar: () => void; onVer: () => void }) {
  const { marca, lavado, icono: Icono, resumen, beneficios } = AREAS[area];
  const { fondo, tono, vivo } = colorDe(lavado);
  return (
    <div className="pl-llegar" style={{ '--pl-fondo': fondo, '--pl-tono': tono, '--pl-vivo': vivo } as CSSProperties}>
      <div className="pl-llegar-texto">
        <span className="pl-llegar-chip">
          <Icono size={16} color={tono} strokeWidth={2.3} />
          Planes próximamente
        </span>
        <h2 className="pl-nombre">{marca} ya está abierto</h2>
        <p className="pl-para">
          {resumen} Sus planes y precios los anunciaremos más adelante: mientras tanto, empiezas con {DIAS_PRUEBA} días gratis desde
          que aprobamos tu cuenta y te avisamos del precio antes de que terminen.
        </p>
        <div className="pl-llegar-botones">
          <button type="button" className="ap-boton ap-primario" onClick={onRegistrar}>
            Crear mi cuenta
          </button>
          <button type="button" className="ap-boton ap-secundario" onClick={onVer}>
            Ver cómo funciona
          </button>
        </div>
      </div>
      <div className="pl-llegar-lista">
        <span className="pl-incluye">Tu cuenta incluye hoy</span>
        <ul className="pl-lista">
          {beneficios.map(({ titulo }) => (
            <li key={titulo}>
              <Check size={16} color={tono} strokeWidth={2.8} style={{ flexShrink: 0, marginTop: 3 }} />
              {titulo}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Tabla con todo lo que incluye cada plan del área elegida. La columna recomendada es una franja
 * oscura con borde de luz, como su tarjeta; al pasar el ratón por una fila se tiñe y sus marcas se
 * avivan.
 */
export function Comparativa({ actual, estrecho }: { actual: TipoProfesional; estrecho: boolean }) {
  const textoPrecios = useTextoPrecios();
  const recomendada = ORDEN_PLANES.indexOf(RECOMENDADO);
  return (
    <div className="pl-pila">
      {ORDEN_AREAS.map((t) => {
        const activa = t === actual;
        const { fondo, tono, vivo } = colorDe(AREAS[t].lavado);
        const IconoArea = AREAS[t].icono;
        return (
          <div
            key={t}
            className={`pl-tabla-caja${activa ? ' pl-activa' : ''}`}
            inert={!activa}
            aria-hidden={!activa}
            style={{ '--pl-fondo': fondo, '--pl-tono': tono, '--pl-vivo': vivo } as CSSProperties}>
            <table className={`pl-tabla${estrecho ? ' pl-tabla-estrecha' : ''}`}>
              <caption className="pl-oculto">Comparativa de planes para {AREAS[t].nombre.toLowerCase()}</caption>
              <thead>
                <tr>
                  <th scope="col" className="pl-tabla-esquina">
                    {!estrecho ? (
                      <span className="pl-tabla-area">
                        <IconoArea size={18} color={tono} strokeWidth={2.3} />
                        {AREAS[t].marca}
                      </span>
                    ) : (
                      <span className="pl-oculto">Qué incluye</span>
                    )}
                  </th>
                  {ORDEN_PLANES.map((id, i) => {
                    const IconoPlan = ICONOS_PLAN[id];
                    const rec = i === recomendada;
                    return (
                      <th key={id} scope="col" className={rec ? 'pl-col-recomendada' : undefined}>
                        <span className="pl-cabecera">
                          {!estrecho ? (
                            <span className="pl-cabecera-icono">
                              <IconoPlan size={16} color={rec ? colores.tinta : tono} strokeWidth={2.3} />
                            </span>
                          ) : null}
                          {PLANES[id].nombre}
                          <span className="pl-nivel" aria-hidden>
                            {ORDEN_PLANES.map((_, n) => (
                              <span key={n} className={n <= i ? 'pl-nivel-lleno' : undefined} />
                            ))}
                          </span>
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {COMPARATIVA[t].map((fila, f) => (
                  <tr key={fila.texto} style={{ '--pl-f': f } as CSSProperties}>
                    <th scope="row">{textoPrecios(fila.texto)}</th>
                    {fila.valores.map((v, i) => (
                      <td key={i} className={i === recomendada ? 'pl-col-recomendada' : undefined}>
                        <Celda valor={v} />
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

function Celda({ valor }: { valor: Valor }) {
  if (typeof valor === 'string') return <span className="pl-limite">{valor}</span>;
  return valor ? (
    <span className="pl-si">
      <Check size={14} color={colores.sobreTinta} strokeWidth={3.2} />
      <span className="pl-oculto">Incluido</span>
    </span>
  ) : (
    <span className="pl-no">
      <span className="pl-oculto">No incluido</span>
    </span>
  );
}

export const CSS_PLANES = `
.pl-oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* Selector de área */
.pl-selector {
  position: relative; display: grid; padding: 6px; width: 100%; max-width: 1080px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 999px; box-shadow: 0 14px 30px -24px rgba(${tonoSombra},0.5);
}
.pl-selector-pastilla {
  position: absolute; left: 6px; top: 6px; border-radius: 999px;
  transition: transform 520ms ${CURVA}, background-color 320ms ease, box-shadow 320ms ease;
}
.pl-selector-boton {
  position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; padding: 0 10px;
  border: 0; border-radius: 999px; background: none; cursor: pointer; font-family: ${fuentes.semi}; font-size: 15px; white-space: nowrap;
  transition: color 220ms ease;
}
.pl-selector-boton:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
@media (max-width: 520px) { .pl-selector-boton { font-size: 13px; padding: 0 4px; min-height: 44px; } }

/* Áreas abiertas que aún no tienen planes. */
.pl-llegar {
  display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 40px; align-items: center; padding: 40px; border-radius: 30px;
  border: 1px solid ${colores.linea}; box-shadow: 0 30px 60px -44px rgba(${tonoSombra},0.5);
  background: radial-gradient(520px 320px at 100% 0%, color-mix(in srgb, var(--pl-fondo) 85%, transparent), transparent 72%), ${colores.superficie};
}
.pl-llegar-texto { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
.pl-llegar-chip {
  display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px; border-radius: 999px; background: var(--pl-fondo);
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta};
}
.pl-llegar .pl-para { font-size: 17px; line-height: 27px; }
.pl-llegar-botones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.pl-llegar-lista { display: flex; flex-direction: column; gap: 14px; }
@media (max-width: 860px) { .pl-llegar { grid-template-columns: 1fr; padding: 26px 22px; gap: 28px; } }

/* Pila: todas las áreas en la misma celda; solo se ve la activa. */
.pl-pila { display: grid; }
.pl-pila > * { grid-area: 1 / 1; visibility: hidden; opacity: 0; }
.pl-pila > .pl-activa { visibility: visible; opacity: 1; }

/* Tarjetas: blancas y limpias, con un foco de luz que sigue al cursor; la recomendada, oscura,
   con un borde de luz que gira y dos auroras que se mueven despacio. */
@property --pl-angulo { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
.pl-tarjetas { display: grid; gap: 22px; align-items: stretch; padding-top: 16px; }
.pl-tarjeta {
  position: relative; isolation: isolate; display: flex; flex-direction: column; gap: 22px; padding: 30px 28px 32px;
  background: color-mix(in srgb, ${colores.superficie} 88%, transparent); border: 1px solid ${colores.linea}; border-radius: 30px;
  box-shadow: 0 1px 0 rgba(255,255,255,0.9) inset, 0 30px 60px -44px rgba(${tonoSombra},0.5);
  transition: transform 420ms ${CURVA}, box-shadow 420ms ease, border-color 300ms ease;
}
.pl-capas { position: absolute; inset: 0; z-index: -1; overflow: hidden; border-radius: inherit; pointer-events: none; }
.pl-tarjeta:not(.pl-recomendada) .pl-capas {
  background: radial-gradient(340px 220px at 100% 0%, color-mix(in srgb, var(--pl-fondo) 85%, transparent), transparent 72%);
}
.pl-foco {
  position: absolute; inset: 0; opacity: 0; transition: opacity 300ms ease;
  background: radial-gradient(260px circle at var(--pl-x, 50%) var(--pl-y, 0%), color-mix(in srgb, var(--pl-vivo) 30%, transparent), transparent 70%);
}
.pl-activa .pl-tarjeta { animation: pl-entra 680ms ${CURVA} calc(var(--pl-i) * 100ms) both; }
@keyframes pl-entra { from { opacity: 0; transform: translateY(26px) scale(0.97); } to { opacity: 1; transform: none; } }
@media (hover: hover) {
  .pl-tarjeta:hover { transform: translateY(-8px); border-color: color-mix(in srgb, var(--pl-tono) 28%, ${colores.linea}); box-shadow: 0 40px 70px -40px rgba(${tonoSombra},0.55); }
  .pl-tarjeta:hover .pl-foco { opacity: 1; }
}

.pl-recomendada {
  color: ${colores.sobreTinta}; border: 2px solid transparent; translate: 0 -14px;
  background:
    linear-gradient(150deg, ${colores.rellenoHover}, ${colores.agua} 55%, color-mix(in srgb, ${colores.agua} 72%, #FFFFFF)) padding-box,
    conic-gradient(from var(--pl-angulo), var(--pl-vivo), transparent 22%, transparent 45%, color-mix(in srgb, var(--pl-vivo) 70%, #FFFFFF), transparent 72%, var(--pl-vivo)) border-box;
  box-shadow: 0 50px 90px -40px rgba(${tonoSombra},0.7);
  animation: pl-girar 6s linear infinite;
}
.pl-activa .pl-recomendada { animation: pl-entra 680ms ${CURVA} calc(var(--pl-i) * 100ms) both, pl-girar 6s linear infinite; }
@keyframes pl-girar { to { --pl-angulo: 360deg; } }
.pl-recomendada .pl-foco { background: radial-gradient(260px circle at var(--pl-x, 50%) var(--pl-y, 0%), rgba(255,255,255,0.1), transparent 70%); }
.pl-aurora { position: absolute; width: 280px; height: 280px; border-radius: 50%; filter: blur(50px); opacity: 0.55; }
.pl-aurora-1 { right: -110px; top: -120px; background: var(--pl-vivo); animation: pl-deriva-1 12s ease-in-out infinite alternate; }
.pl-aurora-2 { left: -140px; bottom: -150px; background: var(--pl-tono); opacity: 0.6; animation: pl-deriva-2 14s ease-in-out infinite alternate; }
@keyframes pl-deriva-1 { to { transform: translate(-70px, 60px) scale(1.15); } }
@keyframes pl-deriva-2 { to { transform: translate(80px, -50px) scale(1.1); } }

.pl-insignia {
  position: absolute; top: -15px; left: 50%; transform: translateX(-50%); z-index: 2;
  display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 999px; white-space: nowrap;
  background: var(--pl-vivo); color: ${colores.tinta}; font-family: ${fuentes.semi}; font-size: 12px; letter-spacing: 0.2px;
  box-shadow: 0 10px 24px -10px var(--pl-tono);
}
.pl-cabeza { display: flex; align-items: center; justify-content: space-between; }
.pl-icono {
  width: 46px; height: 46px; border-radius: 15px; display: inline-flex; align-items: center; justify-content: center;
  background: var(--pl-fondo); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pl-tono) 14%, transparent);
  transition: transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.pl-recomendada .pl-icono { background: var(--pl-vivo); box-shadow: 0 10px 24px -10px var(--pl-vivo); }
@media (hover: hover) { .pl-tarjeta:hover .pl-icono { transform: rotate(-8deg) scale(1.06); } }
.pl-nivel { display: inline-flex; gap: 4px; }
.pl-nivel > span { width: 18px; height: 6px; border-radius: 3px; background: ${colores.linea}; }
.pl-nivel > .pl-nivel-lleno { background: var(--pl-tono); }
.pl-recomendada .pl-nivel > span { background: rgba(255,255,255,0.16); }
.pl-recomendada .pl-nivel > .pl-nivel-lleno { background: var(--pl-vivo); }

.pl-nombre { margin: 0; font-family: ${fuentes.negrita}; font-weight: 700; font-size: 28px; line-height: 32px; letter-spacing: -0.5px; color: ${colores.tinta}; }
.pl-recomendada .pl-nombre { color: ${colores.sobreTinta}; }
.pl-para { margin: 0; font-size: 15px; line-height: 22px; color: ${colores.tinta2}; min-height: 44px; }
.pl-recomendada .pl-para { color: #E6ECFF; }
.pl-precio { display: flex; flex-direction: column; gap: 6px; }
.pl-cifra { font-family: ${fuentes.negrita}; font-size: 44px; line-height: 46px; letter-spacing: -1.4px; color: ${colores.tinta}; }
.pl-recomendada .pl-cifra { color: ${colores.sobreTinta}; }
.pl-periodo { font-family: ${fuentes.media}; font-size: 15px; letter-spacing: 0; color: ${colores.tenue}; margin-left: 4px; }
.pl-por-anunciar {
  font-size: 34px; letter-spacing: -0.8px;
  background: linear-gradient(100deg, var(--pl-tono), color-mix(in srgb, var(--pl-tono) 55%, var(--pl-vivo)));
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.pl-recomendada .pl-por-anunciar { background-image: linear-gradient(100deg, #FFFFFF, var(--pl-vivo)); color: transparent; }
.pl-moneda { font-size: 13px; color: ${colores.tenue}; }
.pl-recomendada .pl-moneda { color: #E6ECFF; }

.pl-boton {
  display: inline-flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 54px; padding: 0 10px 0 22px;
  border-radius: 999px; cursor: pointer; font-family: ${fuentes.semi}; font-size: 15px;
  background: ${colores.superficie2}; color: ${colores.tinta}; border: 1px solid transparent;
  transition: background-color 220ms ease, transform 180ms ${CURVA}, box-shadow 220ms ease;
}
.pl-flecha { width: 36px; height: 36px; padding: 9px; border-radius: 50%; background: ${colores.superficie}; transition: transform 320ms ${CURVA}; }
.pl-boton:hover { background: var(--pl-fondo); }
.pl-boton:hover .pl-flecha { transform: translateX(3px); }
.pl-boton:active { transform: scale(0.98); }
.pl-boton:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.pl-boton-vivo { background: var(--pl-vivo); box-shadow: 0 14px 30px -14px var(--pl-vivo); }
.pl-boton-vivo:hover { background: color-mix(in srgb, var(--pl-vivo) 82%, #FFFFFF); }

.pl-contenido { display: flex; flex-direction: column; gap: 14px; padding-top: 22px; border-top: 1px dashed ${colores.linea}; }
.pl-recomendada .pl-contenido { border-top-color: rgba(255,255,255,0.16); }
.pl-incluye { font-family: ${fuentes.semi}; font-size: 12px; letter-spacing: 0.8px; text-transform: uppercase; color: ${colores.tenue}; }
.pl-recomendada .pl-incluye { color: #E6ECFF; }
.pl-lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.pl-lista li { display: flex; align-items: flex-start; gap: 10px; font-size: 15px; line-height: 22px; color: ${colores.tinta}; }
.pl-recomendada .pl-lista li { color: ${colores.sobreTinta}; }


/* Comparativa: tarjeta blanca sin rejilla; la columna recomendada, franja oscura con borde de luz. */
.pl-tabla-caja {
  overflow-x: auto; padding: 10px; border-radius: 30px; border: 1px solid ${colores.linea};
  background: radial-gradient(520px 260px at 0% 0%, color-mix(in srgb, var(--pl-fondo) 80%, transparent), transparent 70%), ${colores.superficie};
  box-shadow: 0 1px 0 rgba(255,255,255,0.9) inset, 0 40px 70px -50px rgba(${tonoSombra},0.5);
}
.pl-activa.pl-tabla-caja tbody tr { animation: pl-fila 520ms ${CURVA} calc(var(--pl-f) * 50ms) both; }
@keyframes pl-fila { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.pl-tabla { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 15px; }
.pl-tabla th, .pl-tabla td { padding: 15px 18px; text-align: center; }
.pl-tabla tbody th { text-align: left; font-family: ${fuentes.media}; font-weight: 500; color: ${colores.tinta}; border-radius: 16px 0 0 16px; transition: padding-left 300ms ${CURVA}; }
.pl-tabla tbody td:last-child { border-radius: 0 16px 16px 0; }
.pl-tabla tbody tr + tr th, .pl-tabla tbody tr + tr td:not(.pl-col-recomendada) { box-shadow: inset 0 1px 0 color-mix(in srgb, ${colores.linea} 70%, transparent); }
.pl-tabla tbody th, .pl-tabla tbody td:not(.pl-col-recomendada) { transition: background-color 220ms ease, padding-left 300ms ${CURVA}; }
@media (hover: hover) {
  .pl-tabla tbody tr:hover th, .pl-tabla tbody tr:hover td:not(.pl-col-recomendada) { background: color-mix(in srgb, var(--pl-fondo) 70%, transparent); box-shadow: none; }
  .pl-tabla tbody tr:hover + tr th, .pl-tabla tbody tr:hover + tr td { box-shadow: none !important; }
  .pl-tabla tbody tr:hover th { padding-left: 26px; }
  .pl-tabla tbody tr:hover .pl-si { transform: scale(1.15); }
}
.pl-tabla th:first-child { width: 40%; }
.pl-tabla thead th { padding-top: 22px; padding-bottom: 22px; vertical-align: bottom; }
.pl-tabla-esquina { text-align: left !important; }
.pl-tabla-area { display: inline-flex; align-items: center; gap: 10px; font-family: ${fuentes.semi}; font-size: 13px; letter-spacing: 0.8px; text-transform: uppercase; color: var(--pl-tono); }
.pl-cabecera { display: inline-flex; flex-direction: column; align-items: center; gap: 8px; font-family: ${fuentes.negrita}; font-size: 18px; letter-spacing: -0.2px; color: ${colores.tinta}; }
.pl-cabecera-icono {
  width: 38px; height: 38px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; background: var(--pl-fondo);
}

/* Franja recomendada */
.pl-col-recomendada { position: relative; background: ${colores.aguaSuave}; color: ${colores.tinta}; }
.pl-tabla thead .pl-col-recomendada {
  border-radius: 22px 22px 0 0;
  background: radial-gradient(160px 120px at 50% 0%, color-mix(in srgb, var(--pl-vivo) 45%, transparent), transparent 75%), ${colores.aguaSuave};
}
.pl-tabla tbody tr:last-child .pl-col-recomendada { border-radius: 0 0 22px 22px; }
.pl-col-recomendada .pl-cabecera { color: ${colores.tinta}; }
.pl-col-recomendada .pl-cabecera-icono { background: var(--pl-vivo); box-shadow: 0 10px 22px -10px var(--pl-vivo); }
.pl-col-recomendada .pl-nivel > span { background: rgba(${tonoSombra},0.12); }
.pl-col-recomendada .pl-nivel > .pl-nivel-lleno { background: var(--pl-vivo); }
/* Borde de luz de la franja: líneas a los lados que se encienden. */
.pl-col-recomendada::before, .pl-col-recomendada::after {
  content: ''; position: absolute; top: 0; bottom: 0; width: 1.5px; pointer-events: none;
  background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--pl-vivo) 70%, transparent), transparent);
  background-size: 100% 300%; animation: pl-luz 4s linear infinite;
}
.pl-col-recomendada::before { left: 0; }
.pl-col-recomendada::after { right: 0; animation-delay: -2s; }
@keyframes pl-luz { from { background-position: 0 100%; } to { background-position: 0 -200%; } }

.pl-si, .pl-no { display: inline-flex; width: 26px; height: 26px; border-radius: 50%; align-items: center; justify-content: center; transition: transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1); }
.pl-si { background: var(--pl-tono); box-shadow: 0 6px 14px -8px var(--pl-tono); }
.pl-col-recomendada .pl-si { background: ${colores.relleno}; box-shadow: ${sombrasWeb.brillo}; }
.pl-no { width: 10px; height: 10px; border: 1.5px solid ${colores.lineaFuerte}; }
.pl-col-recomendada .pl-no { border-color: rgba(255,255,255,0.25); }
.pl-limite {
  display: inline-flex; align-items: center; padding: 5px 12px; border-radius: 999px; white-space: nowrap;
  font-family: ${fuentes.semi}; font-size: 13px; color: var(--pl-tono); background: var(--pl-fondo);
}
.pl-col-recomendada .pl-limite { color: ${colores.tinta}; background: var(--pl-vivo); }

.pl-tabla-estrecha { font-size: 13px; }
.pl-tabla-estrecha th, .pl-tabla-estrecha td { padding: 12px 6px; }
.pl-tabla-estrecha th:first-child { width: 38%; padding-left: 10px; }
.pl-tabla-estrecha .pl-cabecera { font-size: 13px; gap: 6px; }
.pl-tabla-estrecha .pl-nivel > span { width: 10px; height: 4px; }
.pl-tabla-estrecha .pl-limite { font-size: 11px; padding: 4px 7px; white-space: normal; }
.pl-tabla-estrecha .pl-si { width: 22px; height: 22px; }

@media (max-width: 1023px) { .pl-recomendada { translate: none; } }
@media (prefers-reduced-motion: reduce) {
  .pl-selector-pastilla, .pl-tarjeta, .pl-boton, .pl-icono, .pl-flecha, .pl-foco { transition: none; }
  .pl-activa .pl-tarjeta, .pl-activa .pl-recomendada, .pl-recomendada, .pl-aurora, .pl-activa.pl-tabla-caja tbody tr,
  .pl-col-recomendada::before, .pl-col-recomendada::after { animation: none; }
  .pl-si, .pl-tabla tbody th { transition: none; }
  .pl-tabla tbody tr:hover .pl-si { transform: none; }
  .pl-tarjeta:hover, .pl-tarjeta:hover .pl-icono, .pl-boton:hover .pl-flecha { transform: none; }
}
`;
