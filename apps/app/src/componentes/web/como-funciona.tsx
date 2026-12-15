import { CalendarCheck, type LucideIcon, Navigation, Search } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { colores, fuentes, lavados, tonoSombra } from '@/tema/tokens';

const pasos: { icono: LucideIcon; titulo: string; texto: string; lavado: number; Ilustracion: () => React.ReactElement }[] =
  [
    {
      icono: Search,
      titulo: 'Busca',
      texto: 'Por especialidad, por nombre o por ciudad, en la lista o en el mapa. Ves médicos, terapeutas y enfermeros, además de clínicas, farmacias, laboratorios y centros de rayos X.',
      lavado: 0,
      Ilustracion: IlustracionBusca,
    },
    {
      icono: CalendarCheck,
      titulo: 'Reserva',
      texto: 'Eliges la hora libre que te conviene y tu cita queda confirmada al momento. La cuenta se pide solo al reservar.',
      lavado: 1,
      Ilustracion: IlustracionReserva,
    },
    {
      icono: Navigation,
      titulo: 'Llega',
      texto: 'Recibes el aviso de confirmación y la ruta hasta el consultorio. Si la cita es a domicilio, el profesional va a tu casa.',
      lavado: 2,
      Ilustracion: IlustracionLlega,
    },
  ];

const INTERVALO_MS = 4200;

const movimientoReducido = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * «Cómo funciona» (solo web): tres pasos que entran uno a uno y se recorren solos, cada uno con su
 * ilustración animada. Al tocar un paso, el recorrido se detiene en él. Con «reducir movimiento», todo quieto.
 */
