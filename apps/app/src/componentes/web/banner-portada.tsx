import { router } from 'expo-router';
import { FlaskConical, Hospital, type LucideIcon, MapPin, Navigation, Pill, Stethoscope, UserRound } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { colores, fuentes, lavados, tonoSombra } from '@/tema/tokens';
import { BotonPortada } from './botones-portada';

/** Tarjetas bajo el mapa: cada una tiene el color de su marcador y, al tocarla, marca la ruta hasta él. */
/** Recorrido automático: cada lugar se muestra este tiempo antes de pasar al siguiente. */
const INTERVALO_MS = 3800;

const movimientoReducido = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** `brillo`: el color de cada tipo de lugar en las tarjetas (claro, para que luzca sobre el fondo oscuro). */
const lugares: { id: IdDestino; icono: LucideIcon; titulo: string; texto: string; brillo: string }[] = [
  { id: 'medico', icono: Stethoscope, titulo: 'Profesionales', texto: 'En consultorio o a domicilio', brillo: '#8EC5FF' },
  { id: 'clinica', icono: Hospital, titulo: 'Clínicas', texto: 'Todas sus sedes en el mapa', brillo: '#B9A2FF' },
  { id: 'farmacia', icono: Pill, titulo: 'Farmacias', texto: 'Dirección, horario y ruta', brillo: '#6FD3A0' },
  { id: 'laboratorio', icono: FlaskConical, titulo: 'Diagnóstico', texto: 'Laboratorios y rayos X', brillo: '#FFB86B' },
];

/**
 * Banner principal de la presentación (solo web). La promesa central de Sanu es encontrar el consultorio:
 * a la izquierda el mensaje (titular con Mask Rise) y a la derecha un mapa ilustrado con tu ubicación,
 * consultorios y la ruta hasta tu médico. Usa la paleta vigente, así cambia con ella.
 */
