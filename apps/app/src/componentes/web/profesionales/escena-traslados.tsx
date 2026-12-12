import { Ambulance, Check, Home, Hospital, Send } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { colores, fuentes } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import { CallesMapa, CSS_ESCENA, Pin, t, useVueltas } from './escena-base';

const ANCHO = 640;
const ALTO = 340;
const pct = (x: number, y: number) => ({ x: (x / ANCHO) * 100, y: (y / ALTO) * 100 });

/** Cada vuelta, una solicitud: de la casa del paciente a una clínica, por las calles. */
const TRASLADOS = [
  { casa: pct(110, 270), clinica: pct(530, 70), d: 'M110 270 L110 170 L400 170 L400 70 L530 70' },
  { casa: pct(530, 270), clinica: pct(110, 70), d: 'M530 270 L530 170 L260 170 L260 70 L110 70' },
  { casa: pct(260, 270), clinica: pct(590, 170), d: 'M260 270 L400 270 L400 170 L590 170' },
];
/** Tu base: de aquí sales a recoger. */
const BASE = pct(260, 120);
const TIPOS = ['En camilla', 'En silla de ruedas', 'Sentado'];
const HORAS = ['Mañana · 9:00', 'Hoy · 15:30', 'Jueves · 7:00'];

const NARANJA = colorDe(4);
const T = { ventana: 150, pines: 600, telefono: 1000, unidades: 1700, tipo: 2100 };
/** Momentos de cada vuelta: llega la solicitud, envías tu presupuesto, lo aceptan y sales. */
const PRIMERA = { pide: 2000, envia: 2900, acepta: 3700, ruta: 4100 };
const SIGUIENTES = { pide: 200, envia: 1100, acepta: 1900, ruta: 2300 };
const RUTA_MS = 1800;
const VUELTA_MS = 6000;

/**
 * Portada de la página de Sanu Traslados (solo web): el plano de la zona con tu base. En bucle,
 * llega una solicitud de traslado (de una casa a una clínica, cada vez distinta), envías tu
 * presupuesto desde el teléfono, lo aceptan y la ruta se traza por las calles mientras la unidad la
 * recorre. Alrededor, tus unidades y el tipo de traslado. Ilustración: sin nombres ni datos reales.
 */
