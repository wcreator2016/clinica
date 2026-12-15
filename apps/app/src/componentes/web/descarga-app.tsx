import { Bell, CircleCheck, type LucideIcon, MapPin, Navigation, Search, Smartphone, Stethoscope, UserRound } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { colores, fuentes, lavados, tonoSombra } from '@/tema/tokens';

/** Logo de Android (la cabeza del robot), dibujado a mano. */
function LogoAndroid() {
  return (
    <svg className="da-tienda-logo" viewBox="0 0 24 24" aria-hidden>
      <path d="M3.6 17.2a8.4 8.4 0 0 1 16.8 0Z" fill="#3DDC84" />
      <path d="M7.4 9.6 5.7 6.8M16.6 9.6l1.7-2.8" stroke="#3DDC84" strokeWidth={1.4} strokeLinecap="round" />
      <circle cx={8.6} cy={13.4} r={1} fill="#0B1626" />
      <circle cx={15.4} cy={13.4} r={1} fill="#0B1626" />
    </svg>
  );
}

/** Logo de Apple (la manzana mordida), dibujado a mano. */
function LogoApple() {
  return (
    <svg className="da-tienda-logo" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 7.6c-1.3-.9-3.7-1-5 .5-1.8 1.9-1.5 5.7 0 8.3 1 1.8 2.2 3.3 3.6 3.3.7 0 1-.4 1.8-.4s1.1.4 1.8.4c1.5 0 2.6-1.7 3.4-3 .4-.7.7-1.4.9-2-1.6-.7-2.4-2.3-2.2-3.8.1-1.1.7-2 1.5-2.5-1.2-1.6-3.6-1.7-4.9-1Z"
        fill="#FFFFFF"
      />
      <path d="M12.7 6.3c0-1.4 1.1-2.7 2.5-2.9.1 1.5-1.2 2.9-2.5 2.9Z" fill="#FFFFFF" />
    </svg>
  );
}

const ventajas: { icono: LucideIcon; titulo: string; texto: string; lavado: number }[] = [
  { icono: MapPin, titulo: 'Profesionales cerca de ti', texto: 'En el mapa, desde donde estés.', lavado: 0 },
  { icono: Navigation, titulo: 'La ruta hasta la puerta', texto: 'Ábrela en tu app de mapas con un toque.', lavado: 1 },
  { icono: Bell, titulo: 'Avisos de tus citas', texto: 'Te avisamos cuando tu cita cambia.', lavado: 2 },
];

const tiendas = [
  { plataforma: 'Android', Logo: LogoAndroid },
  { plataforma: 'iPhone', Logo: LogoApple },
];

const pantallas = ['Mapa', 'Reserva', 'Confirmada'] as const;
const INTERVALO_MS = 3400;

const movimientoReducido = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * Sección de la app móvil (solo web): el momento central de la portada. Un teléfono muestra la app en
 * tres pantallas que se suceden solas (mapa → reserva → confirmada); los puntos de abajo permiten elegir.
 * El botón de descarga queda listo para enlazar el APK cuando esté publicado.
 */