export function ComoFunciona({ estrecho }: { estrecho: boolean }) {
  const [reducido] = useState(movimientoReducido);
  const [activo, setActivo] = useState(0);
  const [automatico, setAutomatico] = useState(!reducido);
  const [visible, setVisible] = useState(reducido);
  const [aLaVista, setALaVista] = useState(false);
  const [enPausa, setEnPausa] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const corriendo = automatico && aLaVista && !enPausa;

  useEffect(() => {
    if (!caja.current || typeof IntersectionObserver === 'undefined') return;
    const observador = new IntersectionObserver(
      ([e]) => {
        setALaVista(e.isIntersecting);
        if (e.isIntersecting) setVisible(true);
      },
      { threshold: 0.3 },
    );
    observador.observe(caja.current);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!corriendo) return;
    const t = setTimeout(() => setActivo((a) => (a + 1) % pasos.length), INTERVALO_MS);
    return () => clearTimeout(t);
  }, [corriendo, activo, vuelta]);

  const pausar = (pausa: boolean) => {
    setEnPausa(pausa);
    if (!pausa) setVuelta((v) => v + 1);
  };
  const elegir = (i: number) => {
    setAutomatico(false);
    setActivo(i);
  };

  return (
    <div
      ref={caja}
      className={`cf${visible ? ' cf-visible' : ''}${reducido ? ' cf-quieto' : ''}`}
      onMouseEnter={() => pausar(true)}
      onMouseLeave={() => pausar(false)}
      onFocus={() => pausar(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) pausar(false);
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <style>{CSS_PASOS}</style>

      {/* Línea de progreso entre los pasos */}
      {!estrecho ? (
        <div aria-hidden style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', alignItems: 'center' }}>
          <div
            style={{
              position: 'absolute',
              left: 'calc(100% / 6)',
              right: 'calc(100% / 6)',
              top: '50%',
              height: 4,
              marginTop: -2,
              borderRadius: 2,
              background: colores.linea,
              overflow: 'hidden',
            }}>
            <div className="cf-relleno" style={{ transform: `scaleX(${activo / (pasos.length - 1)})` }} />
          </div>
          {pasos.map((p, i) => (
            <div key={p.titulo} style={{ display: 'flex', justifyContent: 'center', position: 'relative' }}>
              <span className={`cf-numero${i <= activo ? ' cf-numero-hecho' : ''}${i === activo ? ' cf-numero-activo' : ''}`}>
                {i + 1}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: estrecho ? '1fr' : 'repeat(3, 1fr)', gap: estrecho ? 14 : 20 }}>
        {pasos.map(({ icono: Icono, titulo, texto, lavado, Ilustracion }, i) => {
          const esActivo = i === activo;
          return (
            <button
              key={titulo}
              type="button"
              aria-pressed={esActivo}
              onClick={() => elegir(i)}
              className={`cf-tarjeta${esActivo ? ' cf-activa' : ''}`}
              style={{ animationDelay: `${i * 140}ms` }}>
              <div className="cf-escena" style={{ background: lavados[lavado] }}>
                <Ilustracion />
                {automatico && esActivo ? (
                  <span
                    key={`${activo}-${vuelta}`}
                    aria-hidden
                    className="cf-progreso"
                    style={{ animationPlayState: corriendo ? 'running' : 'paused' }}
                  />
                ) : null}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: estrecho ? '16px 18px 20px' : '20px 22px 24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    <span className="cf-icono">
                      <Icono size={19} color={esActivo ? colores.sobreTinta : colores.aguaTexto} strokeWidth={2} />
                    </span>
                    <span style={{ fontFamily: fuentes.negrita, fontSize: 22, color: colores.tinta }}>{titulo}</span>
                  </span>
                  <span style={{ fontFamily: fuentes.semi, fontSize: 13, color: colores.tenue }}>Paso {i + 1}</span>
                </div>
                <span style={{ fontFamily: fuentes.media, fontSize: 15.5, lineHeight: 1.55, color: colores.tinta2 }}>{texto}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Ilustraciones (decorativas, sin datos reales) ---------- */

function Chincheta({ x, y, color, clase, retraso }: { x: number; y: number; color: string; clase?: string; retraso?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={clase} style={retraso !== undefined ? { animationDelay: `${retraso}ms` } : undefined}>
        <path d="M0 0 C -3 -6, -10 -10, -10 -19 A 10 10 0 1 1 10 -19 C 10 -10, 3 -6, 0 0 Z" fill={color} />
        <circle cy={-19} r={4} fill={colores.superficie} />
      </g>
    </g>
  );
}

function Calles() {
  return (
    <g stroke={colores.superficie} strokeWidth={6} opacity={0.75}>
      <line x1={0} x2={280} y1={45} y2={45} />
      <line x1={0} x2={280} y1={100} y2={100} />
      <line x1={70} x2={70} y1={0} y2={140} />
      <line x1={160} x2={160} y1={0} y2={140} />
      <line x1={235} x2={235} y1={0} y2={140} />
    </g>
  );
}

/** Una lupa recorre el mapa y van apareciendo los lugares. */
function IlustracionBusca() {
  return (
    <svg aria-hidden viewBox="0 0 280 140" className="cf-svg">
      <Calles />
      <Chincheta x={48} y={92} color={colores.tinta} clase="cf-pin" retraso={300} />
      <Chincheta x={118} y={60} color={colores.aguaTexto} clase="cf-pin" retraso={900} />
      <Chincheta x={196} y={96} color={colores.tinta} clase="cf-pin" retraso={1500} />
      <Chincheta x={252} y={58} color={colores.aguaTexto} clase="cf-pin" retraso={2100} />
      <g className="cf-lupa">
        <circle r={17} fill={colores.superficie} fillOpacity={0.55} stroke={colores.tinta} strokeWidth={5} />
        <line x1={12} y1={12} x2={26} y2={26} stroke={colores.tinta} strokeWidth={6} strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Se elige un día del calendario y llega la confirmación. */
function IlustracionReserva() {
  const celdas: [number, number][] = [];
  for (let f = 0; f < 3; f++) for (let c = 0; c < 5; c++) celdas.push([86 + c * 22, 52 + f * 22]);
  return (
    <svg aria-hidden viewBox="0 0 280 140" className="cf-svg">
      <rect x={72} y={14} width={136} height={112} rx={14} fill={colores.superficie} />
      <path d="M72 28 A14 14 0 0 1 86 14 H194 A14 14 0 0 1 208 28 V38 H72 Z" fill={colores.tinta} />
      <circle cx={96} cy={10} r={4} fill={colores.tinta} />
      <circle cx={184} cy={10} r={4} fill={colores.tinta} />
      {celdas.map(([x, y], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={16}
          height={16}
          rx={5}
          fill={i === 7 ? undefined : colores.superficie2}
          className={i === 7 ? 'cf-dia' : undefined}
        />
      ))}
      <g className="cf-sello">
        <circle cx={214} cy={112} r={19} fill="#D4EEDB" stroke={colores.superficie} strokeWidth={4} />
        <path
          className="cf-check"
          d="M205 112 l6 6 l11 -12"
          pathLength={1}
          fill="none"
          stroke="#1D6B3A"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

const CAMINO = 'M28 108 C 80 108, 84 44, 140 44 S 200 100, 246 58';

/** La flecha de navegación sigue la ruta hasta el consultorio. */
function IlustracionLlega() {
  return (
    <svg aria-hidden viewBox="0 0 280 140" className="cf-svg">
      <Calles />
      <path d={CAMINO} fill="none" stroke={colores.lineaFuerte} strokeWidth={5} strokeDasharray="2 9" strokeLinecap="round" />
      <path
        className="cf-camino"
        d={CAMINO}
        pathLength={1}
        fill="none"
        stroke={colores.aguaTexto}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <circle cx={28} cy={108} r={8} fill={colores.superficie} />
      <circle cx={28} cy={108} r={5} fill={colores.aguaTexto} />
      <Chincheta x={246} y={52} color={colores.tinta} clase="cf-meta" />
      <g className="cf-flecha">
        <path d="M-9 -8 L11 0 L-9 8 L-4 0 Z" fill={colores.tinta} stroke={colores.superficie} strokeWidth={2} strokeLinejoin="round" />
      </g>
    </svg>
  );
}

const CSS_PASOS = `
.cf-tarjeta {
  display: flex; flex-direction: column; padding: 0; margin: 0; text-align: left; cursor: pointer; font: inherit;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 26px; overflow: hidden;
  box-shadow: 0 14px 34px -26px rgba(${tonoSombra}, 0.45);
  opacity: 0; transform: translateY(18px);
  transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 320ms ease, border-color 320ms ease;
}
.cf-visible .cf-tarjeta { animation: cf-entrar 640ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes cf-entrar { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
.cf-visible .cf-tarjeta.cf-activa, .cf-tarjeta.cf-activa {
  border-color: ${colores.aguaBorde};
  box-shadow: 0 28px 50px -28px rgba(${tonoSombra}, 0.55);
}
.cf-tarjeta:hover { border-color: ${colores.aguaBorde}; }
.cf-tarjeta:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 3px; }
.cf-escena { position: relative; height: 150px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.cf-svg { width: 100%; height: 100%; display: block; }
.cf-icono {
  width: 40px; height: 40px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center;
  background: ${colores.aguaSuave}; transition: background-color 260ms ease;
}
.cf-activa .cf-icono { background: ${colores.relleno}; }
.cf-progreso {
  position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: ${colores.aguaTexto};
  transform-origin: left center; animation: cf-progreso ${INTERVALO_MS}ms linear both;
}
@keyframes cf-progreso { from { transform: scaleX(0); } to { transform: scaleX(1); } }

.cf-relleno {
  position: absolute; inset: 0; background: ${colores.aguaTexto}; transform-origin: left center;
  transition: transform 600ms cubic-bezier(0.65, 0, 0.35, 1);
}
.cf-numero {
  width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: ${colores.superficie}; border: 2px solid ${colores.linea}; color: ${colores.tenue};
  font-family: ${fuentes.semi}; font-size: 16px;
  transition: background-color 300ms ease, border-color 300ms ease, color 300ms ease, transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.cf-numero-hecho { border-color: ${colores.aguaTexto}; color: ${colores.aguaTexto}; }
.cf-numero-activo { background: ${colores.relleno}; border-color: ${colores.relleno}; color: ${colores.sobreTinta}; transform: scale(1.12); }

/* Busca: la lupa barre y aparecen los lugares */
.cf-pin { transform-box: fill-box; transform-origin: 50% 100%; }
.cf-lupa { transform: translate(158px, 84px); }
.cf-activa .cf-lupa { animation: cf-lupa 2600ms ease-in-out infinite alternate; }
@keyframes cf-lupa {
  0% { transform: translate(34px, 74px); }
  35% { transform: translate(120px, 50px); }
  70% { transform: translate(196px, 82px); }
  100% { transform: translate(250px, 50px); }
}
.cf-activa .cf-pin { animation: cf-pin 2600ms cubic-bezier(0.34, 1.56, 0.64, 1) infinite; }
@keyframes cf-pin {
  0% { transform: translateY(-8px) scale(0.4); opacity: 0; }
  18%, 85% { transform: none; opacity: 1; }
  100% { transform: none; opacity: 1; }
}

/* Reserva: se marca el día y llega el visto */
.cf-dia { fill: ${colores.agua}; }
.cf-check { stroke-dasharray: 1 2; stroke-dashoffset: 0; }
.cf-sello { transform-box: fill-box; transform-origin: center; }
.cf-activa .cf-dia { animation: cf-dia 3000ms ease infinite; }
@keyframes cf-dia {
  0%, 12% { fill: ${colores.superficie2}; }
  22%, 100% { fill: ${colores.tinta}; }
}
.cf-activa .cf-sello { animation: cf-sello 3000ms cubic-bezier(0.34, 1.56, 0.64, 1) infinite; }
@keyframes cf-sello {
  0%, 30% { transform: scale(0); opacity: 0; }
  42%, 100% { transform: scale(1); opacity: 1; }
}
.cf-activa .cf-check { animation: cf-check 3000ms ease infinite; }
@keyframes cf-check {
  0%, 42% { stroke-dashoffset: 1; }
  58%, 100% { stroke-dashoffset: 0; }
}

/* Llega: la flecha sigue la ruta */
.cf-camino { stroke-dasharray: 1 2; stroke-dashoffset: 0; }
.cf-flecha { offset-path: path('${CAMINO}'); offset-rotate: auto; offset-distance: 100%; }
.cf-activa .cf-camino { animation: cf-camino 3200ms cubic-bezier(0.45, 0, 0.55, 1) infinite; }
.cf-activa .cf-flecha { animation: cf-flecha 3200ms cubic-bezier(0.45, 0, 0.55, 1) infinite; }
@keyframes cf-camino { 0% { stroke-dashoffset: 1; } 80%, 100% { stroke-dashoffset: 0; } }
@keyframes cf-flecha { 0% { offset-distance: 0%; } 80%, 100% { offset-distance: 100%; } }
.cf-meta { transform-box: fill-box; transform-origin: 50% 100%; }
.cf-activa .cf-meta { animation: cf-meta 3200ms cubic-bezier(0.34, 1.56, 0.64, 1) infinite; }
@keyframes cf-meta { 0%, 78% { transform: none; } 86% { transform: translateY(-6px) scale(1.15); } 94%, 100% { transform: none; } }

.cf-quieto .cf-tarjeta { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) {
  .cf-tarjeta, .cf-visible .cf-tarjeta { animation: none !important; opacity: 1; transform: none; transition: none; }
  .cf *, .cf-relleno, .cf-numero { animation: none !important; transition: none !important; }
  .cf-progreso { display: none; }
}
`;
