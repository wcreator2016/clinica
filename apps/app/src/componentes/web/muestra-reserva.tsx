import { CircleCheck, Zap } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { colores, fuentes } from '@/tema/tokens';

const DIAS = [
  ['lun', '7'],
  ['mar', '8'],
  ['mié', '9'],
  ['jue', '10'],
] as const;
const HORAS = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30'];
/** Las horas con rayo se confirman al instante; por eso la animación elige una de ellas. */
const AL_INSTANTE = new Set(['8:00', '8:30']);
const DIA_ELEGIDO = 1;
const HORA_ELEGIDA = 1;

/**
 * Pasos de la animación: 0 nada elegido, 1 día, 2 hora, 3 se pulsa «Reservar», 4 cita confirmada.
 * Se reproduce cada vez que la muestra entra en pantalla.
 */
const TIEMPOS = [450, 1350, 2250, 2700];

/** Ilustración animada de una reserva, hecha con la propia interfaz (sin datos de personas reales). Solo web. */
export function MuestraReserva({ estrecho }: { estrecho: boolean }) {
  const reducido =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  const [paso, setPaso] = useState(() => (reducido ? 4 : 0));
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducido || !caja.current || typeof IntersectionObserver === 'undefined') return;
    let temporizadores: ReturnType<typeof setTimeout>[] = [];
    const parar = () => {
      temporizadores.forEach(clearTimeout);
      temporizadores = [];
    };
    const observador = new IntersectionObserver(
      ([entrada]) => {
        parar();
        if (entrada.isIntersecting) {
          setPaso(0);
          temporizadores = TIEMPOS.map((t, i) => setTimeout(() => setPaso(i + 1), t));
        }
      },
      { threshold: 0.6 },
    );
    observador.observe(caja.current);
    return () => {
      parar();
      observador.disconnect();
    };
  }, [reducido]);

  const hora = HORAS[HORA_ELEGIDA];
  const [nombreDia, numeroDia] = DIAS[DIA_ELEGIDO];

  return (
    <div
      ref={caja}
      aria-hidden
      className={reducido ? 'mres mres-quieta' : 'mres'}
      style={{
        position: 'relative',
        flex: 1,
        width: '100%',
        maxWidth: 520,
        boxSizing: 'border-box',
        alignSelf: 'center',
        background: colores.tinta,
        borderRadius: 32,
        padding: estrecho ? '28px 16px 44px' : '40px 32px 56px',
      }}>
      <style>{CSS}</style>
      <div
        style={{
          background: colores.superficie,
          borderRadius: 20,
          padding: estrecho ? 18 : 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          boxShadow: '0 18px 40px -24px rgba(0,0,0,0.55)',
        }}>
        <span style={{ fontFamily: fuentes.semi, fontSize: 17, color: colores.tinta }}>Elige tu hora</span>

        <div style={{ display: 'flex', gap: 8 }}>
          {DIAS.map(([d, n], i) => {
            const activo = i === DIA_ELEGIDO && paso >= 1;
            return (
              <span
                key={n}
                className={activo ? 'mres-elegido' : undefined}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: '8px 0',
                  borderRadius: 14,
                  border: `1px solid ${activo ? colores.agua : colores.linea}`,
                  background: activo ? colores.agua : colores.superficie,
                }}>
                <span style={{ fontFamily: fuentes.semi, fontSize: 13, color: activo ? colores.tinta : colores.tenue }}>{d}</span>
                <span style={{ fontFamily: fuentes.semi, fontSize: 17, color: colores.tinta }}>{n}</span>
              </span>
            );
          })}
        </div>

        <div
          className="mres-horas"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            opacity: paso >= 1 ? 1 : 0.45,
          }}>
          {HORAS.map((h, i) => {
            const activa = i === HORA_ELEGIDA && paso >= 2;
            return (
              <span
                key={h}
                className={activa ? 'mres-elegido' : undefined}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '0 14px',
                  minHeight: 40,
                  borderRadius: 10,
                  border: `1px solid ${activa ? colores.tinta : colores.linea}`,
                  background: activa ? colores.tinta : colores.superficie,
                  fontFamily: fuentes.semi,
                  fontSize: 14,
                  color: activa ? colores.sobreTinta : colores.tinta,
                }}>
                {AL_INSTANTE.has(h) ? <Zap size={13} color={activa ? colores.agua : colores.aguaTexto} strokeWidth={2} /> : null}
                {h}
              </span>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingTop: 14,
            borderTop: `1px solid ${colores.linea}`,
          }}>
          <span style={{ fontFamily: fuentes.media, fontSize: 14, color: colores.tenue }}>
            {paso >= 2 ? (
              <>
                <span style={{ fontFamily: fuentes.semi, color: colores.tinta }}>
                  {nombreDia} {numeroDia} · {hora}
                </span>
              </>
            ) : (
              'Elige día y hora'
            )}
          </span>
          <span
            className="mres-boton"
            style={{
              padding: '10px 18px',
              borderRadius: 12,
              fontFamily: fuentes.semi,
              fontSize: 15,
              background: paso >= 2 ? colores.tinta : colores.superficie2,
              color: paso >= 2 ? colores.sobreTinta : colores.tenue,
              transform: paso === 3 ? 'scale(0.95)' : 'none',
            }}>
            Reservar
          </span>
        </div>
      </div>

      <div
        className="mres-confirmada"
        style={{
          position: 'absolute',
          right: estrecho ? 12 : -12,
          bottom: estrecho ? 12 : 20,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '12px 16px',
          borderRadius: 999,
          background: '#D4EEDB',
          color: '#1D6B3A',
          fontFamily: fuentes.semi,
          fontSize: 15,
          boxShadow: '0 14px 30px -14px rgba(0,0,0,0.45)',
          opacity: paso >= 4 ? 1 : 0,
          transform: paso >= 4 ? 'none' : 'translateY(10px) scale(0.92)',
        }}>
        <CircleCheck size={20} color="#1D6B3A" strokeWidth={2.2} />
        Cita confirmada · {nombreDia} {numeroDia}, {hora}
      </div>
    </div>
  );
}

/** Cambios de estado suaves y un aro que marca cada «toque». Con «reducir movimiento» queda el estado final, quieto. */
const CSS = `
.mres span { transition: background-color 220ms ease, border-color 220ms ease, color 220ms ease; }
.mres-horas { transition: opacity 260ms ease; }
.mres-boton { transition: background-color 220ms ease, color 220ms ease, transform 140ms cubic-bezier(0.22, 1, 0.36, 1) !important; }
.mres-confirmada { transition: opacity 320ms ease, transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1); }
.mres-elegido { animation: mres-toque 600ms ease-out; }
@keyframes mres-toque {
  0% { box-shadow: 0 0 0 0 ${colores.agua}; }
  100% { box-shadow: 0 0 0 10px transparent; }
}
.mres-quieta span, .mres-quieta div, .mres-quieta .mres-boton, .mres-quieta .mres-confirmada { transition: none !important; animation: none !important; }
@media (prefers-reduced-motion: reduce) {
  .mres span, .mres div { transition: none !important; animation: none !important; }
}
`;
