import { Banknote, Bell, Building2, MapPin, Navigation, UserRound } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { useTextoPrecios } from '@/datos/tasa';
import { colores, fuentes } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import { CallesMapa, CSS_ESCENA, Pin, t, useVueltas } from './escena-base';

/** Sedes de muestra: posición en el plano (%), color y cuántos médicos atienden. Ilustración, sin nombres. */
const SEDES = [
  { x: 33.75, y: 32.5, color: colorDe(0), medicos: 3 },
  { x: 75, y: 28.75, color: colorDe(3), medicos: 2 },
  { x: 50, y: 70, color: colorDe(1), medicos: 4 },
];
const MEDICOS = [colorDe(0), colorDe(4), colorDe(2)];

const T = { ventana: 150, pines: 600, filas: 900, telefono: 1000, llegar: 1700, precio: 2100 };
/** Momentos de cada vuelta: la sede se enciende, el paciente elige médico, reserva y llega el aviso. */
const PRIMERA = { sede: 2300, toque: 3100, aviso: 3800 };
const SIGUIENTES = { sede: 200, toque: 1000, aviso: 1700 };
const VUELTA_MS = 4600;

/**
 * Portada de la página de clínicas (solo web): el plano con las sedes y la lista de sedes con sus
 * médicos. En bucle se enciende una sede (la chincheta salta), el paciente elige médico en el
 * teléfono y llega el aviso de la cita. Alrededor flotan «Cómo llegar» y el precio en $ y Bs.
 */
