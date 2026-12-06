import { MessageCircle, Navigation, Phone, Pill } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { colores, fuentes } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import { CallesMapa, CSS_ESCENA, Pin, t, useVueltas } from './escena-base';

const ANCHO = 640;
const ALTO = 340;
const pct = (x: number, y: number) => ({ x: (x / ANCHO) * 100, y: (y / ALTO) * 100 });

/** Tu farmacia, en un cruce del plano. */
const FARMACIA = pct(400, 170);
/** Otras farmacias de la zona, más pequeñas y en gris. */
const OTRAS = [pct(190, 120), pct(470, 230), pct(580, 120), pct(60, 215)];
/** Recorridos por las calles desde donde está el paciente hasta tu puerta; uno por vuelta. */
const RUTAS = [
  { desde: pct(110, 270), d: 'M110 270 L110 170 L400 170' },
  { desde: pct(590, 270), d: 'M590 270 L530 270 L530 170 L400 170' },
  { desde: pct(180, 70), d: 'M180 70 L260 70 L260 170 L400 170' },
];
const APPS = ['Google Maps', 'Waze'];
const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
/** Horas abiertas de cada día, como alto relativo de la barra (24 h el sábado; turno corto el domingo). */
const HORARIO = [0.7, 0.7, 0.7, 0.7, 0.7, 1, 0.45];
const HOY = 2;

const VERDE = colorDe(1);
const T = { ventana: 150, pines: 600, telefono: 1000, horario: 1700, contacto: 2100 };
/** Momentos de cada vuelta: el paciente toca tu farmacia, se traza la ruta, el punto llega y suena el aviso. */
const PRIMERA = { yo: 2000, toque: 2500, ruta: 3100, llega: 4700 };
const SIGUIENTES = { yo: 200, toque: 600, ruta: 1200, llega: 2800 };
const RUTA_MS = 1600;
const VUELTA_MS = 5600;

/**
 * Portada de la página de farmacias (solo web): el plano de la zona con tu farmacia y las demás. En
 * bucle, un paciente (el punto azul, cada vez desde un sitio distinto) toca tu farmacia en el
 * teléfono, se dibuja la ruta por las calles y un punto la recorre hasta tu puerta. Alrededor, tu
 * horario de la semana con «Abierta ahora» y el contacto directo.
 */
