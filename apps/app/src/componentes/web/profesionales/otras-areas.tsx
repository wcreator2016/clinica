import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import type { TipoArea } from '@/componentes/web/para-profesionales';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import { AREAS, ORDEN_TODAS } from './contenido';

/**
 * Enlaces a las demás áreas (solo web), cada una con su color. Entran una tras otra al llegar a la
 * sección; al pasar el ratón la tarjeta se eleva y se tiñe de su pastel, el icono gira y la flecha
 * avanza dentro de un círculo de su color. Con movimiento reducido todo aparece quieto.
 */
export function OtrasAreas({ actual, columnas }: { actual: TipoArea; columnas: number }) {
  const otras = ORDEN_TODAS.filter((t) => t !== actual);
  const { ref, reducido, visible, retraso } = useAlEntrar<HTMLDivElement>(90 * otras.length + 800);

  return (
    <div
      ref={ref}
      className={`oa${visible ? ' oa-visible' : ''}${reducido ? ' oa-quieto' : ''}`}
      style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}>
      <style>{CSS_OTRAS}</style>
      {otras.map((t, i) => {
        const area = AREAS[t];
        const Icono = area.icono;
        const { fondo, tono } = colorDe(area.lavado);
        return (
          <button
            key={t}
            type="button"
            className="oa-tarjeta"
            onClick={() => router.push({ pathname: '/profesionales/[tipo]', params: { tipo: t } })}
            style={{ transitionDelay: retraso(i * 90), '--oa-fondo': fondo, '--oa-tono': tono } as CSSProperties}>
            <span className="oa-icono">
              <Icono size={22} color={tono} strokeWidth={2.1} />
            </span>
            <span className="oa-textos">
              <span className="oa-etiqueta">
                {area.etiqueta}
                {area.pronto ? ' · Próximamente' : ''}
              </span>
              <span className="oa-nombre">{area.marca}</span>
              <span className="oa-resumen">{area.resumen}</span>
            </span>
            <span className="oa-flecha" aria-hidden>
              <ArrowRight className="oa-flecha-icono" size={18} color={colores.tinta} strokeWidth={2.4} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';
const REBOTE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const CSS_OTRAS = `
.oa { display: grid; gap: 14px; }
.oa-tarjeta {
  position: relative; overflow: hidden; isolation: isolate; width: 100%; min-height: 96px; margin: 0;
  display: flex; align-items: center; gap: 16px; padding: 18px 18px 18px 20px; text-align: left; cursor: pointer; font: inherit;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 22px;
  opacity: 0; transform: translateY(16px);
  transition: opacity 560ms ${CURVA}, transform 560ms ${CURVA}, border-color 220ms ease, box-shadow 320ms ease;
}
.oa-visible .oa-tarjeta { opacity: 1; transform: none; }
.oa-tarjeta:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.oa-tarjeta:active { transform: scale(0.98); }

/* Tinte del área que entra desde la izquierda al pasar el ratón. */
.oa-tarjeta::before {
  content: ''; position: absolute; inset: 0; z-index: -1; background: var(--oa-fondo);
  transform: scaleX(0); transform-origin: left center; transition: transform 460ms ${CURVA};
}

.oa-icono {
  width: 52px; height: 52px; flex-shrink: 0; border-radius: 16px; display: inline-flex; align-items: center; justify-content: center;
  background: var(--oa-fondo); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--oa-tono) 16%, transparent);
  transition: transform 460ms ${REBOTE}, background-color 260ms ease;
}
.oa-textos { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.oa-etiqueta {
  font-family: ${fuentes.semi}; font-size: 12px; letter-spacing: 0.4px; text-transform: uppercase; color: var(--oa-tono);
}
.oa-nombre { font-family: ${fuentes.semi}; font-size: 17px; line-height: 23px; color: ${colores.tinta}; }
.oa-resumen { font-family: ${fuentes.media}; font-size: 14px; line-height: 20px; color: ${colores.tinta2}; }

.oa-flecha {
  position: relative; width: 40px; height: 40px; flex-shrink: 0; border-radius: 50%; overflow: hidden;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid ${colores.linea}; background: ${colores.superficie};
  transition: background-color 260ms ease, border-color 260ms ease;
}
.oa-flecha-icono { transition: transform 360ms ${CURVA}; }

@media (hover: hover) {
  .oa-visible .oa-tarjeta:hover {
    transform: translateY(-4px); transition-delay: 0ms;
    border-color: color-mix(in srgb, var(--oa-tono) 30%, ${colores.linea}); box-shadow: 0 20px 40px -24px rgba(${tonoSombra},0.4);
  }
  .oa-tarjeta:hover::before { transform: scaleX(1); }
  .oa-tarjeta:hover .oa-icono { transform: rotate(-10deg) scale(1.06); background-color: ${colores.superficie}; }
  .oa-tarjeta:hover .oa-flecha { background: var(--oa-tono); border-color: var(--oa-tono); }
  .oa-tarjeta:hover .oa-flecha-icono { transform: translateX(3px); }
  .oa-tarjeta:hover .oa-flecha-icono path { stroke: ${colores.sobreTinta}; }
}

.oa-quieto .oa-tarjeta { opacity: 1; transform: none; transition: none; }
@media (prefers-reduced-motion: reduce) {
  .oa-tarjeta { opacity: 1 !important; transform: none !important; transition: none !important; }
  .oa-tarjeta::before, .oa-icono, .oa-flecha-icono { transition: none !important; }
  .oa-tarjeta:hover .oa-icono, .oa-tarjeta:hover .oa-flecha-icono { transform: none !important; }
}
`;
