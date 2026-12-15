import { MessageCircle, Sparkles } from 'lucide-react-native';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import { colores, fuentes, tonoSombra, sombrasWeb } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import type { Pregunta } from './contenido';

/**
 * Preguntas frecuentes de cada área (solo web). A la izquierda, un chat que se «escribe» al llegar a la
 * sección y lleva al asistente; a la derecha, un acordeón con un color por pregunta que se abre con
 * una transición de altura. Con movimiento reducido todo aparece quieto.
 */
export function PreguntasFrecuentes({ preguntas, dosColumnas }: { preguntas: Pregunta[]; dosColumnas: boolean }) {
  const { ref, reducido, visible, retraso } = useAlEntrar<HTMLDivElement>(80 * preguntas.length + 2400);
  const [abierta, setAbierta] = useState<number | null>(0);
  // Fijo y no `useId` (una sola lista por página): las preguntas vienen en el HTML generado y los ids deben
  // coincidir con los del navegador.
  const base = 'pregunta';
  const lista = useRef<HTMLDivElement>(null);
  const [altoMinimo, setAltoMinimo] = useState<number | undefined>(undefined);

  // La lista reserva el alto que tendría con la respuesta más larga abierta: así abrir una u otra
  // pregunta (o cerrarlas todas) nunca cambia el alto de la página. Se recalcula si cambia el ancho.
  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    const medir = () => {
      const items = [...el.querySelectorAll<HTMLElement>('.pf-item')];
      const cabeceras = items.reduce((suma, it) => suma + (it.querySelector('h3')?.offsetHeight ?? 0) + 2, 0);
      const huecos = (items.length - 1) * 12;
      const respuesta = Math.max(0, ...items.map((it) => it.querySelector<HTMLElement>('.pf-respuesta-texto')?.offsetHeight ?? 0));
      setAltoMinimo(cabeceras + huecos + respuesta);
    };
    medir();
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir);
    observador?.observe(el);
    void document.fonts?.ready.then(medir);
    return () => observador?.disconnect();
  }, [preguntas]);

  return (
    <div
      ref={ref}
      className={`pf${visible ? ' pf-visible' : ''}${reducido ? ' pf-quieto' : ''}`}
      style={{ gridTemplateColumns: dosColumnas ? 'minmax(0, 0.85fr) minmax(0, 1.15fr)' : 'minmax(0, 1fr)' }}>
      <style>{CSS_PREGUNTAS}</style>

      <div className="pf-lado">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 id="ap-preguntas" className="pf-h2">
            Preguntas frecuentes
          </h2>
          <p className="pf-texto">Lo que más nos preguntan. Si te queda alguna duda, escríbenos.</p>
        </div>

        {/* Un chat de muestra: la pregunta, el asistente «escribiendo» y su respuesta. */}
        <div className="pf-chat" aria-hidden>
          <span className="pf-burbuja pf-usuario">Tengo otra pregunta</span>
          <span className="pf-respuesta">
            <span className="pf-avatar">
              <Sparkles size={14} color={colores.aguaTexto} strokeWidth={2.2} />
            </span>
            <span className="pf-pila">
              <span className="pf-burbuja pf-escribe">
                <span className="pf-punto" />
                <span className="pf-punto" />
                <span className="pf-punto" />
              </span>
              <span className="pf-burbuja pf-asistente">Escríbenos y te respondemos a tu correo.</span>
            </span>
          </span>
        </div>

        <button type="button" className="pf-boton" onClick={() => abrirAsistente('contacto')}>
          <MessageCircle size={18} color={colores.sobreTinta} strokeWidth={2.2} />
          Preguntar al asistente
        </button>
      </div>

      <div ref={lista} className="pf-lista" style={{ minHeight: altoMinimo }}>
        {preguntas.map((q, i) => {
          const { fondo, tono } = colorDe(i);
          const abierto = abierta === i;
          const idBoton = `${base}-p${i}`;
          const idPanel = `${base}-r${i}`;
          return (
            <div
              key={q.pregunta}
              className={`pf-item${abierto ? ' pf-abierto' : ''}`}
              style={{ transitionDelay: retraso(i * 80), '--pf-fondo': fondo, '--pf-tono': tono } as CSSProperties}>
              <h3 style={{ margin: 0 }}>
                <button
                  id={idBoton}
                  type="button"
                  className="pf-pregunta"
                  aria-expanded={abierto}
                  aria-controls={idPanel}
                  onClick={() => setAbierta(abierto ? null : i)}>
                  <span className="pf-numero" aria-hidden>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>{q.pregunta}</span>
                  <span className="pf-mas" aria-hidden />
                </button>
              </h3>
              <div id={idPanel} role="region" aria-labelledby={idBoton} className="pf-panel" inert={!abierto}>
                <div className="pf-panel-interior">
                  <p className="pf-respuesta-texto">{q.respuesta}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';
const REBOTE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const CSS_PREGUNTAS = `
.pf { display: grid; gap: 32px; align-items: start; }
.pf-lado { display: flex; flex-direction: column; gap: 22px; }
.pf-h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 34px; line-height: 40px; letter-spacing: -0.4px; color: ${colores.tinta}; }
.pf-texto { margin: 0; font-family: ${fuentes.media}; font-size: 17px; line-height: 26px; color: ${colores.tinta2}; }
@media (max-width: 767px) { .pf-h2 { font-size: 28px; line-height: 34px; } }

/* Chat de muestra. */
.pf-chat {
  display: flex; flex-direction: column; gap: 12px; padding: 22px; border-radius: 24px; border: 1px solid ${colores.linea};
  background:
    radial-gradient(260px 160px at 100% 0%, color-mix(in srgb, ${colores.agua} 26%, transparent), transparent 70%),
    radial-gradient(240px 160px at 0% 100%, color-mix(in srgb, #B9A2FF 22%, transparent), transparent 70%),
    ${colores.superficie};
}
.pf-burbuja {
  display: inline-flex; align-items: center; max-width: 85%; padding: 11px 15px; border-radius: 18px;
  font-family: ${fuentes.media}; font-size: 15px; line-height: 21px;
}
.pf-usuario { align-self: flex-end; background: ${colores.relleno}; color: ${colores.sobreTinta}; border-bottom-right-radius: 6px; }
.pf-respuesta { display: flex; align-items: flex-end; gap: 8px; }
.pf-avatar {
  width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; background: ${colores.aguaSuave};
  display: inline-flex; align-items: center; justify-content: center;
}
.pf-pila { display: grid; min-width: 0; }
.pf-pila > * { grid-area: 1 / 1; }
.pf-asistente, .pf-escribe {
  justify-self: start; background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea}; border-bottom-left-radius: 6px;
}
.pf-escribe { gap: 5px; padding: 15px 16px; }
.pf-punto { width: 7px; height: 7px; border-radius: 50%; background: ${colores.tenue}; }

/* Entrada del chat: pregunta, «escribiendo…» y respuesta, una tras otra. */
.pf-usuario, .pf-respuesta, .pf-asistente { opacity: 0; }
.pf-escribe { opacity: 0; }
.pf-visible .pf-usuario { animation: pf-aparece 480ms ${CURVA} 200ms both; }
.pf-visible .pf-respuesta { animation: pf-aparece 480ms ${CURVA} 700ms both; }
.pf-visible .pf-escribe { animation: pf-escribiendo 1300ms ease 700ms both; }
.pf-visible .pf-punto { animation: pf-salta 900ms ease-in-out 700ms 2; }
.pf-visible .pf-punto:nth-child(2) { animation-delay: 850ms; }
.pf-visible .pf-punto:nth-child(3) { animation-delay: 1000ms; }
.pf-visible .pf-asistente { animation: pf-aparece 480ms ${CURVA} 2000ms both; }
@keyframes pf-aparece { from { opacity: 0; transform: translateY(10px) scale(0.96); } to { opacity: 1; transform: none; } }
@keyframes pf-escribiendo { 0% { opacity: 0; } 15%, 85% { opacity: 1; } 100% { opacity: 0; } }
@keyframes pf-salta { 0%, 60%, 100% { transform: none; } 30% { transform: translateY(-5px); } }

.pf-boton {
  display: inline-flex; align-items: center; gap: 10px; align-self: flex-start; min-height: 52px; padding: 0 24px; margin: 0;
  border-radius: 999px; border: 1px solid ${colores.tinta}; cursor: pointer;
  background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 16px;
  box-shadow: ${sombrasWeb.brillo};
  transition: background-color 180ms ease, transform 180ms ${CURVA};
}
.pf-boton:hover { background: ${colores.rellenoHover}; }
.pf-boton:active { transform: scale(0.98); }

/* Acordeón. */
.pf-lista { display: flex; flex-direction: column; gap: 12px; }
.pf-item {
  border-radius: 20px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
  opacity: 0; transform: translateY(14px);
  transition: opacity 520ms ${CURVA}, transform 520ms ${CURVA}, border-color 260ms ease, background-color 320ms ease, box-shadow 320ms ease;
}
.pf-visible .pf-item { opacity: 1; transform: none; }
.pf-abierto {
  border-color: color-mix(in srgb, var(--pf-tono) 28%, ${colores.linea});
  background: color-mix(in srgb, var(--pf-fondo) 45%, ${colores.superficie});
  box-shadow: 0 18px 40px -28px rgba(${tonoSombra},0.4);
}
.pf-pregunta {
  display: flex; align-items: center; gap: 14px; width: 100%; min-height: 64px; margin: 0; padding: 12px 14px 12px 12px;
  background: none; border: 0; border-radius: 20px; cursor: pointer; text-align: left;
  font-family: ${fuentes.semi}; font-size: 17px; line-height: 23px; color: ${colores.tinta};
}
.pf-pregunta:focus-visible, .pf-boton:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.pf-numero {
  width: 40px; height: 40px; flex-shrink: 0; border-radius: 13px; display: inline-flex; align-items: center; justify-content: center;
  background: var(--pf-fondo); color: var(--pf-tono); font-family: ${fuentes.negrita}; font-size: 14px;
  transition: transform 420ms ${REBOTE}, background-color 260ms ease;
}
.pf-abierto .pf-numero { background: ${colores.superficie}; }

/* «+» dibujado con dos barras: al abrir gira y queda como «×» dentro de un círculo del color de la pregunta. */
.pf-mas {
  position: relative; width: 36px; height: 36px; flex-shrink: 0; border-radius: 50%;
  background: ${colores.superficie2}; color: ${colores.tinta};
  transition: background-color 260ms ease, color 260ms ease, transform 420ms ${REBOTE};
}
.pf-mas::before, .pf-mas::after {
  content: ''; position: absolute; left: 50%; top: 50%; width: 14px; height: 2.4px; border-radius: 2px;
  background: currentColor; transform: translate(-50%, -50%);
}
.pf-mas::after { transform: translate(-50%, -50%) rotate(90deg); }
.pf-abierto .pf-mas { background: var(--pf-tono); color: ${colores.sobreTinta}; transform: rotate(135deg); }

/* El panel se abre animando la fila de la rejilla de 0fr a 1fr: la altura exacta, sin medir. */
.pf-panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 380ms ${CURVA}; }
.pf-abierto .pf-panel { grid-template-rows: 1fr; }
.pf-panel-interior { overflow: hidden; min-height: 0; }
.pf-respuesta-texto {
  margin: 0; padding: 0 20px 20px 66px; font-family: ${fuentes.media}; font-size: 16px; line-height: 25px; color: ${colores.tinta2};
  opacity: 0; transform: translateY(-6px); transition: opacity 280ms ease, transform 380ms ${CURVA};
}
.pf-abierto .pf-respuesta-texto { opacity: 1; transform: none; transition-delay: 80ms; }
@media (max-width: 767px) { .pf-respuesta-texto { padding-left: 20px; } }

@media (hover: hover) {
  .pf-visible .pf-item:not(.pf-abierto):hover { border-color: ${colores.lineaFuerte}; transform: translateY(-2px); transition-delay: 0ms; }
  .pf-item:hover .pf-numero { transform: rotate(-8deg) scale(1.06); }
}

.pf-quieto .pf-item, .pf-quieto .pf-usuario, .pf-quieto .pf-respuesta, .pf-quieto .pf-asistente { opacity: 1; transform: none; transition: none; animation: none; }
.pf-quieto .pf-escribe { display: none; }
@media (prefers-reduced-motion: reduce) {
  .pf-item, .pf-usuario, .pf-respuesta, .pf-asistente, .pf-respuesta-texto { opacity: 1 !important; transform: none !important; animation: none !important; }
  .pf-escribe { display: none; }
  .pf-item, .pf-panel, .pf-mas, .pf-numero, .pf-respuesta-texto { transition: none !important; }
  .pf-abierto .pf-mas { transform: rotate(135deg) !important; }
}
`;
