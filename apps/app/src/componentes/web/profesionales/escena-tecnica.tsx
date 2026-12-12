import { Activity, Check, Gauge, type LucideIcon, Microscope, ScanLine, Wrench } from 'lucide-react-native';
import type { CSSProperties } from 'react';
import { colores, fuentes } from '@/tema/tokens';
import { colorDe, useAlEntrar } from './al-entrar';
import { CSS_ESCENA, t, useVueltas } from './escena-base';

/** Las solicitudes de servicio de la ventana: equipo, tipo de trabajo y su color. */
const SOLICITUDES: { icono: LucideIcon; equipo: string; trabajo: string; lavado: number }[] = [
  { icono: ScanLine, equipo: 'Equipo de rayos X', trabajo: 'Mantenimiento', lavado: 4 },
  { icono: Activity, equipo: 'Monitor de signos vitales', trabajo: 'Reparación', lavado: 0 },
  { icono: Microscope, equipo: 'Microscopio', trabajo: 'Calibración', lavado: 1 },
  { icono: Gauge, equipo: 'Autoclave', trabajo: 'Mantenimiento', lavado: 2 },
];
/** La revisión que se va marcando en el teléfono. */
const REVISION = ['Inspección visual', 'Prueba de funcionamiento', 'Calibración y registro'];
const DIAS = ['jueves · 10:00', 'lunes · 8:30', 'mañana · 14:00'];

const MORADO = colorDe(3);
const T = { ventana: 150, filas: 500, telefono: 1000, preventivo: 1700, constancia: 2100 };
/** Momentos de cada vuelta: eliges una solicitud, se marca la revisión y te confirman. */
const PRIMERA = { elige: 2000, marca: 2600, confirma: 4300 };
const SIGUIENTES = { elige: 200, marca: 800, confirma: 2500 };
const MARCA_MS = 450;
const VUELTA_MS = 5600;

/**
 * Portada de la página de Sanu Técnica (solo web): la lista de solicitudes de servicio de clínicas y
 * laboratorios. En bucle, se elige una (cada vez otra), en el teléfono se marca la revisión paso a
 * paso y llega la confirmación. Alrededor, el próximo preventivo y la constancia de calibración.
 * Ilustración: sin nombres ni datos reales.
 */
