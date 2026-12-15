import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';
import { colorDe } from './al-entrar';

/**
 * Base común de las escenas de portada de cada área (solo web): el escenario, la ventana central,
 * el teléfono, las tarjetas flotantes y el aviso, con sus entradas y flotaciones. Cada escena añade
 * sus piezas propias. Todo respeta el movimiento reducido (clase `em-quieto` y la media query).
 */

/** Momento de entrada de una pieza, en ms desde que la escena llega a la pantalla (o desde que empieza su vuelta). */
export const t = (ms: number) => ({ '--em-t': `${ms}ms` }) as CSSProperties;

/**
 * Cuenta las vueltas del bucle de una escena: la primera dura `primeraMs` (mientras se arma) y las
 * siguientes `vueltaMs`. Quieta hasta que la escena se ve y siempre quieta con movimiento reducido.
 */
export function useVueltas(visible: boolean, reducido: boolean, primeraMs: number, vueltaMs: number) {
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (!visible || reducido) return;
    const espera = setTimeout(() => setVuelta((v) => v + 1), vuelta === 0 ? primeraMs : vueltaMs);
    return () => clearTimeout(espera);
  }, [visible, reducido, vuelta, primeraMs, vueltaMs]);
  return vuelta;
}


/** Un plano de calles ilustrado (sin datos reales): manzanas, calles, un parque y un río. */
export function CallesMapa({
  ancho,
  alto,
  horizontales,
  verticales,
  parque,
  rio,
  children,
}: {
  ancho: number;
  alto: number;
  horizontales: number[];
  verticales: number[];
  parque: { x: number; y: number; w: number; h: number };
  rio: string;
  children?: ReactNode;
}) {
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`}>
      <rect width={ancho} height={alto} fill="#EEF2F6" />
      <path d={rio} fill="none" stroke={colorDe(0).fondo} strokeWidth={24} strokeLinecap="round" />
      <rect x={parque.x} y={parque.y} width={parque.w} height={parque.h} rx={12} fill={colorDe(1).fondo} />
      {[0.25, 0.55, 0.8].map((f, i) => (
        <circle
          key={f}
          cx={parque.x + parque.w * f}
          cy={parque.y + parque.h * (i % 2 ? 0.65 : 0.35)}
          r={9}
          fill={colorDe(1).vivo}
          opacity={0.55}
        />
      ))}
      {horizontales.map((y, i) => (
        <line key={`h${y}`} x1={0} x2={ancho} y1={y} y2={y} stroke="#FFFFFF" strokeWidth={i === 1 ? 16 : 11} />
      ))}
      {verticales.map((x) => (
        <line key={`v${x}`} x1={x} x2={x} y1={0} y2={alto} stroke="#FFFFFF" strokeWidth={11} />
      ))}
      {children}
    </svg>
  );
}


/**
 * Una chincheta en un plano, colocada en % de la caja. Entra en `entra` ms; con `salta` da un salto
 * con onda en ese momento (cambiar `salta.clave` la repite).
 */
export function Pin({
  x,
  y,
  tono,
  entra,
  chico,
  salta,
  children,
}: {
  x: number;
  y: number;
  tono: string;
  entra: number;
  chico?: boolean;
  salta?: { clave: string | number; espera: number };
  children: ReactNode;
}) {
  return (
    <span className="em-pin em-entra" style={{ ...t(entra), left: `${x}%`, top: `${y}%`, '--em-tono': tono } as CSSProperties}>
      <span className={`em-pin-escala${chico ? ' em-pin-chico' : ''}`}>
        <span className="em-pin-sombra" />
        {salta ? <span key={`o${salta.clave}`} className="em-pin-onda" style={t(salta.espera)} /> : null}
        <span
          key={salta ? `s${salta.clave}` : 'quieta'}
          className={`em-pin-salto${salta ? ' em-pin-salta' : ''}`}
          style={salta ? t(salta.espera) : undefined}>
          <span className="em-pin-cabeza">{children}</span>
        </span>
      </span>
    </span>
  );
}

export const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const REBOTE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const FILA = 34;

export const CSS_ESCENA = `
.em { position: relative; width: 100%; height: 600px; font-family: ${fuentes.media}; color: ${colores.tinta}; }
.em-estrecho { height: auto; display: flex; flex-direction: column; gap: 14px; }

/* Fondo: manchas de color suaves y una retícula de puntos. */
.em-fondo {
  position: absolute; inset: -40px -24px; z-index: 0; pointer-events: none; border-radius: 40px;
  background:
    radial-gradient(420px 300px at 18% 30%, color-mix(in srgb, ${colorDe(0).vivo} 30%, transparent), transparent 70%),
    radial-gradient(380px 280px at 85% 25%, color-mix(in srgb, ${colorDe(3).vivo} 26%, transparent), transparent 70%),
    radial-gradient(360px 260px at 60% 95%, color-mix(in srgb, ${colorDe(1).vivo} 22%, transparent), transparent 70%),
    radial-gradient(circle, color-mix(in srgb, ${colores.tinta} 12%, transparent) 1px, transparent 1.5px) 0 0 / 22px 22px;
  -webkit-mask-image: radial-gradient(closest-side, #000 70%, transparent);
          mask-image: radial-gradient(closest-side, #000 70%, transparent);
}
.em-estrecho .em-fondo { inset: -20px -8px; }

/* Entrada de cada pieza en su momento (--em-t). */
.em-entra { opacity: 0; transform: translateY(18px) scale(0.97); }
.em-visible .em-entra { animation: em-aparece 640ms ${CURVA} var(--em-t, 0ms) both; }
@keyframes em-aparece { from { opacity: 0; transform: translateY(18px) scale(0.97); } to { opacity: 1; transform: none; } }

.em-ventana {
  position: absolute; z-index: 1; left: 50%; top: 40px; width: min(720px, 64%); margin-left: calc(min(720px, 64%) / -2 - 40px);
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 26px; padding: 18px 20px 16px;
  box-shadow: 0 40px 80px -40px rgba(${tonoSombra},0.45), 0 2px 0 rgba(255,255,255,0.8) inset;
}
.em-estrecho .em-ventana { position: relative; left: auto; top: auto; width: 100%; margin: 0; padding: 14px; }
.em-barra { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.em-titulo { display: flex; align-items: center; gap: 10px; font-family: ${fuentes.semi}; font-size: 17px; }
.em-icono { width: 36px; height: 36px; flex-shrink: 0; border-radius: 11px; display: inline-flex; align-items: center; justify-content: center; }
.em-segmento { display: inline-flex; padding: 3px; border-radius: 999px; background: ${colores.superficie2}; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tenue}; }
.em-segmento > span { padding: 6px 14px; border-radius: 999px; }
.em-segmento-activo { background: ${colores.relleno}; color: ${colores.sobreTinta}; }

.em-rejilla { position: relative; display: grid; grid-template-rows: 30px repeat(10, ${FILA}px); column-gap: 6px; }
.em-dia { font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tenue}; text-align: center; align-self: center; }
.em-hora { grid-column: 1; font-size: 12px; color: ${colores.tenue}; align-self: start; margin-top: -7px; }
.em-lineas {
  z-index: 0; border-top: 1px solid ${colores.linea};
  background: repeating-linear-gradient(to bottom, transparent 0 ${FILA - 1}px, ${colores.linea} ${FILA - 1}px ${FILA}px);
}
.em-cita {
  position: relative; z-index: 1; margin: 2px 0; border-radius: 9px; overflow: hidden;
  display: flex; flex-direction: column; justify-content: center; gap: 5px; padding: 4px 8px 4px 11px;
  background: var(--em-fondo);
}
.em-raya { position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--em-tono); }
.em-cita::after {
  content: ''; display: block; height: 6px; width: 70%; border-radius: 3px; background: color-mix(in srgb, var(--em-tono) 30%, transparent);
}
.em-estado { font-family: ${fuentes.semi}; font-size: 11px; color: var(--em-tono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.em-cita-por-responder { background: ${colores.superficie}; border: 1.5px dashed ${colorDe(2).tono}; --em-tono: ${colorDe(2).tono}; }
.em-cita-por-responder .em-raya { display: none; }
.em-cita-nueva { box-shadow: 0 0 0 2px ${colorDe(0).tono}; }
.em-visible .em-cita-nueva { animation: em-aparece 640ms ${CURVA} var(--em-t) both, em-pulso 1600ms ease-out calc(var(--em-t) + 400ms) 2; }
@keyframes em-pulso {
  0% { box-shadow: 0 0 0 2px ${colorDe(0).tono}, 0 0 0 0 color-mix(in srgb, ${colorDe(0).tono} 45%, transparent); }
  100% { box-shadow: 0 0 0 2px ${colorDe(0).tono}, 0 0 0 14px transparent; }
}

.em-leyenda { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 14px; font-size: 13px; color: ${colores.tinta2}; }
.em-leyenda-item { display: inline-flex; align-items: center; gap: 7px; }
.em-muestra { width: 14px; height: 14px; border-radius: 4px; border-left: 4px solid; }
.em-muestra-flexible { border: 1.5px dashed ${colorDe(2).tono}; background: ${colores.superficie}; }

/* Línea de «Ahora»: baja despacio por la mañana y vuelve. */
.em-ahora { position: relative; z-index: 2; pointer-events: none; }
.em-ahora-linea {
  position: absolute; left: -6px; right: 0; top: 12%; height: 2px; border-radius: 2px;
  background: linear-gradient(90deg, ${colorDe(4).tono}, color-mix(in srgb, ${colorDe(4).tono} 25%, transparent));
  opacity: 0;
}
.em-visible .em-ahora-linea { animation: em-aparece-linea 600ms ease 1400ms both, em-ahora 26s ease-in-out 1400ms infinite alternate; }
@keyframes em-aparece-linea { from { opacity: 0; } to { opacity: 1; } }
@keyframes em-ahora { from { top: 12%; } to { top: 88%; } }
.em-ahora-punto {
  position: absolute; left: -5px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: ${colorDe(4).tono};
  box-shadow: 0 0 0 4px color-mix(in srgb, ${colorDe(4).tono} 22%, transparent);
}

/* Teléfono */
.em-telefono {
  position: absolute; z-index: 3; right: 2%; top: 70px; width: 236px; padding: 10px; border-radius: 40px;
  background: ${colores.tinta}; box-shadow: 0 40px 70px -30px rgba(${tonoSombra},0.6);
}
.em-pantalla {
  display: flex; flex-direction: column; gap: 14px; padding: 26px 16px 18px; border-radius: 31px; background: ${colores.superficie};
  min-height: 380px;
}
.em-tel-titulo { font-family: ${fuentes.semi}; font-size: 17px; }
.em-tel-dias, .em-tel-horas { display: grid; gap: 7px; }
.em-tel-dias { grid-template-columns: repeat(3, 1fr); }
.em-tel-horas { grid-template-columns: repeat(2, 1fr); }
.em-chip {
  display: inline-flex; align-items: center; justify-content: center; height: 36px; border-radius: 12px;
  border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta};
}
.em-chip-activo { background: ${colores.aguaSuave}; border-color: ${colores.aguaBorde}; color: ${colores.aguaTexto}; }
.em-chip-elegida { position: relative; }
.em-visible .em-chip-elegida { animation: em-elige 500ms ${REBOTE} var(--em-t) both; }
/* El toque del dedo: una onda que se abre sobre la hora elegida. */
.em-chip-elegida::after {
  content: ''; position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%;
  background: color-mix(in srgb, ${colores.agua} 55%, transparent); opacity: 0; pointer-events: none;
}
.em-visible .em-chip-elegida::after { animation: em-toque 700ms ease-out calc(var(--em-t) - 120ms) both; }
@keyframes em-toque { 0% { opacity: 0.9; transform: scale(0.3); } 100% { opacity: 0; transform: scale(1.6); } }
@keyframes em-elige {
  0% { background: ${colores.superficie}; color: ${colores.tinta}; transform: scale(1); }
  50% { transform: scale(0.92); }
  100% { background: ${colores.relleno}; border-color: ${colores.relleno}; color: ${colores.sobreTinta}; transform: scale(1); }
}
.em-tel-boton {
  margin-top: auto; display: inline-flex; align-items: center; justify-content: center; height: 44px; border-radius: 999px;
  background: ${colores.superficie2}; color: ${colores.tenue}; font-family: ${fuentes.semi}; font-size: 14px;
}
.em-visible .em-tel-boton { animation: em-listo 420ms ease var(--em-t) both; }
@keyframes em-listo { to { background: ${colores.agua}; color: ${colores.sobreAgua}; } }

/* Tarjetas flotantes */
.em-tarjeta {
  position: absolute; z-index: 4; display: flex; gap: 12px; padding: 14px 16px; border-radius: 18px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 24px 50px -24px rgba(${tonoSombra},0.45);
}
.em-estrecho .em-tarjeta { position: relative; left: auto; right: auto; top: auto; bottom: auto; align-self: flex-start; }
.em-fuerte { font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.em-suave { font-size: 13px; color: ${colores.tenue}; }
.em-aviso { left: 1%; top: 10px; align-items: center; background: ${colores.tinta}; border-color: ${colores.tinta}; }
.em-aviso .em-fuerte { color: ${colores.sobreTinta}; }
.em-aviso .em-suave { color: ${colores.sobreTintaSuave}; }
.em-aviso-icono {
  width: 34px; height: 34px; border-radius: 50%; background: ${colorDe(0).tono}; display: inline-flex; align-items: center; justify-content: center;
}
.em-visible .em-aviso { animation-name: em-desliza; }
@keyframes em-desliza { from { opacity: 0; transform: translateX(-28px) scale(0.96); } to { opacity: 1; transform: none; } }
.em-visible .em-aviso .em-aviso-icono { animation: em-campana 900ms ease calc(var(--em-t) + 500ms) 2; }
@keyframes em-campana { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(16deg); } 40% { transform: rotate(-12deg); } 60% { transform: rotate(8deg); } 80% { transform: rotate(-4deg); } }
.em-solicitud { left: 0; bottom: -28px; flex-direction: column; gap: 4px; }
.em-mini {
  display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 12px; border-radius: 999px;
  border: 1px solid ${colores.lineaFuerte}; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta};
}
.em-mini-oscuro { background: ${colores.tinta}; border-color: ${colores.tinta}; color: ${colores.sobreTinta}; }
.em-perfil { right: 23%; bottom: -14px; align-items: center; }
.em-barrita { display: block; height: 8px; border-radius: 4px; background: ${colores.linea}; }
.em-publicado {
  display: inline-flex; align-items: center; gap: 6px; margin-left: 6px; padding: 5px 10px; border-radius: 999px;
  background: #D4EEDB; color: #1D6B3A; font-family: ${fuentes.semi}; font-size: 12px;
}
.em-latido { width: 7px; height: 7px; border-radius: 50%; background: #1D6B3A; }
.em-visible .em-latido { animation: em-latir 1800ms ease-out infinite; }
@keyframes em-latir { 0% { box-shadow: 0 0 0 0 rgba(29,107,58,0.5); } 100% { box-shadow: 0 0 0 8px rgba(29,107,58,0); } }

/* Flotación lenta de las piezas sueltas, una vez dentro. */
.em-visible .em-flota { animation: em-aparece 640ms ${CURVA} var(--em-t, 0ms) both, em-flotar 6s ease-in-out calc(var(--em-t, 0ms) + 700ms) infinite alternate; }
@keyframes em-flotar { from { translate: 0 0; } to { translate: 0 -10px; } }

.em-quieto .em-entra, .em-quieto .em-flota, .em-quieto .em-cita-nueva, .em-quieto .em-chip-elegida,
.em-quieto .em-tel-boton, .em-quieto .em-aviso-icono, .em-quieto .em-latido { opacity: 1; transform: none; animation: none !important; }
.em-quieto .em-ahora-linea { opacity: 1; animation: none !important; top: 40%; }
.em-quieto .em-chip-elegida::after { animation: none !important; }
.em-quieto .em-chip-elegida { background: ${colores.relleno}; border-color: ${colores.relleno}; color: ${colores.sobreTinta}; }
.em-quieto .em-tel-boton { background: ${colores.agua}; color: ${colores.sobreAgua}; }
@media (prefers-reduced-motion: reduce) {
  .em-entra, .em-flota, .em-cita-nueva, .em-aviso-icono, .em-latido, .em-chip-elegida::after { opacity: 1 !important; transform: none !important; animation: none !important; }
  .em-chip-elegida::after { opacity: 0 !important; }
  .em-ahora-linea { opacity: 1 !important; animation: none !important; top: 40%; }
  .em-chip-elegida { animation: none !important; background: ${colores.relleno}; color: ${colores.sobreTinta}; }
  .em-tel-boton { animation: none !important; background: ${colores.agua}; color: ${colores.sobreAgua}; }
}
/* Plano: el SVG llena la caja, que guarda su proporción, y las chinchetas se colocan en %. */
.em-mapa { position: relative; overflow: hidden; border-radius: 18px; border: 1px solid ${colores.linea}; background: #EEF2F6; }
.em-mapa > svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.em-pin { position: absolute; z-index: 2; width: 0; height: 0; }
.em-pin-escala { position: absolute; left: 0; top: 0; }
.em-pin-chico { transform: scale(0.72); }
.em-pin-salto { position: absolute; left: 0; top: 0; }
.em-pin-sombra { position: absolute; left: -9px; top: -3px; width: 18px; height: 6px; border-radius: 50%; background: rgba(${tonoSombra},0.22); }
.em-pin-cabeza {
  position: absolute; left: -17px; top: -41px; width: 34px; height: 34px; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center; border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
  background: var(--em-tono); border: 2px solid #FFFFFF; box-shadow: 0 8px 16px -8px rgba(${tonoSombra},0.7);
}
.em-pin-cabeza > * { transform: rotate(45deg); }
.em-visible .em-pin-salta { animation: em-saltar 900ms ${CURVA} var(--em-t) both; }
@keyframes em-saltar { 0% { transform: none; } 30% { transform: translateY(-16px); } 55% { transform: none; } 75% { transform: translateY(-5px); } 100% { transform: none; } }
.em-pin-onda {
  position: absolute; left: -26px; top: -26px; width: 52px; height: 52px; border-radius: 50%;
  border: 2px solid var(--em-tono); opacity: 0; pointer-events: none;
}
.em-visible .em-pin-onda { animation: em-onda 1400ms ease-out var(--em-t) 2; }
@keyframes em-onda { from { opacity: 0.9; transform: scale(0.3); } to { opacity: 0; transform: scale(1.8); } }

/* «Estás aquí»: un punto azul que late. */
.em-yo { position: absolute; z-index: 3; width: 0; height: 0; }
.em-yo::before {
  content: ''; position: absolute; left: -8px; top: -8px; width: 16px; height: 16px; border-radius: 50%; box-sizing: border-box;
  background: ${colorDe(0).tono}; border: 3px solid #FFFFFF; box-shadow: 0 2px 6px rgba(${tonoSombra},0.4);
}
.em-yo::after {
  content: ''; position: absolute; left: -20px; top: -20px; width: 40px; height: 40px; border-radius: 50%;
  background: color-mix(in srgb, ${colorDe(0).tono} 22%, transparent);
}
.em-visible .em-yo::after { animation: em-latir-yo 2000ms ease-out infinite; }
@keyframes em-latir-yo { from { transform: scale(0.4); opacity: 1; } to { transform: scale(1.3); opacity: 0; } }

/* Filas de lista en el teléfono; la elegida se tiñe con un toque. */
.em-tel-lista { display: flex; flex-direction: column; gap: 8px; }
.em-fila {
  position: relative; display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 14px;
  border: 1px solid ${colores.linea}; background: ${colores.superficie};
}
.em-fila-icono { width: 32px; height: 32px; flex-shrink: 0; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; }
.em-fila-textos { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.em-visible .em-fila-elegida { animation: em-fila-elige 500ms ${REBOTE} var(--em-t) both; }
@keyframes em-fila-elige {
  0% { transform: scale(1); }
  50% { transform: scale(0.95); }
  100% { transform: scale(1); background: var(--em-fondo); border-color: var(--em-tono); box-shadow: 0 0 0 1px var(--em-tono); }
}
.em-fila-elegida::after {
  content: ''; position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%;
  background: color-mix(in srgb, ${colores.agua} 55%, transparent); opacity: 0; pointer-events: none;
}
.em-visible .em-fila-elegida::after { animation: em-toque 700ms ease-out calc(var(--em-t) - 120ms) both; }
.em-abierta { display: inline-flex; align-items: center; gap: 5px; font-family: ${fuentes.semi}; font-size: 11px; color: #1D6B3A; white-space: nowrap; }
.em-abierta::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: #1D6B3A; }
.em-quieto .em-fila-elegida { background: var(--em-fondo); border-color: var(--em-tono); box-shadow: 0 0 0 1px var(--em-tono); }
.em-quieto .em-pin-salta, .em-quieto .em-pin-onda, .em-quieto .em-yo::after, .em-quieto .em-fila-elegida,
.em-quieto .em-fila-elegida::after { animation: none !important; }
@media (prefers-reduced-motion: reduce) {
  .em-pin-salta, .em-pin-onda, .em-yo::after, .em-fila-elegida::after { animation: none !important; }
  .em-fila-elegida { animation: none !important; background: var(--em-fondo); border-color: var(--em-tono); box-shadow: 0 0 0 1px var(--em-tono); }
}
`;
