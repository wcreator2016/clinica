import { router } from 'expo-router';
import { ArrowRight, Bot, MessageCircle, Zap } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { abrirAsistente } from '@/componentes/web/asistente/asistente';
import type { TipoProfesional } from '@/componentes/web/para-profesionales';
import { colorDe, useAlEntrar } from '@/componentes/web/profesionales/al-entrar';
import { AREAS } from '@/componentes/web/profesionales/contenido';
import { t, useVueltas } from '@/componentes/web/profesionales/escena-base';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';
import { PLANES, RECOMENDADO } from './contenido';

/** Una conversación de muestra por área: lo que cuenta el profesional y por qué le conviene el plan. */
const CHARLA: Record<TipoProfesional, { pregunta: string; porque: string }> = {
  medico: {
    pregunta: 'Atiendo en dos consultorios y quiero llevar el historial de mis pacientes.',
    porque: 'Hasta 3 consultorios e historial clínico privado.',
  },
  clinica: { pregunta: 'Tenemos dos sedes y unos diez médicos.', porque: 'Hasta 3 sedes y 15 médicos en tu ficha.' },
  farmacia: { pregunta: 'Quiero que me escriban por WhatsApp.', porque: 'Teléfono y WhatsApp en tu ficha.' },
  laboratorio: { pregunta: 'Quiero mostrar los análisis que hacemos.', porque: 'Tu logo y la lista de análisis y pruebas.' },
};

const T = { hola: 300, pregunta: 1300, escribe: 2200, respuesta: 3200 };
const VUELTA_MS = 7600;

/**
 * Cierre de la página de planes (solo web): un bloque oscuro con auroras del color del área y un
 * borde de luz que gira. A un lado, la invitación y los botones; al otro, una conversación de
 * muestra con el asistente que se repite y acaba recomendando un plan. Con movimiento reducido,
 * la conversación aparece completa y quieta.
 */
export function AyudaPlanes({ area, estrecho }: { area: TipoProfesional; estrecho: boolean }) {
  const { ref, reducido, visible } = useAlEntrar<HTMLElement>(0);
  const vuelta = useVueltas(visible, reducido, VUELTA_MS, VUELTA_MS);
  const { fondo, tono, vivo } = colorDe(AREAS[area].lavado);
  const charla = CHARLA[area];

  return (
    <section
      ref={ref}
      aria-labelledby="pl-ayuda"
      className={`ap-columna ap-seccion ay${visible ? ' ay-visible' : ''}${reducido ? ' ay-quieto' : ''}${estrecho ? ' ay-estrecho' : ''}`}
      style={{ '--ay-fondo': fondo, '--ay-tono': tono, '--ay-vivo': vivo } as CSSProperties}>
      <style>{CSS_AYUDA}</style>
      <span className="ay-capas" aria-hidden>
        <span className="ay-aurora ay-aurora-1" />
        <span className="ay-aurora ay-aurora-2" />
        <span className="ay-puntos" />
      </span>

      <div className="ay-texto">
        <span className="ay-chip">
          <span className="ay-latido" />
          Asistente de Sanu
        </span>
        <h2 id="pl-ayuda" className="ay-titulo">
          ¿No sabes cuál elegir?
        </h2>
        <p className="ay-parrafo">Cuéntale al asistente cómo atiendes y te recomendamos el plan que te conviene, en un minuto.</p>
        <div className="ay-botones">
          <button type="button" className="ay-boton ay-primario" onClick={() => abrirAsistente('profesional')}>
            <MessageCircle size={18} color={colores.tinta} strokeWidth={2.3} />
            Hablar con el asistente
            <span className="ay-flecha">
              <ArrowRight size={16} color={colores.sobreTinta} strokeWidth={2.5} />
            </span>
          </button>
          <button
            type="button"
            className="ay-boton ay-secundario"
            onClick={() => router.push({ pathname: '/profesionales/[tipo]', params: { tipo: area } })}>
            Ver la página de {AREAS[area].marca}
            <ArrowRight size={17} color={colores.sobreTinta} strokeWidth={2.3} />
          </button>
        </div>
      </div>

      {/* Conversación de muestra, en bucle */}
      <div className="ay-chat" aria-hidden>
        <div className="ay-chat-barra">
          <span className="ay-avatar">
            <Bot size={17} color={colores.tinta} strokeWidth={2.3} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="ay-chat-nombre">Asistente</span>
            <span className="ay-chat-estado">En línea</span>
          </span>
        </div>
        {/* El alto lo fija una copia invisible de la conversación más larga de todas las áreas; la
            animada va encima, así el bloque nunca crece mientras aparecen los mensajes. */}
        <div className="ay-pila">
          {(Object.keys(CHARLA) as TipoProfesional[]).map((a) => (
            <Mensajes key={a} charla={CHARLA[a]} fantasma />
          ))}
          <Mensajes key={`${area}-${vuelta}`} charla={charla} />
        </div>
      </div>
    </section>
  );
}

