import { Check, ClipboardList, FlaskConical, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { colores, fuentes } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import { CSS_ESCENA, t, useVueltas } from './escena-base';

const VIOLETA = colorDe(3);
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const HORAS = ['6:00', '8:00', '10:00', '12:00'];
/** Franja de toma de muestras de cada día, como fracción de la mañana de 6:00 a 12:00. Ilustración. */
const FRANJAS = [
  [0.08, 0.67],
  [0.08, 0.67],
  [0.08, 0.67],
  [0.08, 0.67],
  [0.08, 0.67],
  [0.17, 0.5],
];
const HOY = 3;
/** Tipos de análisis genéricos; los tres primeros forman la orden del médico. */
const ANALISIS = ['Hematología', 'Química sanguínea', 'Uroanálisis', 'Coproanálisis', 'Hormonas', 'Serología'];
const ORDEN = 3;
const APPS = ['Google Maps', 'Waze'];

const T = { ventana: 150, filas: 650, chips: 900, contacto: 1200, telefono: 1000, orden: 1600 };
/** Momentos de cada vuelta: la orden se marca análisis a análisis, el paciente elige el laboratorio y abre la ruta. */
const PRIMERA = { marca: 2400, toque: 3900, aviso: 4500 };
const SIGUIENTES = { marca: 300, toque: 1800, aviso: 2400 };
const MARCA_MS = 380;
const VUELTA_MS = 5200;

/**
 * Portada de la página de laboratorios (solo web): la ficha del laboratorio con su horario de toma de
 * muestras (una marca de «Ahora» recorre la mañana de hoy), sus análisis y su contacto. En bucle, una
 * orden del médico se marca análisis a análisis (y cada uno se enciende en la ficha), el paciente
 * elige el laboratorio en el teléfono y abre la ruta.
 */
export function EscenaLaboratorio({ estrecho }: { estrecho: boolean }) {
  const { ref, reducido, visible } = useAlEntrar<HTMLDivElement>(0);
  const vuelta = useVueltas(visible, reducido, PRIMERA.aviso + 3000, VUELTA_MS);
  const m = vuelta === 0 ? PRIMERA : SIGUIENTES;
  const app = APPS[vuelta % APPS.length];
  const dias = estrecho ? 4 : DIAS.length;

  return (
    <div
      ref={ref}
      aria-hidden
      className={`em${visible ? ' em-visible' : ''}${reducido ? ' em-quieto' : ''}${estrecho ? ' em-estrecho' : ''}`}>
      <style>{CSS_ESCENA + CSS_LABORATORIO}</style>
      <div className="em-fondo" />

      {/* Ventana: la ficha del laboratorio */}
      <div className="em-ventana em-entra" style={t(T.ventana)}>
        <div className="em-barra">
          <span className="em-titulo">
            <span className="em-icono" style={{ background: VIOLETA.fondo }}>
              <FlaskConical size={18} color={VIOLETA.tono} strokeWidth={2.2} />
            </span>
            Ficha del laboratorio
          </span>
          <span className="em-publicado">
            <span className="em-latido" />
            Publicado
          </span>
        </div>

        <div className="el-cuerpo">
          {/* Horario de toma de muestras */}
          <div className="el-bloque">
            <span className="el-subtitulo">Toma de muestras</span>
            <div className="el-horario">
              <span />
              <span className="el-horas">
                {HORAS.map((h) => (
                  <span key={h}>{h}</span>
                ))}
              </span>
              {DIAS.slice(0, dias).map((d, i) => (
                <span key={d} className={`el-fila${i === HOY ? ' el-hoy' : ''}`}>
                  <span className="el-dia em-entra" style={t(T.filas + i * 90)}>
                    {d}
                  </span>
                  <span className="el-pista em-entra" style={t(T.filas + i * 90)}>
                    <span
                      className="el-franja"
                      style={{ ...t(T.filas + 200 + i * 90), left: `${FRANJAS[i][0] * 100}%`, width: `${(FRANJAS[i][1] - FRANJAS[i][0]) * 100}%` }}
                    />
                    {i === HOY ? <span className="el-ahora" /> : null}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Análisis y contacto */}
          <div className="el-bloque">
            <span className="el-subtitulo">Análisis</span>
            <span className="el-chips">
              {ANALISIS.map((a, i) => (
                <span key={a} className="el-chip em-entra" style={t(T.chips + i * 70)}>
                  {i < ORDEN ? <span key={`e${vuelta}`} className="el-chip-luz" style={t(m.marca + i * MARCA_MS)} /> : null}
                  <span style={{ position: 'relative' }}>{a}</span>
                </span>
              ))}
            </span>
            <span className="el-subtitulo" style={{ marginTop: 14 }}>
              Contacto
            </span>
            <span className="el-contacto">
              {[Phone, MessageCircle, MapPin].map((Icono, i) => (
                <span key={i} className="el-contacto-fila em-entra" style={t(T.contacto + i * 110)}>
                  <span className="el-contacto-icono">
                    <Icono size={14} color={VIOLETA.tono} strokeWidth={2.4} />
                  </span>
                  <span className="em-barrita" style={{ width: `${72 - i * 14}%` }} />
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>

      {/* Teléfono: el paciente elige el laboratorio y abre la ruta */}
      {!estrecho ? (
        <div className="em-telefono em-entra em-flota" style={t(T.telefono)}>
          <div className="em-pantalla" key={vuelta}>
            <span className="em-tel-titulo">Laboratorios cerca</span>
            <span className="em-tel-lista">
              {[VIOLETA, colorDe(0), colorDe(1)].map((c, i) => (
                <span
                  key={i}
                  className={`em-fila${i === 0 ? ' em-fila-elegida' : ''}`}
                  style={{ ...t(m.toque), '--em-fondo': c.fondo, '--em-tono': c.tono } as CSSProperties}>
                  <span className="em-fila-icono" style={{ background: c.fondo }}>
                    <FlaskConical size={16} color={c.tono} strokeWidth={2.3} />
                  </span>
                  <span className="em-fila-textos">
                    <span className="em-barrita" style={{ width: `${84 - i * 12}%`, background: colores.lineaFuerte }} />
                    <span className="em-barrita" style={{ width: '46%' }} />
                  </span>
                </span>
              ))}
            </span>
            <span className="em-tel-boton el-tel-boton" style={t(m.toque + 350)}>
              <Navigation size={15} color={colores.tinta} strokeWidth={2.4} />
              Cómo llegar
            </span>
          </div>
        </div>
      ) : null}

      {/* Aviso: ruta abierta */}
      <div key={`aviso-${vuelta}`} className="em-tarjeta em-aviso em-entra" style={t(m.aviso)}>
        <span className="em-aviso-icono" style={{ background: VIOLETA.tono }}>
          <Navigation size={16} color={colores.sobreTinta} strokeWidth={2.2} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="em-fuerte">Ruta hasta tu laboratorio</span>
          <span className="em-suave">Abierta en {app}</span>
        </span>
      </div>

      {/* Orden de análisis del médico: se marca en cada vuelta */}
      {!estrecho ? (
        <div className="em-tarjeta el-orden em-entra em-flota" style={t(T.orden)}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardList size={16} color={VIOLETA.tono} strokeWidth={2.3} />
            <span className="em-fuerte">Orden de análisis</span>
          </span>
          <span key={vuelta} className="el-items">
            {ANALISIS.slice(0, ORDEN).map((a, i) => (
              <span key={a} className="el-item">
                <span className="el-caja" style={t(m.marca + i * MARCA_MS)}>
                  <Check size={12} color={colores.sobreTinta} strokeWidth={3} />
                </span>
                {a}
              </span>
            ))}
          </span>
        </div>
      ) : null}
    </div>
  );
}

const CSS_LABORATORIO = `
.el-cuerpo { display: grid; grid-template-columns: 1.15fr 1fr; gap: 18px; }
.em-estrecho .el-cuerpo { grid-template-columns: 1fr; }
.el-bloque { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 18px; background: ${colores.superficie2}; }
.el-subtitulo { font-family: ${fuentes.semi}; font-size: 13px; letter-spacing: 0.3px; text-transform: uppercase; color: ${colores.tenue}; }

.el-horario { display: grid; grid-template-columns: 34px 1fr; row-gap: 10px; column-gap: 8px; }
.el-horas { display: flex; justify-content: space-between; font-size: 11px; color: ${colores.tenue}; }
.el-horas > span { width: 0; display: flex; justify-content: center; white-space: nowrap; }
.el-horas > span:first-child { justify-content: flex-start; }
.el-horas > span:last-child { justify-content: flex-end; }
.el-fila { display: contents; }
.el-dia { font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tenue}; align-self: center; }
.el-pista {
  position: relative; height: 32px; border-radius: 9px; background: ${colores.superficie};
  background-image: repeating-linear-gradient(to right, ${colores.linea} 0 1px, transparent 1px calc(100% / 6));
}
.el-franja { position: absolute; top: 4px; bottom: 4px; border-radius: 6px; background: ${VIOLETA.fondo}; box-shadow: inset 0 0 0 1px color-mix(in srgb, ${VIOLETA.tono} 30%, transparent); transform-origin: left center; }
.em-visible .el-franja { animation: el-franja 700ms cubic-bezier(0.22, 1, 0.36, 1) var(--em-t) both; }
@keyframes el-franja { from { transform: scaleX(0); } to { transform: none; } }
.el-hoy .el-dia { color: ${VIOLETA.tono}; }
.el-hoy .el-pista { box-shadow: 0 0 0 2px ${VIOLETA.tono}; }
.el-hoy .el-franja { background: ${VIOLETA.vivo}; }
/* Marca de «Ahora» que recorre la mañana de hoy. */
.el-ahora {
  position: absolute; top: -4px; bottom: -4px; left: 20%; width: 2px; border-radius: 2px; background: ${colorDe(4).tono};
}
.el-ahora::before {
  content: ''; position: absolute; left: -4px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: ${colorDe(4).tono};
  box-shadow: 0 0 0 3px color-mix(in srgb, ${colorDe(4).tono} 22%, transparent);
}
.em-visible .el-ahora { animation: el-ahora 18s ease-in-out 1400ms infinite alternate; }
@keyframes el-ahora { from { left: 12%; } to { left: 88%; } }

.el-chips { display: flex; flex-wrap: wrap; gap: 7px; }
.el-chip {
  position: relative; overflow: hidden; display: inline-flex; align-items: center; height: 30px; padding: 0 11px; border-radius: 999px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta};
}
.el-chip-luz { position: absolute; inset: 0; border-radius: 999px; background: ${VIOLETA.fondo}; box-shadow: inset 0 0 0 1.5px ${VIOLETA.tono}; opacity: 0; }
.em-visible .el-chip-luz { animation: el-luz 1400ms ease var(--em-t) both; }
@keyframes el-luz { 0% { opacity: 0; transform: scale(0.6); } 25% { opacity: 1; transform: none; } 75% { opacity: 1; } 100% { opacity: 0.45; } }
.el-contacto { display: flex; flex-direction: column; gap: 8px; }
.el-contacto-fila { display: flex; align-items: center; gap: 10px; }
.el-contacto-icono { width: 28px; height: 28px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; background: ${VIOLETA.fondo}; flex-shrink: 0; }

.el-tel-boton { gap: 7px; }
.el-orden { left: 0; bottom: -20px; flex-direction: column; gap: 10px; }
.el-items { display: flex; flex-direction: column; gap: 8px; }
.el-item { display: flex; align-items: center; gap: 9px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; }
.el-caja {
  width: 20px; height: 20px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center;
  border: 1.5px solid ${colores.lineaFuerte}; background: ${colores.superficie};
}
.el-caja > * { opacity: 0; }
.em-visible .el-caja { animation: el-marca 420ms cubic-bezier(0.34, 1.56, 0.64, 1) var(--em-t) both; }
.em-visible .el-caja > * { animation: el-palomita 300ms ease calc(var(--em-t) + 120ms) both; }
@keyframes el-marca { 0% { transform: scale(1); } 50% { transform: scale(0.8); } 100% { transform: none; background: ${VIOLETA.tono}; border-color: ${VIOLETA.tono}; } }
@keyframes el-palomita { to { opacity: 1; } }

.em-quieto .el-franja, .em-quieto .el-ahora, .em-quieto .el-chip-luz, .em-quieto .el-caja, .em-quieto .el-caja > * { animation: none !important; }
.em-quieto .el-chip-luz { opacity: 0.45; }
.em-quieto .el-caja { background: ${VIOLETA.tono}; border-color: ${VIOLETA.tono}; }
.em-quieto .el-caja > * { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .el-franja, .el-ahora, .el-chip-luz, .el-caja, .el-caja > * { animation: none !important; }
  .el-chip-luz { opacity: 0.45; }
  .el-caja { background: ${VIOLETA.tono}; border-color: ${VIOLETA.tono}; }
  .el-caja > * { opacity: 1; }
}
`;