export function DescargaApp({ estrecho, dosColumnas }: { estrecho: boolean; dosColumnas: boolean }) {
  const [reducido] = useState(movimientoReducido);
  const [pantalla, setPantalla] = useState(reducido ? 2 : 0);
  const [automatico, setAutomatico] = useState(!reducido);
  const [aLaVista, setALaVista] = useState(false);
  const caja = useRef<HTMLElement>(null);
  const corriendo = automatico && aLaVista;

  useEffect(() => {
    if (!caja.current || typeof IntersectionObserver === 'undefined') return;
    const observador = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.35 });
    observador.observe(caja.current);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!corriendo) return;
    const t = setTimeout(() => setPantalla((p) => (p + 1) % pantallas.length), INTERVALO_MS);
    return () => clearTimeout(t);
  }, [corriendo, pantalla]);

  const anchoTelefono = estrecho ? 250 : 300;

  return (
    <section
      ref={caja}
      aria-labelledby="titulo-app"
      className={reducido ? 'da da-quieto' : 'da'}
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: estrecho ? 28 : 40,
        padding: estrecho ? '44px 20px 36px' : dosColumnas ? '72px 64px' : '56px 40px',
        background: `radial-gradient(120% 90% at 100% 0%, ${colores.agua} 0%, transparent 55%),
          radial-gradient(90% 80% at 0% 100%, ${lavados[1]} 0%, transparent 60%),
          linear-gradient(160deg, ${colores.aguaSuave} 0%, ${colores.superficie} 100%)`,
        boxShadow: `0 40px 80px -50px rgba(${tonoSombra}, 0.55)`,
      }}>
      <style>{CSS_APP}</style>
      {/* Anillos decorativos detrás del teléfono */}
      <div aria-hidden className="da-anillo" style={{ width: 560, height: 560, right: dosColumnas ? '6%' : '50%', marginRight: dosColumnas ? 0 : -280, top: dosColumnas ? -40 : 'auto', bottom: dosColumnas ? 'auto' : -120 }} />
      <div aria-hidden className="da-anillo da-anillo-2" style={{ width: 400, height: 400, right: dosColumnas ? '13%' : '50%', marginRight: dosColumnas ? 0 : -200, top: dosColumnas ? 40 : 'auto', bottom: dosColumnas ? 'auto' : -40 }} />

      <div
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: dosColumnas ? 'minmax(0, 1.05fr) minmax(0, 0.95fr)' : '1fr',
          alignItems: 'center',
          gap: dosColumnas ? 56 : 40,
        }}>
        {/* Mensaje */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, alignItems: dosColumnas ? 'flex-start' : 'center', textAlign: dosColumnas ? 'left' : 'center' }}>
          <span className="da-etiqueta">
            <Smartphone size={15} color={colores.aguaTexto} strokeWidth={2.2} />
            App para Android y iPhone
          </span>
          <h2
            id="titulo-app"
            style={{
              margin: 0,
              fontFamily: fuentes.negrita,
              fontWeight: 'normal',
              fontSize: estrecho ? 40 : dosColumnas ? 62 : 56,
              lineHeight: 1.03,
              letterSpacing: estrecho ? -1 : -2,
              color: colores.tinta,
              textWrap: 'balance',
            }}>
            Tu salud, en el bolsillo.
          </h2>
          <p style={{ margin: 0, maxWidth: 520, fontFamily: fuentes.media, fontSize: estrecho ? 17 : 19, lineHeight: 1.55, color: colores.tinta2 }}>
            Busca profesionales de salud cerca de ti, reserva tu hora y sigue la ruta hasta el consultorio, todo desde el teléfono. Usa la
            misma cuenta que en la web.
          </p>

          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 460 }}>
            {ventajas.map(({ icono: Icono, titulo, texto, lavado }, i) => (
              <li key={titulo} className="da-ventaja" style={{ animationDelay: `${i * 120}ms`, textAlign: 'left' }}>
                <span className="da-icono" style={{ background: lavados[lavado] }}>
                  <Icono size={20} color={colores.tinta} strokeWidth={2} />
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontFamily: fuentes.semi, fontSize: 16, color: colores.tinta }}>{titulo}</span>
                  <span style={{ fontFamily: fuentes.media, fontSize: 14, color: colores.tenue }}>{texto}</span>
                </span>
              </li>
            ))}
          </ul>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: estrecho ? '1fr' : 'repeat(2, minmax(0, 1fr))',
              gap: 14,
              width: '100%',
              maxWidth: estrecho ? 360 : 520,
              marginTop: 10,
            }}>
            {tiendas.map(({ plataforma, Logo }) => (
              <button
                key={plataforma}
                type="button"
                className="da-tienda"
                aria-disabled="true"
                aria-label={`Descargar para ${plataforma}, muy pronto`}
                onClick={(e) => e.preventDefault()}>
                <Logo />
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
                  <span className="da-tienda-pequeno">Muy pronto en</span>
                  <span className="da-tienda-grande">{plataforma}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Teléfono */}
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
          <div style={{ position: 'relative' }}>
            {!estrecho ? (
              <>
                <span aria-hidden className="da-flotante" style={{ left: -96, top: 90 }}>
                  <MapPin size={15} color={colores.aguaTexto} strokeWidth={2.2} /> Cerca de ti
                </span>
                <span aria-hidden className="da-flotante da-flotante-2" style={{ right: -88, top: 250 }}>
                  <Navigation size={15} color={colores.aguaTexto} strokeWidth={2.2} /> Ruta lista
                </span>
                <span aria-hidden className="da-flotante da-flotante-3" style={{ left: -70, bottom: 90 }}>
                  <Bell size={15} color={colores.aguaTexto} strokeWidth={2.2} /> Aviso al instante
                </span>
              </>
            ) : null}
            <div
              aria-hidden
              className="da-telefono"
              style={{ width: anchoTelefono, height: anchoTelefono * 2.05, borderRadius: estrecho ? 38 : 46 }}>
              <div className="da-pantalla" style={{ borderRadius: estrecho ? 30 : 37 }}>
                <span className="da-isla" />
                <div className="da-barra-estado">
                  <span>9:41</span>
                  <span style={{ display: 'flex', gap: 4 }}>
                    <span className="da-senal" />
                    <span className="da-bateria" />
                  </span>
                </div>
                {pantalla === 0 ? <PantallaMapa key="mapa" /> : null}
                {pantalla === 1 ? <PantallaReserva key="reserva" /> : null}
                {pantalla === 2 ? <PantallaConfirmada key="confirmada" /> : null}
                <div className="da-pestanas">
                  {[Search, MapPin, Bell, UserRound].map((Icono, i) => (
                    <Icono key={i} size={17} color={i === (pantalla === 0 ? 1 : 0) ? colores.tinta : colores.tenue} strokeWidth={2} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div role="group" aria-label="Pantallas de la app" style={{ display: 'flex', gap: 8 }}>
            {pantallas.map((nombre, i) => (
              <button
                key={nombre}
                type="button"
                aria-label={`Ver la pantalla: ${nombre}`}
                aria-pressed={i === pantalla}
                className={`da-punto${i === pantalla ? ' da-punto-activo' : ''}`}
                onClick={() => {
                  setAutomatico(false);
                  setPantalla(i);
                }}>
                <span />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Pantallas de la app (ilustración, sin datos reales) ---------- */

function PantallaMapa() {
  return (
    <div className="da-vista" style={{ background: colores.superficie2 }}>
      <svg viewBox="0 0 240 330" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} preserveAspectRatio="xMidYMid slice">
        <g stroke={colores.superficie} strokeWidth={9}>
          <line x1={0} x2={240} y1={90} y2={90} />
          <line x1={0} x2={240} y1={190} y2={190} />
          <line x1={70} x2={70} y1={0} y2={330} />
          <line x1={170} x2={170} y1={0} y2={330} />
        </g>
        <rect x={80} y={100} width={80} height={80} rx={8} fill={lavados[1]} />
        <path className="da-ruta" d="M70 250 V190 H170 V90 H190" pathLength={1} fill="none" stroke={colores.aguaTexto} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
        <circle className="da-pulso" cx={70} cy={250} r={18} fill={colores.aguaTexto} fillOpacity={0.2} />
        <circle cx={70} cy={250} r={8} fill={colores.aguaTexto} stroke={colores.superficie} strokeWidth={3} />
        <g transform="translate(190 86)">
          <g className="da-cae">
            <path d="M0 0 C -4 -8, -13 -12, -13 -24 A 13 13 0 1 1 13 -24 C 13 -12, 4 -8, 0 0 Z" fill={colores.tinta} />
            <circle cy={-24} r={5} fill={colores.agua} />
          </g>
        </g>
        <g transform="translate(40 140)"><path d="M0 0 C -3 -6, -9 -9, -9 -17 A 9 9 0 1 1 9 -17 C 9 -9, 3 -6, 0 0 Z" fill={colores.lineaFuerte} /></g>
        <g transform="translate(210 240)"><path d="M0 0 C -3 -6, -9 -9, -9 -17 A 9 9 0 1 1 9 -17 C 9 -9, 3 -6, 0 0 Z" fill={colores.lineaFuerte} /></g>
      </svg>
      <div className="da-hoja">
        <span className="da-avatar" style={{ background: lavados[0] }}>
          <Stethoscope size={16} color={colores.tinta} strokeWidth={2} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
          <span style={{ fontFamily: fuentes.semi, fontSize: 13, color: colores.tinta }}>Tu médico</span>
          <span className="da-linea" style={{ width: '70%' }} />
        </span>
        <span className="da-mini-boton">
          <Navigation size={13} color={colores.sobreAgua} strokeWidth={2.4} />
        </span>
      </div>
    </div>
  );
}

function PantallaReserva() {
  const horas = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30'];
  return (
    <div className="da-vista" style={{ background: colores.fondo, padding: '8px 14px', gap: 12 }}>
      <span style={{ fontFamily: fuentes.negrita, fontSize: 17, color: colores.tinta }}>Elige tu hora</span>
      <div style={{ display: 'flex', gap: 6 }}>
        {['lun', 'mar', 'mié', 'jue'].map((d, i) => (
          <span key={d} className={i === 1 ? 'da-dia da-dia-activo' : 'da-dia'}>
            {d}
          </span>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        {horas.map((h, i) => (
          <span key={h} className={i === 1 ? 'da-hora da-hora-activa' : 'da-hora'} style={{ animationDelay: `${i * 70}ms` }}>
            {h}
          </span>
        ))}
      </div>
      <span className="da-linea" style={{ width: '80%', marginTop: 4 }} />
      <span className="da-linea" style={{ width: '55%' }} />
      <span className="da-reservar">Reservar cita</span>
    </div>
  );
}

function PantallaConfirmada() {
  return (
    <div className="da-vista" style={{ background: colores.fondo, padding: '8px 14px', alignItems: 'center', gap: 12 }}>
      <div className="da-notificacion">
        <span className="da-avatar" style={{ background: colores.relleno, width: 26, height: 26 }}>
          <CircleCheck size={14} color={colores.sobreAgua} strokeWidth={2.4} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span style={{ fontFamily: fuentes.semi, fontSize: 11, color: colores.tinta }}>Sanu</span>
          <span style={{ fontFamily: fuentes.media, fontSize: 11, color: colores.tinta2 }}>Tu cita está confirmada</span>
        </span>
      </div>
      <span className="da-check" style={{ marginTop: 18 }}>
        <CircleCheck size={44} color="#1D6B3A" strokeWidth={2} />
      </span>
      <span style={{ fontFamily: fuentes.negrita, fontSize: 18, color: colores.tinta, textAlign: 'center' }}>Tu cita está confirmada</span>
      <span className="da-linea" style={{ width: '70%' }} />
      <span className="da-linea" style={{ width: '50%' }} />
      <span className="da-reservar" style={{ background: colores.agua, color: colores.tinta, display: 'inline-flex', gap: 6, alignItems: 'center' }}>
        <Navigation size={13} color={colores.sobreAgua} strokeWidth={2.4} /> Cómo llegar
      </span>
    </div>
  );
}

const CSS_APP = `
.da-anillo {
  position: absolute; border-radius: 50%; border: 2px dashed color-mix(in srgb, ${colores.aguaTexto} 22%, transparent);
  pointer-events: none; animation: da-girar 60s linear infinite;
}
.da-anillo-2 { border-style: solid; border-color: color-mix(in srgb, ${colores.superficie} 70%, transparent); animation-direction: reverse; animation-duration: 80s; }
@keyframes da-girar { to { transform: rotate(360deg); } }
.da-etiqueta {
  display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px; border-radius: 999px;
  background: ${colores.superficie}; color: ${colores.aguaTexto}; font-family: ${fuentes.semi}; font-size: 13px;
  box-shadow: 0 8px 20px -14px rgba(${tonoSombra},0.5);
}
.da-ventaja {
  display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 18px;
  background: color-mix(in srgb, ${colores.superficie} 75%, transparent);
  border: 1px solid color-mix(in srgb, ${colores.superficie} 90%, transparent);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
}
.da-icono { width: 42px; height: 42px; flex-shrink: 0; border-radius: 13px; display: inline-flex; align-items: center; justify-content: center; }
/* Tiendas: insignias clásicas, oscuras, con el logo de cada sistema; al pasar el ratón se elevan
   y las cruza un brillo. */
.da-tienda {
  position: relative; overflow: hidden; display: flex; align-items: center; gap: 12px; min-height: 66px; padding: 10px 22px 10px 16px;
  border: 1px solid rgba(255,255,255,0.18); border-radius: 16px; cursor: default; font: inherit; text-align: left;
  background: #0B1626; box-shadow: 0 16px 30px -18px rgba(11,22,38,0.9);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 220ms ease;
}
.da-tienda::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,0.14) 50%, transparent 65%);
  transform: translateX(-110%); transition: transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
}
.da-tienda:hover { transform: translateY(-2px); border-color: rgba(255,255,255,0.35); box-shadow: 0 22px 36px -18px rgba(11,22,38,0.95); }
.da-tienda:hover::after { transform: translateX(110%); }
.da-tienda:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 3px; }
.da-tienda-logo { width: 32px; height: 32px; flex-shrink: 0; }
.da-tienda-pequeno { font-family: ${fuentes.media}; font-size: 12px; line-height: 14px; letter-spacing: 0.2px; color: rgba(255,255,255,0.72); }
.da-tienda-grande { font-family: ${fuentes.semi}; font-size: 22px; line-height: 26px; letter-spacing: -0.3px; color: #FFFFFF; }
.da-punto:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 3px; }

.da-telefono {
  position: relative; padding: 10px; background: linear-gradient(150deg, #FFFFFF, #DCE2F0);
  box-shadow: 0 50px 80px -40px rgba(${tonoSombra},0.55), 0 0 0 1px ${colores.linea}, inset 0 0 0 2px rgba(255,255,255,0.9);
  animation: da-flotar 6s ease-in-out infinite;
}
@keyframes da-flotar { 0%, 100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(-10px) rotate(-1.5deg); } }
.da-pantalla { position: relative; width: 100%; height: 100%; overflow: hidden; background: ${colores.fondo}; display: flex; flex-direction: column; }
.da-isla { position: absolute; top: 9px; left: 50%; width: 84px; height: 24px; margin-left: -42px; border-radius: 999px; background: #0B1626; z-index: 3; }
.da-barra-estado {
  display: flex; justify-content: space-between; align-items: center; padding: 12px 22px 6px; position: relative; z-index: 2;
  font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta};
}
.da-senal { width: 14px; height: 9px; border-radius: 2px; background: ${colores.tinta}; clip-path: polygon(0 100%, 100% 0, 100% 100%); }
.da-bateria { width: 20px; height: 9px; border-radius: 3px; border: 1.5px solid ${colores.tinta}; box-sizing: border-box; background: linear-gradient(90deg, ${colores.tinta} 70%, transparent 70%); }
.da-vista { position: relative; flex: 1; display: flex; flex-direction: column; overflow: hidden; animation: da-entrar 480ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes da-entrar { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: none; } }
.da-pestanas {
  display: flex; justify-content: space-around; align-items: center; padding: 12px 10px 16px;
  background: ${colores.superficie}; border-top: 1px solid ${colores.linea}; position: relative; z-index: 2;
}
.da-hoja {
  position: absolute; left: 10px; right: 10px; bottom: 10px; display: flex; align-items: center; gap: 10px; padding: 10px;
  border-radius: 16px; background: ${colores.superficie}; box-shadow: 0 14px 26px -16px rgba(${tonoSombra},0.6);
  animation: da-subir 520ms cubic-bezier(0.22, 1, 0.36, 1) 1200ms both;
}
@keyframes da-subir { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: none; } }
.da-avatar { width: 34px; height: 34px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; }
.da-mini-boton { width: 32px; height: 32px; border-radius: 10px; background: ${colores.agua}; display: inline-flex; align-items: center; justify-content: center; }
.da-linea { display: block; height: 8px; border-radius: 8px; background: ${colores.linea}; }
.da-ruta { stroke-dasharray: 1 2; animation: da-ruta 1100ms cubic-bezier(0.65, 0, 0.35, 1) 200ms both; }
@keyframes da-ruta { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.da-pulso { transform-box: fill-box; transform-origin: center; animation: da-pulso 2000ms ease-out infinite; }
@keyframes da-pulso { 0% { transform: scale(0.5); opacity: 1; } 100% { transform: scale(1.7); opacity: 0; } }
.da-cae { transform-box: fill-box; transform-origin: 50% 100%; animation: da-cae 520ms cubic-bezier(0.34, 1.56, 0.64, 1) 1100ms both; }
@keyframes da-cae { from { opacity: 0; transform: translateY(-16px) scale(0.6); } to { opacity: 1; transform: none; } }
.da-dia, .da-hora {
  display: flex; align-items: center; justify-content: center; min-height: 32px; border-radius: 10px; border: 1px solid ${colores.linea};
  background: ${colores.superficie}; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta};
}
.da-dia { flex: 1; min-height: 40px; }
.da-dia-activo { background: ${colores.agua}; border-color: ${colores.agua}; color: ${colores.sobreAgua}; }
.da-hora { animation: da-aparecer 360ms ease both; }
@keyframes da-aparecer { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.da-hora-activa { animation: da-elegir 3400ms ease both; }
@keyframes da-elegir {
  0%, 30% { background: ${colores.superficie}; color: ${colores.tinta}; border-color: ${colores.linea}; }
  38%, 100% { background: ${colores.relleno}; color: ${colores.sobreTinta}; border-color: ${colores.relleno}; }
}
.da-reservar {
  margin-top: auto; margin-bottom: 4px; align-self: stretch; text-align: center; justify-content: center; padding: 11px; border-radius: 12px;
  background: ${colores.relleno}; color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 13px;
}
.da-notificacion {
  align-self: stretch; display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 14px;
  background: color-mix(in srgb, ${colores.superficie} 92%, transparent); box-shadow: 0 12px 24px -14px rgba(${tonoSombra},0.6);
  animation: da-notificar 520ms cubic-bezier(0.34, 1.56, 0.64, 1) 500ms both;
}
@keyframes da-notificar { from { opacity: 0; transform: translateY(-30px); } to { opacity: 1; transform: none; } }
.da-check { width: 76px; height: 76px; border-radius: 50%; background: #D4EEDB; display: inline-flex; align-items: center; justify-content: center; animation: da-check 600ms cubic-bezier(0.34, 1.56, 0.64, 1) 150ms both; }
@keyframes da-check { from { opacity: 0; transform: scale(0.3); } to { opacity: 1; transform: none; } }
.da-flotante {
  position: absolute; z-index: 2; display: inline-flex; align-items: center; gap: 7px; padding: 9px 14px; border-radius: 999px; white-space: nowrap;
  background: ${colores.superficie}; color: ${colores.tinta}; font-family: ${fuentes.semi}; font-size: 13px;
  box-shadow: 0 16px 30px -16px rgba(${tonoSombra},0.55); animation: da-flotar-chip 5s ease-in-out infinite;
}
.da-flotante-2 { animation-delay: -1.6s; }
.da-flotante-3 { animation-delay: -3.2s; }
@keyframes da-flotar-chip { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
.da-punto { width: 44px; height: 44px; padding: 0; border: 0; background: transparent; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.da-punto span { display: block; width: 10px; height: 10px; border-radius: 999px; background: color-mix(in srgb, ${colores.tinta} 25%, transparent); transition: width 300ms cubic-bezier(0.22, 1, 0.36, 1), background-color 300ms ease; }
.da-punto-activo span { width: 28px; background: ${colores.relleno}; }

.da-quieto *, .da-quieto { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  .da *, .da { animation: none !important; transition: none !important; }
  .da-tienda:hover { transform: none !important; }
  .da-tienda::after { display: none; }
}
`;