/** Los mensajes de la conversación. La versión `fantasma` no se ve: solo reserva el alto. */
function Mensajes({ charla, fantasma }: { charla: { pregunta: string; porque: string }; fantasma?: boolean }) {
  const entra = fantasma ? '' : ' ay-entra';
  return (
    <div className={`ay-mensajes${fantasma ? ' ay-fantasma' : ''}`}>
      <span className={`ay-burbuja ay-suya${entra}`} style={t(T.hola)}>
        ¿Cómo atiendes hoy?
      </span>
      <span className={`ay-burbuja ay-mia${entra}`} style={t(T.pregunta)}>
        {charla.pregunta}
      </span>
      <span className="ay-hueco">
        {!fantasma ? (
          <span className="ay-escribe" style={t(T.escribe)}>
            <span />
            <span />
            <span />
          </span>
        ) : null}
        <span className={`ay-burbuja ay-suya ay-recomienda${entra}`} style={t(T.respuesta)}>
          Te conviene
          <span className="ay-plan">
            <Zap size={14} color={colores.tinta} strokeWidth={2.6} />
            {PLANES[RECOMENDADO].nombre}
          </span>
          <span className="ay-porque">{charla.porque}</span>
        </span>
      </span>
    </div>
  );
}

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

const CSS_AYUDA = `
@property --ay-angulo { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
.ay {
  position: relative; isolation: isolate; display: grid; grid-template-columns: 1.05fr 0.95fr; align-items: center; gap: 48px;
  padding: 56px; border-radius: 34px; border: 1.5px solid transparent; color: ${colores.sobreTinta};
  background:
    linear-gradient(150deg, #13365C, ${colores.tinta} 60%) padding-box,
    conic-gradient(from var(--ay-angulo), var(--ay-vivo), transparent 20%, transparent 48%, color-mix(in srgb, var(--ay-vivo) 60%, #FFFFFF), transparent 75%, var(--ay-vivo)) border-box;
  box-shadow: 0 60px 100px -60px color-mix(in srgb, var(--ay-tono) 80%, rgba(${tonoSombra},0.9));
  animation: ay-girar 8s linear infinite;
}
@keyframes ay-girar { to { --ay-angulo: 360deg; } }
.ay-estrecho { grid-template-columns: 1fr; padding: 28px 22px; gap: 32px; }
.ay-capas { position: absolute; inset: 0; z-index: -1; overflow: hidden; border-radius: inherit; pointer-events: none; }
.ay-aurora { position: absolute; border-radius: 50%; filter: blur(70px); }
.ay-aurora-1 { width: 420px; height: 420px; right: -120px; top: -200px; background: var(--ay-vivo); opacity: 0.45; animation: ay-deriva-1 14s ease-in-out infinite alternate; }
.ay-aurora-2 { width: 380px; height: 380px; left: -160px; bottom: -220px; background: var(--ay-tono); opacity: 0.7; animation: ay-deriva-2 16s ease-in-out infinite alternate; }
@keyframes ay-deriva-1 { to { transform: translate(-120px, 80px) scale(1.15); } }
@keyframes ay-deriva-2 { to { transform: translate(140px, -60px) scale(1.1); } }
.ay-puntos {
  position: absolute; inset: 0;
  background: radial-gradient(circle, rgba(255,255,255,0.12) 1px, transparent 1.5px) 0 0 / 22px 22px;
  -webkit-mask-image: linear-gradient(110deg, transparent 30%, #000 75%); mask-image: linear-gradient(110deg, transparent 30%, #000 75%);
}

/* Texto y botones */
.ay-texto { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; min-width: 0; }
.ay-chip {
  display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px; border-radius: 999px;
  background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14);
  font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.sobreTinta};
}
.ay-latido { width: 8px; height: 8px; border-radius: 50%; background: var(--ay-vivo); }
.ay-visible .ay-latido { animation: ay-latir 1800ms ease-out infinite; }
@keyframes ay-latir { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ay-vivo) 60%, transparent); } 100% { box-shadow: 0 0 0 9px transparent; } }
.ay-titulo { margin: 0; font-family: ${fuentes.negrita}; font-weight: 700; font-size: 46px; line-height: 50px; letter-spacing: -1.2px; color: ${colores.sobreTinta}; }
.ay-estrecho .ay-titulo { font-size: 32px; line-height: 37px; letter-spacing: -0.6px; }
.ay-parrafo { margin: 0; max-width: 460px; font-size: 17px; line-height: 27px; color: ${colores.sobreTintaSuave}; }
.ay-botones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
.ay-boton {
  display: inline-flex; align-items: center; gap: 10px; min-height: 54px; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 15px; transition: background-color 220ms ease, transform 180ms ${CURVA}, box-shadow 220ms ease;
}
.ay-boton:active { transform: scale(0.98); }
.ay-boton:focus-visible { outline: 3px solid var(--ay-vivo); outline-offset: 3px; }
.ay-primario { padding: 0 8px 0 20px; border: 0; background: var(--ay-vivo); color: ${colores.tinta}; box-shadow: 0 16px 34px -14px var(--ay-vivo); }
.ay-primario:hover { background: color-mix(in srgb, var(--ay-vivo) 80%, #FFFFFF); }
.ay-flecha { width: 38px; height: 38px; margin-left: 4px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: ${colores.relleno}; transition: transform 320ms ${CURVA}; }
.ay-primario:hover .ay-flecha { transform: translateX(3px); }
.ay-secundario { padding: 0 20px; background: rgba(255,255,255,0.06); color: ${colores.sobreTinta}; border: 1px solid rgba(255,255,255,0.22); }
.ay-secundario:hover { background: rgba(255,255,255,0.12); }

/* Chat de muestra: cristal sobre el fondo oscuro, flotando. */
.ay-chat {
  justify-self: end; width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 16px; padding: 18px;
  border-radius: 26px; background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.14);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
  box-shadow: 0 30px 60px -30px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.12) inset;
}
.ay-estrecho .ay-chat { justify-self: stretch; max-width: none; }
.ay-visible .ay-chat { animation: ay-flotar 7s ease-in-out infinite alternate; }
@keyframes ay-flotar { from { translate: 0 0; rotate: -1deg; } to { translate: 0 -10px; rotate: 0.5deg; } }
.ay-chat-barra { display: flex; align-items: center; gap: 10px; padding-bottom: 14px; border-bottom: 1px solid rgba(255,255,255,0.1); }
.ay-avatar { width: 36px; height: 36px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; background: var(--ay-vivo); }
.ay-chat-nombre { font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.sobreTinta}; }
.ay-chat-estado { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: ${colores.sobreTintaSuave}; }
.ay-chat-estado::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #6FD3A0; }
.ay-pila { display: grid; }
.ay-pila > * { grid-area: 1 / 1; }
.ay-fantasma { visibility: hidden; }
.ay-mensajes { display: flex; flex-direction: column; justify-content: flex-start; gap: 10px; }
/* Hueco de la respuesta: los puntos «escribiendo» ocupan el mismo sitio, sin empujar nada. */
.ay-hueco { position: relative; align-self: stretch; display: flex; flex-direction: column; align-items: flex-start; }
.ay-hueco > .ay-burbuja { box-sizing: border-box; max-width: 86%; }
.ay-burbuja { box-sizing: border-box; max-width: 86%; padding: 11px 15px; font-size: 14px; line-height: 20px; border-radius: 18px; }
.ay-suya { align-self: flex-start; background: rgba(255,255,255,0.1); color: ${colores.sobreTinta}; border-bottom-left-radius: 6px; }
.ay-mia { align-self: flex-end; background: ${colores.sobreTinta}; color: ${colores.tinta}; border-bottom-right-radius: 6px; }
.ay-recomienda { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.ay-plan {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px;
  background: var(--ay-vivo); color: ${colores.tinta}; font-family: ${fuentes.semi}; font-size: 14px;
}
.ay-porque { font-size: 13px; color: ${colores.sobreTintaSuave}; }

/* Entradas de la conversación: cada burbuja en su momento; los puntos «escribiendo» se van al llegar la respuesta. */
.ay-entra { opacity: 0; transform: translateY(10px) scale(0.96); transform-origin: left bottom; }
.ay-mia.ay-entra { transform-origin: right bottom; }
.ay-visible .ay-entra { animation: ay-aparece 460ms ${CURVA} var(--em-t) both; }
@keyframes ay-aparece { to { opacity: 1; transform: none; } }
.ay-visible .ay-recomienda { animation: ay-aparece 460ms ${CURVA} var(--em-t) both, ay-brillo 1600ms ease-out calc(var(--em-t) + 300ms) 1; }
@keyframes ay-brillo { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ay-vivo) 50%, transparent); } 100% { box-shadow: 0 0 0 14px transparent; } }
.ay-escribe {
  position: absolute; left: 0; top: 0; display: inline-flex; gap: 4px; padding: 12px 14px; border-radius: 18px; border-bottom-left-radius: 6px;
  background: rgba(255,255,255,0.1); opacity: 0;
}
.ay-visible .ay-escribe { animation: ay-escribiendo 1000ms ease var(--em-t) both; }
@keyframes ay-escribiendo { 0% { opacity: 0; } 15%, 85% { opacity: 1; } 100% { opacity: 0; } }
.ay-escribe > span { width: 7px; height: 7px; border-radius: 50%; background: ${colores.sobreTintaSuave}; }
.ay-visible .ay-escribe > span { animation: ay-punto 900ms ease-in-out infinite; }
.ay-escribe > span:nth-child(2) { animation-delay: 150ms !important; }
.ay-escribe > span:nth-child(3) { animation-delay: 300ms !important; }
@keyframes ay-punto { 0%, 100% { transform: none; opacity: 0.5; } 50% { transform: translateY(-4px); opacity: 1; } }

.ay-quieto, .ay-quieto .ay-aurora, .ay-quieto .ay-chat, .ay-quieto .ay-latido, .ay-quieto .ay-entra, .ay-quieto .ay-recomienda { animation: none !important; }
.ay-quieto .ay-entra { opacity: 1; transform: none; }
.ay-quieto .ay-escribe { display: none; }
@media (prefers-reduced-motion: reduce) {
  .ay, .ay-aurora, .ay-chat, .ay-latido, .ay-entra, .ay-recomienda, .ay-escribe > span { animation: none !important; }
  .ay-entra { opacity: 1 !important; transform: none !important; }
  .ay-escribe { display: none !important; }
  .ay-boton, .ay-flecha { transition: none; }
}
`;