export function EscenaTraslados({ estrecho }: { estrecho: boolean }) {
  const { ref, reducido, visible } = useAlEntrar<HTMLDivElement>(0);
  const vuelta = useVueltas(visible, reducido, PRIMERA.ruta + RUTA_MS + 2200, VUELTA_MS);
  const m = vuelta === 0 ? PRIMERA : SIGUIENTES;
  const viaje = TRASLADOS[vuelta % TRASLADOS.length];
  const hora = HORAS[vuelta % HORAS.length];
  const tipo = TIPOS[vuelta % TIPOS.length];

  return (
    <div
      ref={ref}
      aria-hidden
      className={`em${visible ? ' em-visible' : ''}${reducido ? ' em-quieto' : ''}${estrecho ? ' em-estrecho' : ''}`}>
      <style>{CSS_ESCENA + CSS_TRASLADOS}</style>
      <div className="em-fondo" />

      {/* Ventana: el plano con la solicitud de esta vuelta */}
      <div className="em-ventana em-entra" style={t(T.ventana)}>
        <div className="em-barra">
          <span className="em-titulo">
            <span className="em-icono" style={{ background: NARANJA.fondo }}>
              <Ambulance size={18} color={NARANJA.tono} strokeWidth={2.2} />
            </span>
            Traslados en tu zona
          </span>
          {!estrecho ? (
            <span className="em-segmento">
              <span className="em-segmento-activo">Mapa</span>
              <span>Solicitudes</span>
            </span>
          ) : null}
        </div>

        <div className="em-mapa et-mapa">
          <CallesMapa
            ancho={ANCHO}
            alto={ALTO}
            horizontales={[70, 170, 270]}
            verticales={[110, 260, 400, 530]}
            parque={{ x: 412, y: 184, w: 106, h: 74 }}
            rio="M-20 120 C 40 110, 80 140, 150 128 S 230 100, 250 96">
            {/* La ruta del traslado: se traza cuando aceptan y la unidad la recorre. */}
            <g key={vuelta} style={{ ...t(m.ruta), '--et-ms': `${RUTA_MS}ms` } as CSSProperties}>
              <path d={viaje.d} className="et-ruta-borde" pathLength={1} />
              <path d={viaje.d} className="et-ruta" pathLength={1} />
              <circle r={8} className="et-unidad" style={{ offsetPath: `path('${viaje.d}')` }} />
            </g>
          </CallesMapa>

          <Pin x={BASE.x} y={BASE.y} tono={colores.tinta} entra={T.pines} chico>
            <Ambulance size={14} color={colores.sobreTinta} strokeWidth={2.4} />
          </Pin>
          <span className="et-etiqueta et-etiqueta-base em-entra" style={{ ...t(T.pines + 300), left: `${BASE.x}%`, top: `${BASE.y}%` }}>
            Tu base
          </span>

          <span key={`c-${vuelta}`}>
            <Pin x={viaje.casa.x} y={viaje.casa.y} tono={colorDe(0).tono} entra={m.pide}>
              <Home size={15} color={colores.sobreTinta} strokeWidth={2.4} />
            </Pin>
            <Pin
              x={viaje.clinica.x}
              y={viaje.clinica.y}
              tono={NARANJA.tono}
              entra={m.pide + 200}
              salta={{ clave: vuelta, espera: m.ruta + RUTA_MS }}>
              <Hospital size={15} color={colores.sobreTinta} strokeWidth={2.4} />
            </Pin>
            <span className="et-etiqueta em-entra" style={{ ...t(m.pide + 300), left: `${viaje.casa.x}%`, top: `${viaje.casa.y}%` }}>
              Recogida
            </span>
          </span>
        </div>
      </div>

      {/* Teléfono: la solicitud y tu presupuesto */}
      {!estrecho ? (
        <div className="em-telefono em-entra em-flota" style={t(T.telefono)}>
          <div className="em-pantalla" key={vuelta}>
            <span className="em-tel-titulo">Nueva solicitud</span>
            <span className="et-solicitud em-entra" style={t(m.pide)}>
              <span className="et-tramo">
                <span className="et-punto" style={{ background: colorDe(0).tono }} />
                <span className="em-barrita" style={{ width: '78%', background: colores.lineaFuerte }} />
              </span>
              <span className="et-tramo">
                <span className="et-punto" style={{ background: NARANJA.tono }} />
                <span className="em-barrita" style={{ width: '62%', background: colores.lineaFuerte }} />
              </span>
              <span className="et-chips">
                <span className="et-chip">{hora}</span>
                <span className="et-chip">{tipo}</span>
              </span>
            </span>
            <span className="et-precio em-entra" style={t(m.envia - 300)}>
              <span className="em-suave">Tu presupuesto</span>
              <span className="et-cifra">
                <span className="em-barrita" style={{ width: 54, height: 12, background: colorDe(1).vivo }} />
                USD
              </span>
            </span>
            <span className="em-tel-boton et-tel-boton" style={t(m.envia)}>
              <Send size={15} color={colores.tinta} strokeWidth={2.4} />
              Enviar presupuesto
            </span>
          </div>
        </div>
      ) : null}

      {/* Aviso: aceptaron tu presupuesto */}
      <div key={`aviso-${vuelta}`} className="em-tarjeta em-aviso em-entra" style={t(m.acepta)}>
        <span className="em-aviso-icono" style={{ background: NARANJA.tono }}>
          <Check size={16} color={colores.sobreTinta} strokeWidth={2.6} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="em-fuerte">Presupuesto aceptado</span>
          <span className="em-suave">Traslado confirmado · {hora}</span>
        </span>
      </div>

      {/* Tus unidades */}
      {!estrecho ? (
        <div className="em-tarjeta et-unidades em-entra em-flota" style={t(T.unidades)}>
          <span className="em-fuerte">Tus unidades</span>
          {[
            { estado: 'Disponible', color: '#1D6B3A' },
            { estado: 'En ruta', color: NARANJA.tono },
          ].map((u, i) => (
            <span key={u.estado} className="et-fila-unidad">
              <span className="et-icono-unidad">
                <Ambulance size={15} color={colores.tinta} strokeWidth={2.2} />
              </span>
              Unidad {i + 1}
              <span className="et-estado" style={{ color: u.color }}>
                <span className="et-punto" style={{ background: u.color }} />
                {u.estado}
              </span>
            </span>
          ))}
        </div>
      ) : null}

      {/* Traslados programados, no emergencias */}
      {!estrecho ? (
        <div className="em-tarjeta et-tipo em-entra em-flota" style={t(T.tipo)}>
          <span className="em-fuerte">Programados</span>
          <span className="em-suave">Altas, consultas, diálisis y estudios</span>
        </div>
      ) : null}
    </div>
  );
}