export function EscenaFarmacia({ estrecho }: { estrecho: boolean }) {
  const { ref, reducido, visible } = useAlEntrar<HTMLDivElement>(0);
  const vuelta = useVueltas(visible, reducido, PRIMERA.llega + 3000, VUELTA_MS);
  const m = vuelta === 0 ? PRIMERA : SIGUIENTES;
  const ruta = RUTAS[vuelta % RUTAS.length];
  const app = APPS[vuelta % APPS.length];

  return (
    <div
      ref={ref}
      aria-hidden
      className={`em${visible ? ' em-visible' : ''}${reducido ? ' em-quieto' : ''}${estrecho ? ' em-estrecho' : ''}`}>
      <style>{CSS_ESCENA + CSS_FARMACIA}</style>
      <div className="em-fondo" />

      {/* Ventana: el plano de la zona */}
      <div className="em-ventana em-entra" style={t(T.ventana)}>
        <div className="em-barra">
          <span className="em-titulo">
            <span className="em-icono" style={{ background: VERDE.fondo }}>
              <Pill size={18} color={VERDE.tono} strokeWidth={2.2} />
            </span>
            Farmacias cerca
          </span>
          {!estrecho ? (
            <span className="em-segmento">
              <span className="em-segmento-activo">Mapa</span>
              <span>Lista</span>
            </span>
          ) : null}
        </div>

        <div className="em-mapa ef-mapa">
          <CallesMapa
            ancho={ANCHO}
            alto={ALTO}
            horizontales={[70, 170, 270]}
            verticales={[110, 260, 400, 530]}
            parque={{ x: 272, y: 184, w: 116, h: 74 }}
            rio="M430 -20 C 460 50, 560 40, 600 70 S 650 110, 660 120">
            {/* La ruta de esta vuelta: se traza por las calles y un punto la recorre. */}
            <g key={vuelta} style={{ ...t(m.ruta), '--ef-ms': `${RUTA_MS}ms` } as CSSProperties}>
              <path d={ruta.d} className="ef-ruta-borde" pathLength={1} />
              <path d={ruta.d} className="ef-ruta" pathLength={1} />
              <circle r={7} className="ef-viajero" style={{ offsetPath: `path('${ruta.d}')` }} />
            </g>
          </CallesMapa>

          {OTRAS.map((p, i) => (
            <Pin key={i} x={p.x} y={p.y} tono={colores.tenue} entra={T.pines + 200 + i * 120} chico>
              <Pill size={14} color={colores.sobreTinta} strokeWidth={2.4} />
            </Pin>
          ))}
          <span key={`yo-${vuelta}`} className="em-yo em-entra" style={{ ...t(m.yo), left: `${ruta.desde.x}%`, top: `${ruta.desde.y}%` }} />
          <Pin
            x={FARMACIA.x}
            y={FARMACIA.y}
            tono={VERDE.tono}
            entra={T.pines}
            salta={{ clave: vuelta, espera: m.llega }}>
            <Pill size={15} color={colores.sobreTinta} strokeWidth={2.4} />
          </Pin>
          <span className="ef-tu-farmacia em-entra" style={{ ...t(T.pines + 300), left: `${FARMACIA.x}%`, top: `${FARMACIA.y}%` }}>
            Tu farmacia
          </span>
        </div>
      </div>

      {/* Teléfono: el paciente ve las farmacias cercanas y toca la tuya */}
      {!estrecho ? (
        <div className="em-telefono em-entra em-flota" style={t(T.telefono)}>
          <div className="em-pantalla" key={vuelta}>
            <span className="em-tel-titulo">Cerca de ti</span>
            <span className="em-tel-lista">
              {[VERDE, colorDe(0), colorDe(3)].map((c, i) => (
                <span
                  key={i}
                  className={`em-fila${i === 0 ? ' em-fila-elegida' : ''}`}
                  style={{ ...t(m.toque), '--em-fondo': c.fondo, '--em-tono': c.tono } as CSSProperties}>
                  <span className="em-fila-icono" style={{ background: c.fondo }}>
                    <Pill size={16} color={c.tono} strokeWidth={2.3} />
                  </span>
                  <span className="em-fila-textos">
                    <span className="em-barrita" style={{ width: `${86 - i * 12}%`, background: colores.lineaFuerte }} />
                    {i < 2 ? <span className="em-abierta">Abierta</span> : <span className="em-barrita" style={{ width: '40%' }} />}
                  </span>
                </span>
              ))}
            </span>
            <span className="em-tel-boton ef-tel-boton" style={t(m.toque + 350)}>
              <Navigation size={15} color={colores.tinta} strokeWidth={2.4} />
              Cómo llegar
            </span>
          </div>
        </div>
      ) : null}

      {/* Aviso: la ruta llegó a tu puerta */}
      <div key={`aviso-${vuelta}`} className="em-tarjeta em-aviso em-entra" style={t(m.llega + 100)}>
        <span className="em-aviso-icono" style={{ background: VERDE.tono }}>
          <Navigation size={16} color={colores.sobreTinta} strokeWidth={2.2} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="em-fuerte">Ruta hasta tu farmacia</span>
          <span className="em-suave">Abierta en {app}</span>
        </span>
      </div>

      {/* Horario de la semana con «Abierta ahora» */}
      {!estrecho ? (
        <div className="em-tarjeta ef-horario em-entra em-flota" style={t(T.horario)}>
          <span className="em-publicado" style={{ marginLeft: 0, alignSelf: 'flex-start' }}>
            <span className="em-latido" />
            Abierta ahora
          </span>
          <span className="ef-semana">
            {DIAS.map((d, i) => (
              <span key={d} className={`ef-dia${i === HOY ? ' ef-hoy' : ''}`}>
                <span className="ef-barra-dia">
                  <span className="ef-relleno" style={{ ...t(T.horario + 300 + i * 70), height: `${HORARIO[i] * 100}%` }} />
                </span>
                {d}
              </span>
            ))}
          </span>
        </div>
      ) : null}

      {/* Contacto directo */}
      {!estrecho ? (
        <div className="em-tarjeta ef-contacto em-entra em-flota" style={t(T.contacto)}>
          <span className="em-fuerte">Contacto directo</span>
          <span style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <span className="em-mini">
              <Phone size={13} color={colores.tinta} strokeWidth={2.4} />
              Llamar
            </span>
            <span className="em-mini em-mini-oscuro">
              <MessageCircle size={13} color={colores.sobreTinta} strokeWidth={2.4} />
              WhatsApp
            </span>
          </span>
        </div>
      ) : null}
    </div>
  );
}