export function EscenaTecnica({ estrecho }: { estrecho: boolean }) {
  const { ref, reducido, visible } = useAlEntrar<HTMLDivElement>(0);
  const vuelta = useVueltas(visible, reducido, PRIMERA.confirma + 3000, VUELTA_MS);
  const m = vuelta === 0 ? PRIMERA : SIGUIENTES;
  const elegida = vuelta % SOLICITUDES.length;
  const s = SOLICITUDES[elegida];
  const dia = DIAS[vuelta % DIAS.length];

  return (
    <div
      ref={ref}
      aria-hidden
      className={`em${visible ? ' em-visible' : ''}${reducido ? ' em-quieto' : ''}${estrecho ? ' em-estrecho' : ''}`}>
      <style>{CSS_ESCENA + CSS_TECNICA}</style>
      <div className="em-fondo" />

      {/* Ventana: solicitudes de servicio */}
      <div className="em-ventana em-entra" style={t(T.ventana)}>
        <div className="em-barra">
          <span className="em-titulo">
            <span className="em-icono" style={{ background: MORADO.fondo }}>
              <Wrench size={18} color={MORADO.tono} strokeWidth={2.2} />
            </span>
            Solicitudes de servicio
          </span>
          {!estrecho ? (
            <span className="em-segmento">
              <span className="em-segmento-activo">Nuevas</span>
              <span>Programadas</span>
            </span>
          ) : null}
        </div>

        <div className="eq-lista">
          {SOLICITUDES.map((x, i) => {
            const c = colorDe(x.lavado);
            const Icono = x.icono;
            return (
              <span key={x.equipo} className="eq-entrada em-entra" style={t(T.filas + i * 140)}>
                <span
                  key={i === elegida ? `elegida-${vuelta}` : 'quieta'}
                  className={`em-fila eq-fila${i === elegida ? ' em-fila-elegida' : ''}`}
                  style={{ ...t(m.elige), '--em-fondo': c.fondo, '--em-tono': c.tono } as CSSProperties}>
                  <span className="em-fila-icono" style={{ background: c.fondo }}>
                    <Icono size={17} color={c.tono} strokeWidth={2.2} />
                  </span>
                  <span className="em-fila-textos">
                    <span className="eq-equipo">{x.equipo}</span>
                    <span className="em-barrita" style={{ width: `${58 - i * 8}%` }} />
                  </span>
                  {!estrecho ? (
                    <span className="eq-trabajo" style={{ color: c.tono, background: c.fondo }}>
                      {x.trabajo}
                    </span>
                  ) : null}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Teléfono: la revisión del equipo elegido */}
      {!estrecho ? (
        <div className="em-telefono em-entra em-flota" style={t(T.telefono)}>
          <div className="em-pantalla" key={vuelta}>
            <span className="eq-tel-cabeza">
              <span className="em-fila-icono" style={{ background: colorDe(s.lavado).fondo }}>
                <s.icono size={16} color={colorDe(s.lavado).tono} strokeWidth={2.3} />
              </span>
              <span className="em-tel-titulo" style={{ fontSize: 15 }}>
                {s.equipo}
              </span>
            </span>
            <span className="eq-revision">
              {REVISION.map((r, i) => (
                <span key={r} className="eq-paso">
                  <span className="eq-caja" style={t(m.marca + i * MARCA_MS)}>
                    <Check size={13} color={colores.sobreTinta} strokeWidth={3} />
                  </span>
                  {r}
                </span>
              ))}
            </span>
            <span className="em-tel-boton eq-tel-boton" style={t(m.marca + REVISION.length * MARCA_MS)}>
              <Check size={15} color={colores.tinta} strokeWidth={2.6} />
              Guardar en el historial
            </span>
          </div>
        </div>
      ) : null}

      {/* Aviso: confirmaron el servicio */}
      <div key={`aviso-${vuelta}`} className="em-tarjeta em-aviso em-entra" style={t(m.confirma)}>
        <span className="em-aviso-icono" style={{ background: MORADO.tono }}>
          <Wrench size={16} color={colores.sobreTinta} strokeWidth={2.2} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="em-fuerte">{s.trabajo} confirmado</span>
          <span className="em-suave">Visita el {dia}</span>
        </span>
      </div>

      {/* Próximo preventivo */}
      {!estrecho ? (
        <div className="em-tarjeta eq-preventivo em-entra em-flota" style={t(T.preventivo)}>
          <span className="em-fuerte">Próximo preventivo</span>
          <span className="em-suave">Autoclave · en 12 días</span>
          <span className="eq-barra">
            <span className="eq-relleno" style={t(T.preventivo + 400)} />
          </span>
        </div>
      ) : null}

      {/* Constancia de calibración */}
      {!estrecho ? (
        <div className="em-tarjeta eq-constancia em-entra em-flota" style={t(T.constancia)}>
          <span className="eq-sello">
            <Gauge size={16} color={colorDe(1).tono} strokeWidth={2.3} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="em-fuerte">Calibración registrada</span>
            <span className="em-suave">Constancia lista</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}

const CSS_TECNICA = `
.eq-lista { display: flex; flex-direction: column; gap: 8px; min-height: 300px; }
.em:not(.em-estrecho) .eq-lista { padding-right: 104px; }
.em-estrecho .eq-lista { min-height: 0; }
.eq-entrada { display: block; }
.eq-fila { padding: 12px 14px; }
.eq-equipo { font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.eq-trabajo { flex-shrink: 0; padding: 5px 10px; border-radius: 999px; font-family: ${fuentes.semi}; font-size: 12px; }
.eq-tel-cabeza { display: flex; align-items: center; gap: 10px; }
.eq-revision { display: flex; flex-direction: column; gap: 12px; }
.eq-paso { display: flex; align-items: center; gap: 10px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; }
.eq-caja {
  width: 22px; height: 22px; flex-shrink: 0; border-radius: 7px; box-sizing: border-box;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1.5px solid ${colores.lineaFuerte}; background: ${colores.superficie};
}
.eq-caja > * { opacity: 0; }
.em-visible .eq-caja { animation: eq-marca 380ms cubic-bezier(0.34, 1.56, 0.64, 1) var(--em-t) both; }
.em-visible .eq-caja > * { animation: eq-check 200ms ease var(--em-t) both; }
@keyframes eq-marca {
  0% { transform: scale(1); }
  50% { transform: scale(0.85); }
  100% { transform: scale(1); background: ${colorDe(3).tono}; border-color: ${colorDe(3).tono}; }
}
@keyframes eq-check { to { opacity: 1; } }
.eq-tel-boton { gap: 7px; }
.eq-preventivo { left: 0; bottom: -22px; flex-direction: column; gap: 6px; min-width: 220px; }
.eq-barra { display: block; height: 8px; border-radius: 4px; background: ${colores.superficie2}; overflow: hidden; }
.eq-relleno { display: block; height: 100%; width: 70%; border-radius: 4px; background: ${colorDe(2).vivo}; transform-origin: left; }
.em-visible .eq-relleno { animation: eq-llena 900ms cubic-bezier(0.22, 1, 0.36, 1) var(--em-t) both; }
@keyframes eq-llena { from { transform: scaleX(0); } to { transform: none; } }
.eq-constancia { right: 22%; bottom: -14px; align-items: center; }
.eq-sello {
  width: 34px; height: 34px; border-radius: 50%; background: ${colorDe(1).fondo};
  display: inline-flex; align-items: center; justify-content: center;
}
.em-quieto .eq-caja, .em-quieto .eq-caja > *, .em-quieto .eq-relleno { animation: none !important; }
.em-quieto .eq-caja { background: ${colorDe(3).tono}; border-color: ${colorDe(3).tono}; }
.em-quieto .eq-caja > * { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .eq-caja, .eq-caja > *, .eq-relleno { animation: none !important; }
  .eq-caja { background: ${colorDe(3).tono}; border-color: ${colorDe(3).tono}; }
  .eq-caja > * { opacity: 1; }
}
`;
