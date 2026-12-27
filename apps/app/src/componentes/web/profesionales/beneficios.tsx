import type { CSSProperties, MouseEvent } from 'react';
import { useTextoPrecios } from '@/datos/tasa';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import type { Beneficio } from './contenido';

/**
 * «Lo que incluye» de cada área (solo web). Las tarjetas entran una tras otra al llegar a la sección;
 * al pasar el ratón se elevan, una luz suave sigue al cursor y el icono responde. Con movimiento
 * reducido todo aparece quieto.
 */
export function GrillaBeneficios({ beneficios, columnas }: { beneficios: Beneficio[]; columnas: number }) {
  const { ref: caja, reducido, visible, retraso } = useAlEntrar<HTMLDivElement>(70 * beneficios.length + 900);

  const textoPrecios = useTextoPrecios();

  // La luz sigue al cursor sin volver a pintar React: solo cambian dos variables CSS.
  const mover = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--bn-x', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--bn-y', `${e.clientY - r.top}px`);
  };

  return (
    <div
      ref={caja}
      className={`bn${visible ? ' bn-visible' : ''}${reducido ? ' bn-quieto' : ''}`}
      style={{ display: 'grid', gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))`, gap: 16 }}>
      <style>{CSS_BENEFICIOS}</style>
      {beneficios.map(({ icono: Icono, titulo, texto }, i) => (
        <article
          key={titulo}
          className="bn-tarjeta"
          onMouseMove={reducido ? undefined : mover}
          style={
            {
              transitionDelay: retraso(i * 70),
              '--bn-fondo': colorDe(i).fondo,
              '--bn-tono': colorDe(i).tono,
            } as CSSProperties
          }>
          <span className="bn-icono" style={{ transitionDelay: retraso(i * 70 + 160) }}>
            <span className="bn-icono-interior">
              <Icono size={26} color={colorDe(i).tono} strokeWidth={2.1} />
            </span>
          </span>
          <h3 className="bn-titulo">{titulo}</h3>
          <p className="bn-texto">{textoPrecios(texto)}</p>
        </article>
      ))}
    </div>
  );
}

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

const CSS_BENEFICIOS = `
.bn-tarjeta {
  position: relative; overflow: hidden; isolation: isolate;
  display: flex; flex-direction: column; gap: 10px; padding: 26px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 22px;
  opacity: 0; transform: translateY(18px);
  transition: opacity 620ms ${CURVA}, transform 620ms ${CURVA}, border-color 220ms ease, box-shadow 320ms ease;
}
.bn-visible .bn-tarjeta { opacity: 1; transform: none; }

/* Luz que sigue al cursor y un filo arriba que se dibuja al pasar el ratón, ambos del color de la tarjeta. */
.bn-tarjeta::before {
  content: ''; position: absolute; inset: 0; z-index: -1; opacity: 0; transition: opacity 260ms ease;
  background: radial-gradient(260px circle at var(--bn-x, 50%) var(--bn-y, 0%), var(--bn-fondo), transparent 70%);
}
.bn-tarjeta::after {
  content: ''; position: absolute; left: 0; right: 0; top: 0; height: 3px;
  background: var(--bn-tono);
  transform: scaleX(0); transform-origin: left center; transition: transform 420ms ${CURVA};
}

.bn-icono {
  position: relative; width: 56px; height: 56px; margin-bottom: 8px; border-radius: 17px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--bn-fondo);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--bn-tono) 16%, transparent);
  transform: scale(0.6) rotate(-12deg); opacity: 0;
  transition: transform 560ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 300ms ease, box-shadow 320ms ease;
}
.bn-visible .bn-icono { transform: none; opacity: 1; }
/* Brillo suave del color de la tarjeta detrás del icono; se aviva al pasar el ratón. */
.bn-icono::before {
  content: ''; position: absolute; inset: -6px; z-index: -1; border-radius: 22px;
  background: var(--bn-tono); opacity: 0.1; filter: blur(12px); transition: opacity 320ms ease;
}
.bn-icono-interior { display: inline-flex; transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1); }

.bn-titulo { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 18px; line-height: 24px; color: ${colores.tinta}; }
.bn-texto { margin: 0; font-family: ${fuentes.media}; font-size: 16px; line-height: 24px; color: ${colores.tinta2}; }

@media (hover: hover) {
  .bn-visible .bn-tarjeta:hover {
    transform: translateY(-4px);
    border-color: color-mix(in srgb, var(--bn-tono) 30%, ${colores.linea}); box-shadow: 0 22px 44px -24px rgba(${tonoSombra},0.35);
  }
  .bn-tarjeta:hover::before { opacity: 1; }
  .bn-tarjeta:hover::after { transform: scaleX(1); }
  .bn-tarjeta:hover .bn-icono::before { opacity: 0.26; }
  .bn-tarjeta:hover .bn-icono-interior { transform: scale(1.12) rotate(-8deg); }
}

.bn-quieto .bn-tarjeta, .bn-quieto .bn-icono { opacity: 1; transform: none; transition: none; }
.bn-quieto .bn-tarjeta::before, .bn-quieto .bn-tarjeta::after, .bn-quieto .bn-icono-interior { transition: none; }
@media (prefers-reduced-motion: reduce) {
  .bn-tarjeta, .bn-icono { opacity: 1 !important; transform: none !important; transition: none !important; }
  .bn-icono-interior { transform: none !important; }
}
`;