export function BannerPortada({
  estrecho,
  dosColumnas,
  conSesion,
  onProfesionales,
}: {
  estrecho: boolean;
  dosColumnas: boolean;
  conSesion: boolean;
  onProfesionales: () => void;
}) {
  const alineacion = dosColumnas ? 'left' : 'center';
  const [elegido, setElegido] = useState<IdDestino>('medico');
  const [tocado, setTocado] = useState(false);
  // Recorrido automático por los cuatro lugares, uno a uno. Se detiene en cuanto la persona elige uno,
  // se pausa al pasar el ratón o el foco por el banner y cuando no está a la vista. Sin él con «reducir movimiento».
  const [automatico, setAutomatico] = useState(() => !movimientoReducido());
  const [enPausa, setEnPausa] = useState(false);
  const [aLaVista, setALaVista] = useState(true);
  const [vuelta, setVuelta] = useState(0);
  const seccion = useRef<HTMLElement>(null);
  const corriendo = automatico && !enPausa && aLaVista;

  useEffect(() => {
    if (!corriendo) return;
    const t = setTimeout(() => {
      setElegido((actual) => lugares[(lugares.findIndex((l) => l.id === actual) + 1) % lugares.length].id);
      setTocado(true);
    }, INTERVALO_MS);
    return () => clearTimeout(t);
  }, [corriendo, elegido, vuelta]);

  useEffect(() => {
    if (!automatico || !seccion.current || typeof IntersectionObserver === 'undefined') return;
    const observador = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.35 });
    observador.observe(seccion.current);
    return () => observador.disconnect();
  }, [automatico]);

  const pausar = (pausa: boolean) => {
    setEnPausa(pausa);
    // Al reanudar, el lugar actual vuelve a contar su tiempo completo (y su barra empieza de nuevo).
    if (!pausa) setVuelta((v) => v + 1);
  };
  const elegir = (id: IdDestino) => {
    setAutomatico(false);
    setElegido(id);
    setTocado(true);
  };
  return (
    <section
      ref={seccion}
      onMouseEnter={() => pausar(true)}
      onMouseLeave={() => pausar(false)}
      onFocus={() => pausar(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) pausar(false);
      }}
      aria-labelledby="titular-portada"
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: estrecho ? 24 : 32,
        background: `linear-gradient(135deg, ${colores.tinta} 0%, ${colores.tintaHover} 55%, ${colores.aguaTexto} 120%)`,
        padding: estrecho ? '40px 18px 20px' : dosColumnas ? '64px 56px 40px' : '56px 40px 36px',
        boxShadow: `0 30px 60px -30px rgba(${tonoSombra}, 0.55)`,
      }}>
      <style>{CSS_BANNER}</style>
      <div aria-hidden style={brillo({ ancho: 520, arriba: -200, izquierda: -160, opacidad: 0.4 })} />
      <div aria-hidden style={brillo({ ancho: 480, abajo: -240, derecha: -140, opacidad: 0.35 })} />

      <div
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: dosColumnas ? 'minmax(0, 1fr) minmax(0, 1.05fr)' : '1fr',
          alignItems: 'center',
          gap: dosColumnas ? 48 : 32,
        }}>
        {/* Mensaje */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: dosColumnas ? 'flex-start' : 'center',
            textAlign: alineacion,
            gap: 20,
          }}>
          <span style={etiqueta}>
            <MapPin size={14} color={colores.agua} strokeWidth={2.2} />
            Consultorios en el mapa, con ruta
          </span>

          <h1
            id="titular-portada"
            style={{
              margin: 0,
              fontFamily: fuentes.negrita,
              fontWeight: 'normal',
              fontSize: estrecho ? 42 : dosColumnas ? 60 : 64,
              lineHeight: 1.04,
              letterSpacing: estrecho ? -1 : -2,
              color: colores.sobreTinta,
              textWrap: 'balance',
            }}>
            <Linea palabras={['Llega', 'a', 'tu', 'médico']} inicio={0} />{' '}
            <br />
            <Linea palabras={['sin', 'perderte.']} inicio={4} degradado />
          </h1>

          <p
            style={{
              margin: 0,
              maxWidth: 540,
              fontFamily: fuentes.media,
              fontSize: estrecho ? 17 : 19,
              lineHeight: 1.55,
              color: colores.sobreTintaSuave,
            }}>
            Ubicar un consultorio no debería ser una aventura. Sanu te muestra en el mapa dónde atiende cada profesional de salud y te
            guía con la ruta desde donde estés, en tu teléfono.
          </p>

          <div
            style={{
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              justifyContent: dosColumnas ? 'flex-start' : 'center',
              marginTop: 4,
            }}>
            <BotonPortada texto="Ver profesionales en el mapa" icono={MapPin} variante="acento" compacto onClick={() => router.push('/mapa')} />
            <BotonPortada
              texto={conSesion ? 'Ir a mi cuenta' : 'Soy profesional'}
              icono={conSesion ? UserRound : Stethoscope}
              variante="cristal"
              compacto
              onClick={conSesion ? () => router.push('/buscar') : onProfesionales}
            />
          </div>
        </div>

        {/* Mapa ilustrado */}
        <MapaIlustrado estrecho={estrecho} elegido={elegido} tocado={tocado} anunciar={!automatico} onElegir={elegir} />
      </div>

      {/* Lo que se encuentra en Sanu */}
      <div
        style={{
          position: 'relative',
          marginTop: estrecho ? 28 : 44,
          display: 'grid',
          gridTemplateColumns: estrecho ? '1fr 1fr' : 'repeat(4, 1fr)',
          gap: estrecho ? 10 : 16,
        }}>
        {lugares.map(({ id, icono: Icono, titulo, texto, brillo }) => (
          <button
            key={id}
            type="button"
            className="bp-lugar"
            aria-pressed={id === elegido}
            aria-label={`${titulo}: ${texto}. Ver la ruta en el mapa`}
            onClick={() => elegir(id)}
            style={{ ...tarjetaLugar(estrecho, id === elegido), ['--brillo' as string]: brillo }}>
            <span className="bp-icono-lugar" style={{ ...iconoLugar, ...(estrecho ? { width: 44, height: 44, borderRadius: 14 } : null) }}>
              <Icono size={estrecho ? 21 : 24} color={colores.tinta} strokeWidth={2} />
            </span>
            <span style={{ fontFamily: fuentes.semi, fontSize: 17, color: colores.sobreTinta }}>{titulo}</span>
            <span style={{ fontFamily: fuentes.media, fontSize: 14, lineHeight: 1.4, color: colores.sobreTintaSuave }}>
              {texto}
            </span>
            {automatico && id === elegido ? (
              <span
                key={`${elegido}-${vuelta}`}
                aria-hidden
                className="bp-progreso"
                style={{ animationPlayState: corriendo ? 'running' : 'paused' }}
              />
            ) : null}
          </button>
        ))}
      </div>
    </section>
  );
}

type IdDestino = 'medico' | 'clinica' | 'farmacia' | 'laboratorio';

