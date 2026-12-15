import { CalendarClock, type LucideIcon, Navigation, Stethoscope } from 'lucide-react-native';
import { colores, fuentes } from '@/tema/tokens';

/**
 * Ilustración del panel de acceso (solo web): un plano de calles con la ruta desde tu casa hasta el
 * consultorio, los tres pasos de Sanu y un pulso cardiaco. Todo dibujado, sin fotos de archivo.
 * Es decorativa: los lectores de pantalla la saltan.
 */

const PASOS: { icono: LucideIcon; texto: string; clase: string }[] = [
  { icono: Stethoscope, texto: 'Elige tu médico', clase: 'ia-paso-1' },
  { icono: CalendarClock, texto: 'Reserva la hora', clase: 'ia-paso-2' },
  { icono: Navigation, texto: 'Llega sin perderte', clase: 'ia-paso-3' },
];

/** Calles: rejilla de 400 × 340, con avenidas más anchas en 170 y 230. */
const CALLES_H = [40, 110, 170, 250, 310];
const CALLES_V = [30, 110, 230, 310, 380];
const MANZANAS: [number, number, number, number][] = [
  [42, 52, 56, 46],
  [122, 52, 96, 46],
  [242, 122, 56, 36],
  [322, 122, 46, 36],
  [42, 182, 56, 56],
  [122, 262, 96, 36],
  [322, 182, 46, 56],
  [242, 262, 56, 36],
];
const RUTA = 'M70 310 H102 Q110 310 110 302 V178 Q110 170 118 170 H222 Q230 170 230 162 V48 Q230 40 238 40 H310';
const PULSO = 'M0 30 H120 L134 30 L142 12 L152 50 L162 4 L172 42 L180 30 H260 L270 22 L280 30 H400';

