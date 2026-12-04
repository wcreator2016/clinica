import { router } from 'expo-router';
import { ArrowRight, Building2, FlaskConical, type LucideIcon, Pill, Search, Stethoscope } from 'lucide-react-native';
import { colores, fuentes } from '@/tema/tokens';
import { Boton } from '../base';

const lugares: { icono: LucideIcon; titulo: string; texto: string }[] = [
  { icono: Stethoscope, titulo: 'Médicos', texto: 'Por especialidad, nombre o ciudad' },
  { icono: Building2, titulo: 'Clínicas', texto: 'Con sus sedes y sus médicos' },
  { icono: Pill, titulo: 'Farmacias', texto: 'Dirección, horario y ruta' },
  { icono: FlaskConical, titulo: 'Laboratorios', texto: 'Su ficha y cómo llegar' },
];

/**
 * Banner principal de la presentación (solo web): fondo marino con brillos celestes, una línea de pulso
 * y el titular (animación Mask Rise) con la segunda línea en degradado. Usa la paleta vigente, así cambia con ella.
 */
export function BannerPortada({ estrecho, conSesion, onProfesionales }: { estrecho: boolean; conSesion: boolean; onProfesionales: () => void }) {
  return (
    <section
      aria-labelledby="titular-portada"
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: estrecho ? 24 : 32,
        background: `linear-gradient(135deg, ${colores.tinta} 0%, ${colores.tintaHover} 55%, ${colores.aguaTexto} 120%)`,
        padding: estrecho ? '76px 20px 24px' : '128px 48px 40px',
        boxShadow: '0 30px 60px -30px rgba(14, 42, 71, 0.55)',
      }}>
      {/* Brillos difuminados */}
      <div aria-hidden style={brillo({ ancho: 520, arriba: -180, izquierda: -140, opacidad: 0.45 })} />
      <div aria-hidden style={brillo({ ancho: 460, abajo: -220, derecha: -120, opacidad: 0.35 })} />
      <div aria-hidden style={brillo({ ancho: 280, arriba: 40, derecha: '22%', opacidad: 0.18 })} />

      {/* Línea de pulso */}
      <svg
        aria-hidden
        viewBox="0 0 1200 160"
        preserveAspectRatio="none"
        style={{ position: 'absolute', left: 0, right: 0, top: estrecho ? 8 : 18, width: '100%', height: estrecho ? 64 : 104, opacity: 0.55 }}>
        <defs>
          <linearGradient id="pulso" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor={colores.agua} stopOpacity="0" />
            <stop offset="0.35" stopColor={colores.agua} stopOpacity="0.9" />
            <stop offset="0.7" stopColor={colores.agua} stopOpacity="0.9" />
            <stop offset="1" stopColor={colores.agua} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 100 H330 L352 100 L366 70 L382 128 L404 18 L426 142 L446 92 L462 100 H760 L780 100 L792 80 L806 118 L824 46 L842 126 L858 96 L872 100 H1200"
          fill="none"
          stroke="url(#pulso)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>

      <style>{CSS_MASK_RISE}</style>
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 22 }}>
        <h1
          id="titular-portada"
          style={{
            margin: 0,
            fontFamily: fuentes.negrita,
            fontWeight: 'normal',
            fontSize: estrecho ? 42 : 76,
            lineHeight: 1.04,
            letterSpacing: estrecho ? -1 : -2.2,
            color: colores.sobreTinta,
            maxWidth: 900,
            textWrap: 'balance',
          }}>
          <Linea palabras={['Tu', 'salud,', 'sin', 'vueltas']} inicio={0} />{' '}
          <br />
          <Linea palabras={['y', 'cerca', 'de', 'ti.']} inicio={4} degradado />
        </h1>

        <p
          style={{
            margin: 0,
            maxWidth: 620,
            fontFamily: fuentes.media,
            fontSize: estrecho ? 17 : 20,
            lineHeight: 1.5,
            color: colores.sobreTintaSuave,
          }}>
          Médicos, clínicas, farmacias y laboratorios en un solo lugar. Reserva tu hora en línea y llega con la ruta en
          tu teléfono.
        </p>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
          <Boton titulo="Buscar médico" icono={Search} variante="acento" onPress={() => router.push('/buscar')} />
          <Boton
            titulo={conSesion ? 'Ir a mi cuenta' : 'Soy profesional'}
            icono={ArrowRight}
            variante="secundario"
            onPress={conSesion ? () => router.push('/perfil') : onProfesionales}
          />
        </div>
      </div>

      {/* Lo que se encuentra en Clinic */}
      <div
        style={{
          position: 'relative',
          marginTop: estrecho ? 40 : 72,
          display: 'grid',
          gridTemplateColumns: estrecho ? '1fr 1fr' : 'repeat(4, 1fr)',
          gap: estrecho ? 10 : 16,
        }}>
        {lugares.map(({ icono: Icono, titulo, texto }) => (
          <div
            key={titulo}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: estrecho ? 14 : 20,
              borderRadius: 20,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              textAlign: 'left',
            }}>
            <span
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: colores.agua,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icono size={20} color={colores.tinta} strokeWidth={2} />
            </span>
            <span style={{ fontFamily: fuentes.semi, fontSize: 17, color: colores.sobreTinta }}>{titulo}</span>
            <span style={{ fontFamily: fuentes.media, fontSize: 14, lineHeight: 1.4, color: colores.sobreTintaSuave }}>
              {texto}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Mask Rise: cada palabra sube desde detrás de su máscara, una tras otra. Es la única animación de texto
 * de la página. Con «reducir movimiento» activado en el sistema, el titular aparece quieto.
 */
const CSS_MASK_RISE = `
.mr-mascara { display: inline-block; overflow: hidden; vertical-align: bottom; padding-bottom: 0.14em; margin-bottom: -0.14em; }
.mr-palabra { display: inline-block; animation: mr-subir 760ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes mr-subir { from { transform: translateY(108%); } to { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .mr-palabra { animation: none; } }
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