/** Puntos del mapa (coordenadas del viewBox 560×420) y la ruta por las calles desde tu ubicación. */
const YO = { x: 265, y: 260 };
const destinos: {
  id: IdDestino;
  icono: LucideIcon;
  nombre: string;
  /** «al médico», «a la clínica»…: para «Ruta …» y la etiqueta accesible. */
  hacia: string;
  x: number;
  y: number;
  ruta: string;
  lavado: number;
}[] = [
  { id: 'medico', icono: Stethoscope, nombre: 'Profesional', hacia: 'al profesional', x: 450, y: 110, ruta: 'M265 260 H330 V160 H450 V110', lavado: 0 },
  { id: 'clinica', icono: Hospital, nombre: 'Clínica', hacia: 'a la clínica', x: 80, y: 110, ruta: 'M265 260 H200 V160 H80 V110', lavado: 3 },
  { id: 'farmacia', icono: Pill, nombre: 'Farmacia', hacia: 'a la farmacia', x: 130, y: 350, ruta: 'M265 260 H200 V350 H130', lavado: 1 },
  { id: 'laboratorio', icono: FlaskConical, nombre: 'Diagnóstico', hacia: 'al centro de diagnóstico', x: 500, y: 350, ruta: 'M265 260 H330 V350 H500', lavado: 2 },
];

/**
 * Mapa ilustrado (sin datos reales): tu ubicación y cuatro lugares. Al tocar uno, la ruta se dibuja hasta él.
 * Claro como un mapa de verdad, para que contraste con el fondo oscuro del banner.
 */