const CSS_TRASLADOS = `
.et-mapa { aspect-ratio: ${ANCHO} / ${ALTO}; }
.et-ruta, .et-ruta-borde { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 0; }
.et-ruta-borde { stroke: #FFFFFF; stroke-width: 12; }
.et-ruta { stroke: ${colorDe(4).tono}; stroke-width: 6; }
.em-visible .et-ruta, .em-visible .et-ruta-borde { animation: et-trazo var(--et-ms) ease-in-out var(--em-t) both; }
@keyframes et-trazo { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.et-unidad { fill: ${colorDe(4).tono}; stroke: #FFFFFF; stroke-width: 3; offset-rotate: 0deg; offset-distance: 100%; opacity: 0; }
.em-visible .et-unidad { animation: et-viaje var(--et-ms) ease-in-out var(--em-t) both; }
@keyframes et-viaje {
  0% { offset-distance: 0%; opacity: 0; }
  8% { opacity: 1; }
  92% { opacity: 1; }
  100% { offset-distance: 100%; opacity: 0; }
}
.et-etiqueta {
  position: absolute; z-index: 2; margin: 8px 0 0 -40px; width: 80px; text-align: center;
  font-family: ${fuentes.semi}; font-size: 12px; color: ${colorDe(0).tono};
  text-shadow: 0 0 4px #FFFFFF, 0 0 4px #FFFFFF, 0 0 4px #FFFFFF;
}
.et-etiqueta-base { color: ${colores.tinta}; }
.et-solicitud { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 16px; border: 1px solid ${colores.linea}; }
.et-tramo { display: flex; align-items: center; gap: 8px; }
.et-punto { width: 9px; height: 9px; flex-shrink: 0; border-radius: 50%; }
.et-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.et-chip {
  padding: 4px 9px; border-radius: 999px; background: ${colores.superficie2};
  font-family: ${fuentes.semi}; font-size: 11.5px; color: ${colores.tinta2}; white-space: nowrap;
}
.et-precio { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.et-cifra { display: inline-flex; align-items: center; gap: 6px; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta}; }
.et-tel-boton { gap: 7px; }
.et-unidades { left: 0; bottom: -22px; flex-direction: column; gap: 8px; min-width: 230px; }
.et-fila-unidad { display: flex; align-items: center; gap: 8px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta}; }
.et-icono-unidad {
  width: 28px; height: 28px; border-radius: 9px; background: ${colorDe(4).fondo};
  display: inline-flex; align-items: center; justify-content: center;
}
.et-estado { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; font-size: 12px; }
.et-tipo { right: 22%; bottom: -14px; flex-direction: column; gap: 2px; }
.em-quieto .et-ruta, .em-quieto .et-ruta-borde { animation: none !important; }
.em-quieto .et-unidad { animation: none !important; opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .et-ruta, .et-ruta-borde { animation: none !important; }
  .et-unidad { animation: none !important; opacity: 0 !important; }
}
`;
