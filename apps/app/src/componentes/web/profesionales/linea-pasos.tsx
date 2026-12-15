import type { CSSProperties } from 'react';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import type { Paso } from './contenido';

/** Tiempo entre un paso y el siguiente: lo que tarda la línea en llegar de uno a otro. */
const PASO_MS = 560;

/**
 * «Cómo empezar» de cada área (solo web), sobre el bloque oscuro: una línea de tiempo. Al llegar a la
 * sección, cada paso se enciende con una onda y la línea se dibuja hasta el siguiente, pasando del color
 * de uno al del otro. En una columna la línea baja en vertical. Con movimiento reducido todo aparece quieto.
 */
export function LineaPasos({ pasos, columnas }: { pasos: Paso[]; columnas: number }) {
  const { ref, reducido, visible, retraso } = useAlEntrar<HTMLOListElement>(PASO_MS * pasos.length + 900);
  const vertical = columnas === 1;

  return (
    <ol
      ref={ref}
      className={`ps${visible ? ' ps-visible' : ''}${reducido ? ' ps-quieto' : ''}${vertical ? ' ps-vertical' : ''}`}
      style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}>
      <style>{CSS_PASOS}</style>
      {pasos.map(({ icono: Icono, titulo, texto }, i) => {
        const { fondo, tono, vivo } = colorDe(i);
        const inicio = i * PASO_MS;
        // La línea sigue al siguiente paso de la misma fila (o al de abajo, en una columna).
        const conTramo = i < pasos.length - 1 && (vertical || (i + 1) % columnas !== 0);
        return (
          <li
            key={titulo}
            className="ps-paso"
            style={{ '--ps-fondo': fondo, '--ps-vivo': vivo, '--ps-tono': tono, '--ps-siguiente': colorDe(i + 1).vivo } as CSSProperties}>
            {conTramo ? (
              <span className="ps-tramo" aria-hidden>
                <span className="ps-relleno" style={{ transitionDelay: retraso(inicio + 200) }} />
              </span>
            ) : null}
            <span
              className="ps-nodo"
              aria-hidden
              style={{ transitionDelay: retraso(inicio), '--ps-retraso': `${inicio + 80}ms` } as CSSProperties}>
              <Icono size={26} color={tono} strokeWidth={2.1} />
              <span className="ps-numero">{i + 1}</span>
            </span>
            <div className="ps-cuerpo" style={{ transitionDelay: retraso(inicio + 140) }}>
              <span className="ps-etiqueta">Paso {i + 1}</span>
              <h3 className="ps-titulo">{titulo}</h3>
              <p className="ps-texto">{texto}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const NODO = 60;
const HUECO = 20;
const REBOTE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

const CSS_PASOS = `
.ps { list-style: none; margin: 0; padding: 0; display: grid; gap: 36px ${HUECO}px; }
.ps-paso { position: relative; display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.ps-vertical { row-gap: 28px; }
.ps-vertical .ps-paso { flex-direction: row; gap: 18px; }

/* Tramo de línea hasta el siguiente paso: un riel punteado y, encima, el color que se dibuja. */
.ps-tramo {
  position: absolute; top: ${NODO / 2 - 2}px; left: ${NODO + 12}px; width: calc(100% - ${NODO + 24 - HUECO}px); height: 4px;
  border-radius: 4px; background-image: linear-gradient(90deg, rgba(${tonoSombra},0.2) 50%, transparent 50%);
  background-size: 10px 4px;
}
.ps-vertical .ps-tramo {
  top: ${NODO + 10}px; left: ${NODO / 2 - 2}px; width: 4px; height: calc(100% - ${NODO + 20 - 28}px);
  background-image: linear-gradient(180deg, rgba(${tonoSombra},0.2) 50%, transparent 50%); background-size: 4px 10px;
}
.ps-relleno {
  position: absolute; inset: 0; border-radius: 4px;
  background: linear-gradient(90deg, var(--ps-vivo), var(--ps-siguiente));
  box-shadow: 0 0 12px -2px var(--ps-vivo);
  transform: scaleX(0); transform-origin: left center; transition: transform ${PASO_MS - 160}ms ${CURVA};
}
.ps-vertical .ps-relleno { background: linear-gradient(180deg, var(--ps-vivo), var(--ps-siguiente)); transform: scaleY(0); transform-origin: center top; }
.ps-visible .ps-relleno { transform: none; }

/* Nodo: el icono del paso en su pastel, con el número en una esquina. */
.ps-nodo {
  position: relative; z-index: 1; flex-shrink: 0; width: ${NODO}px; height: ${NODO}px; border-radius: 19px;
  display: inline-flex; align-items: center; justify-content: center; background: var(--ps-fondo);
  opacity: 0; transform: scale(0.5);
  transition: opacity 280ms ease, transform 520ms ${REBOTE}, box-shadow 320ms ease;
}
.ps-visible .ps-nodo { opacity: 1; transform: none; }
.ps-nodo::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; border: 2px solid var(--ps-vivo); opacity: 0; pointer-events: none;
}
.ps-visible .ps-nodo::after { animation: ps-onda 1100ms ease-out var(--ps-retraso, 0ms) forwards; }
@keyframes ps-onda { from { opacity: 0.8; transform: scale(1); } to { opacity: 0; transform: scale(1.7); } }
.ps-numero {
  position: absolute; top: -8px; right: -8px; min-width: 26px; height: 26px; padding: 0 6px; border-radius: 13px;
  display: inline-flex; align-items: center; justify-content: center;
  background: ${colores.relleno}; border: 2px solid #FFFFFF; color: ${colores.sobreAgua};
  font-family: ${fuentes.negrita}; font-size: 13px; line-height: 1;
}

.ps-cuerpo {
  display: flex; flex-direction: column; gap: 6px; min-width: 0;
  opacity: 0; transform: translateY(12px); transition: opacity 520ms ${CURVA}, transform 520ms ${CURVA};
}
.ps-visible .ps-cuerpo { opacity: 1; transform: none; }
.ps-etiqueta { font-family: ${fuentes.semi}; font-size: 13px; letter-spacing: 0.4px; text-transform: uppercase; color: var(--ps-tono); }
.ps-titulo { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 19px; line-height: 25px; color: ${colores.tinta}; }
.ps-texto { margin: 0; font-family: ${fuentes.media}; font-size: 16px; line-height: 24px; color: ${colores.tenue}; }

@media (hover: hover) {
  .ps-visible .ps-paso:hover .ps-nodo {
    transform: translateY(-4px) rotate(-4deg); transition-delay: 0ms;
    box-shadow: 0 14px 30px -8px var(--ps-vivo);
  }
}

.ps-quieto .ps-nodo, .ps-quieto .ps-cuerpo, .ps-quieto .ps-relleno { opacity: 1; transform: none; transition: none; }
.ps-quieto .ps-nodo::after { animation: none; }
@media (prefers-reduced-motion: reduce) {
  .ps-nodo, .ps-cuerpo, .ps-relleno { opacity: 1 !important; transform: none !important; transition: none !important; }
  .ps-nodo::after { animation: none !important; }
}
`;