function MapaIlustrado({
  estrecho,
  elegido,
  tocado,
  anunciar,
  onElegir,
}: {
  estrecho: boolean;
  elegido: IdDestino;
  tocado: boolean;
  /** Solo se anuncia el destino a lectores de pantalla cuando lo eligió la persona, no en el recorrido automático. */
  anunciar: boolean;
  onElegir: (id: IdDestino) => void;
}) {
  const destino = destinos.find((d) => d.id === elegido) ?? destinos[0];

  const horizontales = [60, 160, 260, 350];
  const verticales = [80, 200, 330, 450];
  const manzanas: [number, number, number, number][] = [];
  const bordesX = [0, ...verticales, 560];
  const bordesY = [0, ...horizontales, 420];
  for (let i = 0; i < bordesX.length - 1; i++) {
    for (let j = 0; j < bordesY.length - 1; j++) {
      manzanas.push([bordesX[i] + 8, bordesY[j] + 8, bordesX[i + 1] - bordesX[i] - 16, bordesY[j + 1] - bordesY[j] - 16]);
    }
  }
  const IconoDestino = destino.icono;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: estrecho ? 520 : 620,
        justifySelf: 'center',
        borderRadius: estrecho ? 20 : 26,
        overflow: 'hidden',
        background: colores.superficie,
        boxShadow: '0 30px 60px -28px rgba(0,0,0,0.55)',
      }}>
      <div style={{ position: 'relative' }}>
        <svg aria-hidden viewBox="0 0 560 420" style={{ display: 'block', width: '100%', height: 'auto' }}>
          <rect width={560} height={420} fill={colores.superficie} />
          {manzanas.map(([x, y, w, h], i) => (
            <rect key={i} x={x} y={y} width={w} height={h} rx={8} fill={colores.superficie2} />
          ))}
          {/* Parque y plaza */}
          <rect x={338} y={168} width={104} height={84} rx={8} fill={lavados[1]} />
          <circle cx={390} cy={210} r={14} fill={colores.superficie} opacity={0.7} />
          <rect x={88} y={268} width={104} height={74} rx={8} fill={lavados[0]} />
          {horizontales.map((y) => (
            <line key={`h${y}`} x1={0} x2={560} y1={y} y2={y} stroke={colores.linea} strokeWidth={12} />
          ))}
          {verticales.map((x) => (
            <line key={`v${x}`} x1={x} x2={x} y1={0} y2={420} stroke={colores.linea} strokeWidth={12} />
          ))}
          {horizontales.map((y) => (
            <line key={`hc${y}`} x1={0} x2={560} y1={y} y2={y} stroke={colores.superficie} strokeWidth={8} />
          ))}
          {verticales.map((x) => (
            <line key={`vc${x}`} x1={x} x2={x} y1={0} y2={420} stroke={colores.superficie} strokeWidth={8} />
          ))}
          {/* Avenida */}
          <path d="M-20 318 C 150 290, 280 210, 580 120" fill="none" stroke={colores.lineaFuerte} strokeWidth={20} opacity={0.55} />
          <path d="M-20 318 C 150 290, 280 210, 580 120" fill="none" stroke={colores.superficie} strokeWidth={14} />

          {/* Ruta hasta el lugar elegido: se vuelve a dibujar cada vez que cambia */}
          <g key={destino.id}>
            <path
              className="bp-ruta"
              d={destino.ruta}
              pathLength={1}
              fill="none"
              stroke={colores.agua}
              strokeOpacity={0.45}
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ animationDelay: tocado ? '0ms' : '700ms' }}
            />
            <path
              className="bp-ruta"
              d={destino.ruta}
              pathLength={1}
              fill="none"
              stroke={colores.aguaTexto}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ animationDelay: tocado ? '0ms' : '700ms' }}
            />
          </g>

          {/* Tu ubicación */}
          <circle className="bp-pulso" cx={YO.x} cy={YO.y} r={26} fill={colores.aguaTexto} fillOpacity={0.18} />
          <circle cx={YO.x} cy={YO.y} r={11} fill={colores.superficie} />
          <circle cx={YO.x} cy={YO.y} r={7} fill={colores.aguaTexto} />
        </svg>

        <div aria-hidden style={{ ...chipMapa, left: `${(YO.x / 560) * 100}%`, top: `${((YO.y - 20) / 420) * 100}%` }}>
          <Navigation size={12} color={colores.aguaTexto} strokeWidth={2.4} />
          Tú estás aquí
        </div>

        {destinos.map((d, i) => {
          const activo = d.id === elegido;
          const Icono = d.icono;
          return (
            <button
              key={d.id}
              type="button"
              className="bp-marcador"
              aria-pressed={activo}
              aria-label={`Ver la ruta ${d.hacia}`}
              onClick={() => onElegir(d.id)}
              style={{
                position: 'absolute',
                left: `${(d.x / 560) * 100}%`,
                top: `${(d.y / 420) * 100}%`,
                transform: 'translate(-50%, -100%)',
                padding: 0,
                border: 0,
                background: 'transparent',
                cursor: 'pointer',
                zIndex: activo ? 2 : 1,
              }}>
              <span className="bp-caer" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', animationDelay: `${1500 + i * 120}ms` }}>
                <span
                  className="bp-cabeza"
                  style={{
                    width: estrecho ? 38 : 44,
                    height: estrecho ? 38 : 44,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: activo ? colores.tinta : lavados[d.lavado],
                    border: `3px solid ${colores.superficie}`,
                    boxShadow: activo ? `0 10px 22px -8px rgba(${tonoSombra},0.7)` : `0 6px 14px -8px rgba(${tonoSombra},0.5)`,
                    transform: activo ? 'scale(1.12)' : undefined,
                  }}>
                  <Icono size={estrecho ? 17 : 20} color={activo ? colores.sobreTinta : colores.tinta} strokeWidth={2.2} />
                </span>
                <span
                  style={{
                    width: 0,
                    height: 0,
                    marginTop: activo ? 2 : -1,
                    borderLeft: '6px solid transparent',
                    borderRight: '6px solid transparent',
                    borderTop: `8px solid ${activo ? colores.tinta : colores.superficie}`,
                  }}
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* Panel inferior, como en una app de mapas */}
      <div
        aria-live={anunciar ? 'polite' : 'off'}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: estrecho ? '12px 14px' : '14px 18px',
          borderTop: `1px solid ${colores.linea}`,
          background: colores.superficie,
        }}>
        <span style={{ ...iconoLugar, width: 38, height: 38, background: colores.tinta }}>
          <IconoDestino size={18} color={colores.sobreTinta} strokeWidth={2} />
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <span style={{ fontFamily: fuentes.semi, fontSize: estrecho ? 15 : 16, color: colores.tinta }}>
            Ruta {destino.hacia}
          </span>
          <span style={{ fontFamily: fuentes.media, fontSize: 13, color: colores.tenue }}>
            Toca otro lugar del mapa para cambiar el destino
          </span>
        </span>
      </div>
    </div>
  );
}

/**
 * Mask Rise en el titular (única animación de texto de la página); además, la ruta se dibuja hasta
 * el lugar elegido y caen los marcadores. Con «reducir movimiento» todo queda quieto y visible.
 */