const CSS_FARMACIA = `
.ef-mapa { aspect-ratio: ${ANCHO} / ${ALTO}; }
.ef-ruta, .ef-ruta-borde { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 0; }
.ef-ruta-borde { stroke: #FFFFFF; stroke-width: 12; }
.ef-ruta { stroke: ${colorDe(0).tono}; stroke-width: 6; }
.em-visible .ef-ruta, .em-visible .ef-ruta-borde { animation: ef-trazo var(--ef-ms) ease-in-out var(--em-t) both; }
@keyframes ef-trazo { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.ef-viajero { fill: ${colorDe(0).tono}; stroke: #FFFFFF; stroke-width: 3; offset-rotate: 0deg; offset-distance: 100%; opacity: 0; }
.em-visible .ef-viajero { animation: ef-viaje var(--ef-ms) ease-in-out var(--em-t) both; }
@keyframes ef-viaje {
  0% { offset-distance: 0%; opacity: 0; }
  8% { opacity: 1; }
  92% { opacity: 1; }
  100% { offset-distance: 100%; opacity: 0; }
}
.ef-tu-farmacia {
  position: absolute; z-index: 2; margin: 8px 0 0 -40px; width: 80px; text-align: center;
  font-family: ${fuentes.semi}; font-size: 12px; color: ${colorDe(1).tono};
  text-shadow: 0 0 4px #FFFFFF, 0 0 4px #FFFFFF, 0 0 4px #FFFFFF;
}
.ef-tel-boton { gap: 7px; }
.ef-horario { left: 0; bottom: -18px; flex-direction: column; gap: 12px; }
.ef-semana { display: flex; gap: 8px; }
.ef-dia { display: flex; flex-direction: column; align-items: center; gap: 5px; font-family: ${fuentes.semi}; font-size: 11px; color: ${colores.tenue}; }
.ef-barra-dia { position: relative; width: 14px; height: 46px; border-radius: 7px; background: ${colores.superficie2}; overflow: hidden; }
.ef-relleno { position: absolute; left: 0; right: 0; bottom: 0; border-radius: 7px; background: ${colorDe(1).vivo}; transform-origin: bottom; }
.em-visible .ef-relleno { animation: ef-crece 700ms cubic-bezier(0.22, 1, 0.36, 1) var(--em-t) both; }
@keyframes ef-crece { from { transform: scaleY(0); } to { transform: none; } }
.ef-hoy { color: ${colorDe(1).tono}; }
.ef-hoy .ef-barra-dia { box-shadow: 0 0 0 2px ${colorDe(1).tono}; }
.ef-hoy .ef-relleno { background: ${colorDe(1).tono}; }
.ef-contacto { right: 22%; bottom: -14px; flex-direction: column; gap: 4px; }
.em-quieto .ef-ruta, .em-quieto .ef-ruta-borde, .em-quieto .ef-relleno { animation: none !important; }
.em-quieto .ef-viajero { animation: none !important; opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .ef-ruta, .ef-ruta-borde, .ef-relleno { animation: none !important; }
  .ef-viajero { animation: none !important; opacity: 0 !important; }
}
`;