export function IlustracionAcceso() {
  return (
    <div className="ia" aria-hidden="true">
      <style>{CSS}</style>
      <div className="ia-plano">
        <svg viewBox="0 0 400 340" className="ia-svg">
          <defs>
            <mask id="ia-mascara-ruta">
              <path d={RUTA} pathLength={1} className="ia-trazo" fill="none" stroke="#fff" strokeWidth={10} />
            </mask>
            <radialGradient id="ia-brillo" cx="0.7" cy="0.25" r="0.7">
              <stop offset="0" stopColor={colores.agua} stopOpacity={0.22} />
              <stop offset="1" stopColor={colores.agua} stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect width="400" height="340" fill="url(#ia-brillo)" />
          {MANZANAS.map(([x, y, w, h]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={8} className="ia-manzana" />
          ))}
          <circle cx={170} cy={210} r={26} className="ia-parque" />
          {CALLES_H.map((y) => (
            <line key={`h${y}`} x1={0} x2={400} y1={y} y2={y} className={y === 170 ? 'ia-avenida' : 'ia-calle'} />
          ))}
          {CALLES_V.map((x) => (
            <line key={`v${x}`} y1={0} y2={340} x1={x} x2={x} className={x === 230 ? 'ia-avenida' : 'ia-calle'} />
          ))}

          <path d={RUTA} className="ia-ruta-fondo" fill="none" />
          <path d={RUTA} className="ia-ruta" fill="none" mask="url(#ia-mascara-ruta)" />

          {/* Tu casa: el punto de partida. */}
          <g transform="translate(70 310)">
            <circle r={13} className="ia-casa-halo" />
            <circle r={6.5} className="ia-casa" />
          </g>

          {/* El consultorio: el alfiler con la cruz. */}
          <g transform="translate(310 40)">
            <circle r={10} className="ia-onda" />
            <g className="ia-alfiler">
              <path d="M0 0 C-5 -9 -17 -17 -17 -31 A17 17 0 1 1 17 -31 C17 -17 5 -9 0 0Z" className="ia-alfiler-cuerpo" />
              <rect x={-2.6} y={-39} width={5.2} height={16} rx={1.6} className="ia-cruz" />
              <rect x={-8} y={-33.6} width={16} height={5.2} rx={1.6} className="ia-cruz" />
            </g>
          </g>
        </svg>

        {PASOS.map(({ icono: Icono, texto, clase }, i) => (
          <div key={texto} className={`ia-paso ${clase}`}>
            <span className="ia-paso-icono">
              <Icono size={15} color={colores.sobreAgua} strokeWidth={2.2} />
            </span>
            <span className="ia-paso-numero">{i + 1}</span>
            {texto}
          </div>
        ))}
      </div>

      <svg viewBox="0 0 400 54" className="ia-pulso" preserveAspectRatio="none">
        <path d={PULSO} className="ia-pulso-base" fill="none" vectorEffect="non-scaling-stroke" />
        <path d={PULSO} pathLength={1} className="ia-pulso-luz" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';
const CRUCES = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34'%3E%3Cpath d='M15 11h4v4h4v4h-4v4h-4v-4h-4v-4h4z' fill='%23ffffff' fill-opacity='0.05'/%3E%3C/svg%3E")`;

const CSS = `
.ia { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 28px; padding: 24px 0 52px; position: relative; }
.ia::before {
  content: ''; position: absolute; inset: -48px -40px; pointer-events: none; z-index: -1;
  background-image: ${CRUCES};
  -webkit-mask-image: radial-gradient(ellipse 70% 60% at 60% 40%, #000 20%, transparent 75%);
  mask-image: radial-gradient(ellipse 70% 60% at 60% 40%, #000 20%, transparent 75%);
}
/* El plano encoge con el alto de la ventana para no tapar el titular. */
.ia-plano { position: relative; width: min(100%, 440px, calc((100vh - 520px) * 400 / 340)); aspect-ratio: 400 / 340; container-type: inline-size; }
.ia-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible;
  -webkit-mask-image: radial-gradient(ellipse 75% 75% at 50% 50%, #000 55%, transparent 100%);
  mask-image: radial-gradient(ellipse 75% 75% at 50% 50%, #000 55%, transparent 100%); }
.ia-calle { stroke: rgba(255,255,255,0.055); stroke-width: 7; stroke-linecap: round; }
.ia-avenida { stroke: rgba(255,255,255,0.1); stroke-width: 12; stroke-linecap: round; }
.ia-manzana { fill: rgba(255,255,255,0.025); }
.ia-parque { fill: rgba(255,255,255,0.05); }
.ia-ruta-fondo { stroke: rgba(255,255,255,0.12); stroke-width: 4; stroke-dasharray: 2 8; stroke-linecap: round; }
.ia-ruta { stroke: ${colores.agua}; stroke-width: 4; stroke-dasharray: 2 8; stroke-linecap: round; }
.ia-trazo { stroke-dasharray: 1; stroke-dashoffset: 1; animation: ia-dibujar 1.7s ${CURVA} 0.35s forwards; }
.ia-casa { fill: ${colores.agua}; stroke: ${colores.tinta}; stroke-width: 3; }
.ia-casa-halo { fill: ${colores.agua}; opacity: 0.22; }
.ia-alfiler { transform-box: fill-box; transform-origin: 50% 100%; opacity: 0; animation: ia-caer 0.75s cubic-bezier(0.34, 1.56, 0.64, 1) 1.75s forwards; }
.ia-alfiler-cuerpo { fill: ${colores.agua}; stroke: ${colores.tinta}; stroke-width: 3; }
.ia-cruz { fill: ${colores.tinta}; }
.ia-onda { fill: none; stroke: ${colores.agua}; stroke-width: 2; transform-box: fill-box; transform-origin: center; opacity: 0; animation: ia-onda 2.6s ease-out 2.4s infinite; }

.ia-paso {
  position: absolute; display: flex; align-items: center; gap: 8px; white-space: nowrap;
  padding: 6px 12px 6px 6px; border-radius: 999px;
  background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.14);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  box-shadow: 0 10px 28px rgba(0,0,0,0.22);
  color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 13px; line-height: 17px;
  opacity: 0; animation: ia-aparecer 0.6s ${CURVA} forwards;
}
.ia-paso-icono { width: 28px; height: 28px; border-radius: 14px; background: ${colores.agua}; display: flex; align-items: center; justify-content: center; }
.ia-paso-numero { font-size: 11px; color: ${colores.sobreTintaTenue}; margin-right: -2px; }
.ia-paso-1 { left: 17.5%; top: 91.2%; translate: -24px 18px; animation-delay: 0.45s; }
.ia-paso-2 { left: 27.5%; top: 50%; translate: 14px -50%; animation-delay: 1s; }
.ia-paso-3 { left: 57.5%; top: 11.8%; translate: 16px 22px; animation-delay: 2.05s; }

.ia-pulso { width: 100%; max-width: 440px; height: 54px; overflow: visible; }
.ia-pulso-base { stroke: rgba(255,255,255,0.14); stroke-width: 2; stroke-linejoin: round; }
.ia-pulso-luz { stroke: ${colores.agua}; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; stroke-dasharray: 0.16 1; stroke-dashoffset: 0.16; animation: ia-latido 3.2s linear 2.2s infinite; filter: drop-shadow(0 0 6px ${colores.agua}); opacity: 0; }

@keyframes ia-dibujar { to { stroke-dashoffset: 0; } }
@keyframes ia-caer { from { opacity: 0; transform: translateY(-26px) scale(0.6); } 35% { opacity: 1; } to { opacity: 1; transform: none; } }
@keyframes ia-onda { 0% { opacity: 0.7; transform: scale(0.6); } 100% { opacity: 0; transform: scale(3.2); } }
@keyframes ia-aparecer { from { opacity: 0; transform: translateY(8px) scale(0.96); } to { opacity: 1; transform: none; } }
@keyframes ia-latido { 0% { stroke-dashoffset: 0.16; opacity: 1; } 90% { opacity: 1; } 100% { stroke-dashoffset: -1; opacity: 0; } }

/* Plano pequeño: pasos más compactos para que no se monten. */
@container (max-width: 330px) {
  .ia-paso { font-size: 11px; line-height: 14px; gap: 6px; padding: 4px 9px 4px 4px; }
  .ia-paso-icono { width: 22px; height: 22px; }
  .ia-paso-numero { display: none; }
}
@media (max-height: 820px) { .ia-pulso { display: none; } }
@media (max-height: 680px) { .ia { display: none; } }
@media (prefers-reduced-motion: reduce) {
  .ia *, .ia *::before { animation: none !important; }
  .ia-trazo { stroke-dashoffset: 0; }
  .ia-alfiler, .ia-paso { opacity: 1; }
  .ia-pulso-luz, .ia-onda { display: none; }
}
`;