const CSS_BANNER = `
.mr-mascara { display: inline-block; overflow: hidden; vertical-align: bottom; padding-bottom: 0.14em; margin-bottom: -0.14em; }
.mr-palabra { display: inline-block; animation: mr-subir 760ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes mr-subir { from { transform: translateY(108%); } to { transform: translateY(0); } }
.bp-ruta { stroke-dasharray: 1 2; stroke-dashoffset: 1; animation: bp-trazar 1000ms cubic-bezier(0.65, 0, 0.35, 1) forwards; }
@keyframes bp-trazar { to { stroke-dashoffset: 0; } }
.bp-pulso { transform-box: fill-box; transform-origin: center; animation: bp-pulso 2400ms ease-out infinite; }
@keyframes bp-pulso { 0% { transform: scale(0.5); opacity: 0.9; } 100% { transform: scale(1.6); opacity: 0; } }
.bp-caer { animation: bp-caer 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
@keyframes bp-caer { from { transform: translateY(-14px) scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
.bp-cabeza { transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease; }
.bp-marcador:hover .bp-cabeza { transform: translateY(-2px) scale(1.06); }
.bp-marcador:focus-visible { outline: none; }
.bp-lugar { transition: background-color 200ms ease, border-color 200ms ease, box-shadow 250ms ease, transform 250ms cubic-bezier(0.22, 1, 0.36, 1); }
.bp-lugar[aria-pressed="true"] {
  border-color: var(--brillo) !important;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--brillo) 25%, transparent), 0 24px 40px -22px var(--brillo);
}
.bp-icono-lugar {
  background: linear-gradient(145deg, #FFFFFF, var(--brillo));
  box-shadow: 0 12px 26px -10px var(--brillo), inset 0 -3px 0 rgba(${tonoSombra}, 0.12);
  transition: transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.bp-lugar:hover .bp-icono-lugar { transform: scale(1.06); }
.bp-progreso {
  position: absolute; left: 0; right: 0; bottom: 0; height: 3px;
  background: var(--brillo); transform-origin: left center;
  animation: bp-progreso ${INTERVALO_MS}ms linear both;
}
@keyframes bp-progreso { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.bp-lugar:hover { background-color: rgba(255,255,255,0.11) !important; transform: translateY(-4px); }
.bp-lugar:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.bp-marcador:focus-visible .bp-cabeza { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .mr-palabra, .bp-caer, .bp-pulso { animation: none; }
  .bp-ruta { animation: none; stroke-dashoffset: 0; }
  .bp-cabeza, .bp-lugar { transition: none; }
  .bp-progreso { display: none; }
  .bp-lugar:hover, .bp-lugar:hover .bp-icono-lugar { transform: none; }
}
`;

const PASO_MS = 75;
const RETRASO_MS = 120;

function Linea({ palabras, inicio, degradado }: { palabras: string[]; inicio: number; degradado?: boolean }) {
  return (
    <>
      {palabras.map((p, i) => (
        <span key={i}>
          <span className="mr-mascara">
            <span
              className="mr-palabra"
              style={{
                animationDelay: `${RETRASO_MS + (inicio + i) * PASO_MS}ms`,
                ...(degradado
                  ? {
                      background: `linear-gradient(90deg, ${colores.agua}, ${colores.aguaBorde})`,
                      WebkitBackgroundClip: 'text',
                      backgroundClip: 'text',
                      color: 'transparent',
                    }
                  : null),
              }}>
              {p}
            </span>
          </span>
          {i < palabras.length - 1 ? ' ' : null}
        </span>
      ))}
    </>
  );
}

const etiqueta: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '7px 14px',
  borderRadius: 999,
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.16)',
  color: colores.sobreTintaSuave,
  fontFamily: fuentes.semi,
  fontSize: 13,
  letterSpacing: 0.2,
};

const iconoLugar: React.CSSProperties = {
  width: 52,
  height: 52,
  flexShrink: 0,
  borderRadius: 16,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const tarjetaLugar = (estrecho: boolean, activo: boolean): React.CSSProperties => ({
  position: 'relative',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 10,
  margin: 0,
  padding: estrecho ? 14 : 20,
  borderRadius: 22,
  background: activo ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.14)',
  textAlign: 'left',
  cursor: 'pointer',
  font: 'inherit',
});

const chipMapa: React.CSSProperties = {
  position: 'absolute',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 10px',
  borderRadius: 999,
  background: colores.superficie,
  color: colores.tinta,
  fontFamily: fuentes.semi,
  fontSize: 12,
  whiteSpace: 'nowrap',
  transform: 'translate(-50%, -100%)',
  border: `1px solid ${colores.linea}`,
  boxShadow: `0 8px 20px -12px rgba(${tonoSombra},0.45)`,
  pointerEvents: 'none',
};

function brillo({
  ancho,
  arriba,
  abajo,
  izquierda,
  derecha,
  opacidad,
}: {
  ancho: number;
  arriba?: number;
  abajo?: number;
  izquierda?: number | string;
  derecha?: number | string;
  opacidad: number;
}): React.CSSProperties {
  return {
    position: 'absolute',
    width: ancho,
    height: ancho,
    top: arriba,
    bottom: abajo,
    left: izquierda,
    right: derecha,
    borderRadius: '50%',
    background: colores.agua,
    opacity: opacidad,
    filter: 'blur(90px)',
    pointerEvents: 'none',
  };
}