export function EscenaClinica({ estrecho }: { estrecho: boolean }) {
  const { ref, reducido, visible } = useAlEntrar<HTMLDivElement>(0);
  const textoPrecios = useTextoPrecios();
  const vuelta = useVueltas(visible, reducido, PRIMERA.aviso + 3000, VUELTA_MS);
  const m = vuelta === 0 ? PRIMERA : SIGUIENTES;
  const activa = vuelta % SEDES.length;
  const elegido = vuelta % MEDICOS.length;
  const sede = SEDES[activa];

  return (
    <div
      ref={ref}
      aria-hidden
      className={`em${visible ? ' em-visible' : ''}${reducido ? ' em-quieto' : ''}${estrecho ? ' em-estrecho' : ''}`}>
      <style>{CSS_ESCENA + CSS_CLINICA}</style>
      <div className="em-fondo" />

      {/* Ventana: plano con las sedes y su lista */}
      <div className="em-ventana em-entra" style={t(T.ventana)}>
        <div className="em-barra">
          <span className="em-titulo">
            <span className="em-icono" style={{ background: colorDe(3).fondo }}>
              <Building2 size={18} color={colorDe(3).tono} strokeWidth={2.2} />
            </span>
            Nuestras sedes
          </span>
          {!estrecho ? (
            <span className="em-segmento">
              <span className="em-segmento-activo">Mapa</span>
              <span>Médicos</span>
            </span>
          ) : null}
        </div>

        <div className="ec-cuerpo">
          <div className="em-mapa ec-mapa">
            <CallesMapa
              ancho={400}
              alto={400}
              horizontales={[60, 190, 320]}
              verticales={[70, 200, 330]}
              parque={{ x: 212, y: 202, w: 106, h: 106 }}
              rio="M-10 128 C 60 118, 110 70, 150 30 S 190 -10, 210 -20"
            />
            {SEDES.map((s, i) => (
              <Pin
                key={i}
                x={s.x}
                y={s.y}
                tono={s.color.tono}
                entra={T.pines + i * 160}
                salta={i === activa ? { clave: vuelta, espera: m.sede } : undefined}>
                <Building2 size={15} color={colores.sobreTinta} strokeWidth={2.4} />
              </Pin>
            ))}
          </div>

          <div className="ec-lista">
            {SEDES.map((s, i) => (
              <div
                key={i}
                className="ec-sede em-entra"
                style={{ ...t(T.filas + i * 120), '--em-fondo': s.color.fondo, '--em-tono': s.color.tono } as CSSProperties}>
                {i === activa ? <span key={`r${vuelta}`} className="ec-resalte" style={t(m.sede)} /> : null}
                <span className="em-fila-icono" style={{ background: s.color.fondo }}>
                  <MapPin size={16} color={s.color.tono} strokeWidth={2.3} />
                </span>
                <span className="em-fila-textos">
                  <span className="em-fuerte">Sede {i + 1}</span>
                  <span className="em-barrita" style={{ width: '78%' }} />
                  <span className="ec-avatares">
                    {Array.from({ length: s.medicos }, (_, j) => (
                      <span key={j} className="ec-avatar" style={{ background: MEDICOS[j % MEDICOS.length].fondo }}>
                        <UserRound size={12} color={MEDICOS[j % MEDICOS.length].tono} strokeWidth={2.4} />
                      </span>
                    ))}
                    <span className="em-suave" style={{ fontSize: 12, marginLeft: 6 }}>
                      {s.medicos} médicos
                    </span>
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Teléfono: el paciente elige médico en la sede encendida */}
      {!estrecho ? (
        <div className="em-telefono em-entra em-flota" style={t(T.telefono)}>
          <div className="em-pantalla" key={vuelta}>
            <span className="ec-tel-sede" style={{ background: sede.color.fondo, color: sede.color.tono }}>
              <MapPin size={13} color={sede.color.tono} strokeWidth={2.4} />
              Sede {activa + 1}
            </span>
            <span className="em-tel-titulo">Elige médico</span>
            <span className="em-tel-lista">
              {MEDICOS.map((c, i) => (
                <span
                  key={i}
                  className={`em-fila${i === elegido ? ' em-fila-elegida' : ''}`}
                  style={{ ...t(m.toque), '--em-fondo': c.fondo, '--em-tono': c.tono } as CSSProperties}>
                  <span className="em-fila-icono" style={{ background: c.fondo, borderRadius: 16 }}>
                    <UserRound size={16} color={c.tono} strokeWidth={2.3} />
                  </span>
                  <span className="em-fila-textos">
                    <span className="em-barrita" style={{ width: '80%', background: colores.lineaFuerte }} />
                    <span className="em-barrita" style={{ width: '52%' }} />
                  </span>
                </span>
              ))}
            </span>
            <span className="em-tel-boton" style={t(m.toque + 350)}>
              Reservar cita
            </span>
          </div>
        </div>
      ) : null}

      {/* Aviso de la cita nueva en la sede */}
      <div key={`aviso-${vuelta}`} className="em-tarjeta em-aviso em-entra" style={t(m.aviso)}>
        <span className="em-aviso-icono">
          <Bell size={16} color={colores.sobreTinta} strokeWidth={2.2} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="em-fuerte">Nueva cita reservada</span>
          <span className="em-suave">Sede {activa + 1} · con uno de tus médicos</span>
        </span>
      </div>

      {/* Cómo llegar */}
      {!estrecho ? (
        <div className="em-tarjeta ec-llegar em-entra em-flota" style={t(T.llegar)}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Navigation size={16} color={colorDe(0).tono} strokeWidth={2.3} />
            <span className="em-fuerte">Cómo llegar</span>
          </span>
          <span style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <span className="em-mini em-mini-oscuro">Google Maps</span>
            <span className="em-mini">Waze</span>
          </span>
        </div>
      ) : null}

      {/* Precio de la consulta en $ y Bs */}
      {!estrecho ? (
        <div className="em-tarjeta ec-precio em-entra em-flota" style={t(T.precio)}>
          <span className="em-icono" style={{ background: colorDe(2).fondo }}>
            <Banknote size={18} color={colorDe(2).tono} strokeWidth={2.2} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="em-fuerte">Precio de la consulta</span>
            <span className="ec-moneda">
              <b>$</b>
              <span className="em-barrita" style={{ width: 54 }} />
              <b>Bs</b>
              <span className="em-barrita" style={{ width: 70 }} />
            </span>
            <span className="em-suave" style={{ fontSize: 12 }}>
              {textoPrecios('En dólares y en bolívares a la tasa del BCV')}
            </span>
          </span>
        </div>
      ) : null}
    </div>
  );
}

const CSS_CLINICA = `
.ec-cuerpo { display: grid; grid-template-columns: 1.1fr 1fr; gap: 16px; }
.em-estrecho .ec-cuerpo { grid-template-columns: 1fr; }
.ec-mapa { aspect-ratio: 1; }
.ec-lista { display: flex; flex-direction: column; gap: 10px; }
.ec-sede {
  flex: 1; position: relative; overflow: hidden; display: flex; align-items: center; gap: 12px; padding: 14px;
  border-radius: 16px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
}
.ec-sede > *:not(.ec-resalte) { position: relative; }
/* Tinte de la sede encendida: entra desde la izquierda y se queda hasta la vuelta siguiente. */
.ec-resalte {
  position: absolute; inset: 0; border-radius: 15px; background: var(--em-fondo);
  box-shadow: inset 0 0 0 1.5px var(--em-tono); transform-origin: left center;
}
.em-visible .ec-resalte { animation: ec-tinte 560ms cubic-bezier(0.22, 1, 0.36, 1) var(--em-t) both; }
@keyframes ec-tinte { from { transform: scaleX(0); opacity: 0.4; } to { transform: none; opacity: 1; } }
.ec-avatares { display: flex; align-items: center; }
.ec-avatar {
  width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  border: 2px solid ${colores.superficie}; margin-left: -6px;
}
.ec-avatar:first-child { margin-left: 0; }
.ec-tel-sede {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 999px;
  font-family: ${fuentes.semi}; font-size: 12px; margin-bottom: -6px;
}
.ec-llegar { left: 0; bottom: 6px; flex-direction: column; gap: 4px; }
.ec-precio { right: 21%; bottom: -10px; align-items: center; }
.ec-moneda { display: flex; align-items: center; gap: 6px; font-size: 12px; color: ${colores.tinta2}; }
.ec-moneda b { font-family: ${fuentes.semi}; font-weight: normal; }
.em-quieto .ec-resalte { animation: none !important; }
@media (prefers-reduced-motion: reduce) { .ec-resalte { animation: none !important; } }
`;
