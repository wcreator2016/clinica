import { router, usePathname } from 'expo-router';
import { ArrowRight, Gem, LocateFixed, type LucideIcon, Plus, Route, Search, Smartphone, Sparkles, UserRound } from 'lucide-react-native';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { colorDe } from '@/componentes/web/profesionales/al-entrar';
import { colores, fuentes } from '@/tema/tokens';

export type SeccionPortada = 'como' | 'profesionales' | 'app';

type Enlace = { etiqueta: string; icono: LucideIcon; color: number; ruta?: string; ir: () => void };

/**
 * Menú de la presentación (solo web): una barra flotante con desenfoque que se queda arriba al desplazar.
 * Lleva primero a lo que más se usa (buscar y el mapa, abiertos sin cuenta) y luego a las secciones.
 */
export function MenuPortada({
  ancho,
  desplazado,
  conSesion,
  onSeccion,
}: {
  ancho: number;
  desplazado: boolean;
  conSesion: boolean;
  onSeccion: (s: SeccionPortada) => void;
}) {
  const estrecho = ancho < 768;
  const completo = ancho >= 1180;

  const principales: Enlace[] = [
    { etiqueta: 'Directorio', icono: Search, color: 0, ruta: '/buscar', ir: () => router.push('/buscar') },
    { etiqueta: 'Cerca de mí', icono: LocateFixed, color: 1, ruta: '/mapa', ir: () => router.push('/mapa') },
  ];
  const secciones: Enlace[] = [
    { etiqueta: 'Cómo funciona', icono: Route, color: 2, ir: () => onSeccion('como') },
    { etiqueta: 'Planes', icono: Gem, color: 3, ruta: '/planes', ir: () => router.push('/planes') },
    { etiqueta: 'Descargar app', icono: Smartphone, color: 4, ir: () => onSeccion('app') },
  ];
  // En anchos medios no caben todos: primero se va «Cómo funciona», luego quedan solo el directorio y «Cerca de mí».
  const enlaces = completo ? [...principales, ...secciones] : ancho >= 1024 ? principales.concat(secciones.slice(0, 1)) : principales;

  return (
    <header style={{ padding: estrecho ? '10px 12px 0' : '14px 32px 0', boxSizing: 'border-box', width: '100%' }}>
      <style>{CSS_MENU}</style>
      <nav
        aria-label="Principal"
        className={desplazado ? 'mp-barra mp-flotante' : 'mp-barra'}
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          padding: estrecho ? '8px 8px 8px 10px' : '10px 10px 10px 14px',
          borderRadius: 999,
        }}>
        <button type="button" className="mp-marca" onClick={() => router.push('/')} aria-label="Clinic, inicio">
          <span
            style={{
              width: estrecho ? 38 : 42,
              height: estrecho ? 38 : 42,
              borderRadius: '50%',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: `linear-gradient(140deg, ${colores.tinta}, ${colores.tintaHover})`,
              boxShadow: `0 6px 16px -8px ${colores.tinta}`,
            }}>
            <Plus size={estrecho ? 19 : 21} color={colores.agua} strokeWidth={3} />
          </span>
          <span style={{ fontFamily: fuentes.negrita, fontSize: estrecho ? 21 : 23, color: colores.tinta, letterSpacing: -0.5 }}>
            Clinic
          </span>
        </button>

        {!estrecho ? <Enlaces enlaces={enlaces} /> : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {conSesion ? (
            <BotonCta texto="Ir a mi cuenta" onClick={() => router.push('/buscar')} />
          ) : estrecho ? (
            <>
              <button
                type="button"
                className="mp-icono"
                aria-label="Buscar médicos"
                onClick={() => router.push('/buscar')}>
                <Search size={19} color={colores.tinta} strokeWidth={2.2} />
              </button>
              <BotonCta texto="Entrar" compacto onClick={() => router.push('/entrar')} />
            </>
          ) : (
            <>
              <BotonEntrar onClick={() => router.push('/entrar')} />
              <BotonCta texto="Crear cuenta" onClick={() => router.push({ pathname: '/entrar', params: { modo: 'crear' } })} />
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

/**
 * Los enlaces del menú dentro de una cápsula, con una pastilla blanca que se desliza hasta el enlace
 * bajo el ratón (o con el foco) y descansa en la página actual, o en «Directorio» en la portada.
 * Cada enlace lleva su icono en su color de Océano, que salta al llegar la pastilla.
 */
function Enlaces({ enlaces }: { enlaces: Enlace[] }) {
  const ruta = usePathname();
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const [posiciones, setPosiciones] = useState<{ left: number; width: number }[]>([]);
  const [encima, setEncima] = useState<number | null>(null);
  const activo = Math.max(0, enlaces.findIndex((e) => e.ruta === ruta));
  const destino = encima ?? activo;
  const pastilla = posiciones[destino];

  // Mide cada enlace (y vuelve a medir si cambia su ancho, por ejemplo al cargar la fuente).
  useEffect(() => {
    const medir = () =>
      setPosiciones(botones.current.map((b) => ({ left: b?.offsetLeft ?? 0, width: b?.offsetWidth ?? 0 })));
    medir();
    const observador = new ResizeObserver(medir);
    botones.current.forEach((b) => b && observador.observe(b));
    return () => observador.disconnect();
  }, [enlaces.length]);

  return (
    <ul className="mp-enlaces" onPointerLeave={() => setEncima(null)}>
      {pastilla ? (
        <li
          aria-hidden
          className="mp-pastilla"
          style={{ transform: `translateX(${pastilla.left}px)`, width: pastilla.width, '--mp-tono': colorDe(enlaces[destino].color).tono } as CSSProperties}
        />
      ) : null}
      {enlaces.map(({ etiqueta, icono: Icono, color, ir }, i) => {
        const { fondo, tono } = colorDe(color);
        return (
          <li key={etiqueta}>
            <button
              ref={(b) => {
                botones.current[i] = b;
              }}
              type="button"
              aria-current={i === activo && enlaces[i].ruta === ruta ? 'page' : undefined}
              className={`mp-enlace${i === destino ? ' mp-enlace-activo' : ''}`}
              style={{ '--mp-fondo': fondo, '--mp-tono': tono } as CSSProperties}
              onPointerEnter={() => setEncima(i)}
              onFocus={() => setEncima(i)}
              onBlur={() => setEncima(null)}
              onClick={ir}>
              <span className="mp-enlace-icono">
                <Icono size={15} color={tono} strokeWidth={2.3} />
              </span>
              {etiqueta}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** «Iniciar sesión»: un avatar que salta y un subrayado en degradado que se dibuja al pasar el ratón. */
export function BotonEntrar({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="mp-entrar" onClick={onClick}>
      <span className="mp-entrar-icono" aria-hidden>
        <UserRound size={16} color={colores.aguaTexto} strokeWidth={2.4} />
      </span>
      <span className="mp-entrar-texto">Iniciar sesión</span>
    </button>
  );
}

/**
 * El botón más llamativo de la web: un degradado vivo (azul, violeta y verde de Océano) que fluye
 * despacio, un destello que lo cruza, un halo que late y una flecha que se releva al pasar el ratón.
 */
export function BotonCta({
  texto,
  onClick,
  compacto,
  icono: Icono = Sparkles,
}: {
  texto: string;
  onClick: () => void;
  compacto?: boolean;
  icono?: LucideIcon;
}) {
  return (
    <button type="button" className={`mp-cta${compacto ? ' mp-cta-compacto' : ''}`} onClick={onClick}>
      <span className="mp-cta-brillo" aria-hidden />
      {!compacto ? (
        <span className="mp-cta-chispa" aria-hidden>
          <Icono size={15} color={colores.tinta} strokeWidth={2.4} />
        </span>
      ) : null}
      <span className="mp-cta-texto">{texto}</span>
      <span className="mp-cta-flecha" aria-hidden>
        <ArrowRight className="mp-cta-flecha-1" size={15} color={colores.sobreTinta} strokeWidth={2.6} />
        <ArrowRight className="mp-cta-flecha-2" size={15} color={colores.sobreTinta} strokeWidth={2.6} />
      </span>
    </button>
  );
}

/** Estilos de «Crear cuenta» e «Iniciar sesión»; también los usa la cabecera de las páginas internas. */
export const CSS_BOTONES_MENU = `
.mp-cta {
  display: inline-flex; align-items: center; border: 0; cursor: pointer; font: inherit; white-space: nowrap;
}
/* «Crear cuenta» (y «Reservar cita»): degradado vivo que fluye, destello, halo que late y flecha que se releva. */
.mp-cta {
  position: relative; isolation: isolate; overflow: hidden; min-height: 48px; padding: 0 5px 0 6px; gap: 9px; border-radius: 999px;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta};
  background: linear-gradient(110deg, #8EC5FF, #B9A2FF 30%, #6FD3A0 55%, #8EC5FF 80%, #B9A2FF) 0 0 / 300% 100%;
  box-shadow: 0 10px 24px -10px rgba(100,71,192,0.55), inset 0 1px 0 rgba(255,255,255,0.6);
  animation: mp-fluir 7s linear infinite, mp-halo 2.8s ease-out 1s infinite;
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes mp-fluir { to { background-position: 150% 0; } }
@keyframes mp-halo {
  0% { box-shadow: 0 10px 24px -10px rgba(100,71,192,0.55), inset 0 1px 0 rgba(255,255,255,0.6), 0 0 0 0 rgba(185,162,255,0.55); }
  70%, 100% { box-shadow: 0 10px 24px -10px rgba(100,71,192,0.55), inset 0 1px 0 rgba(255,255,255,0.6), 0 0 0 10px rgba(185,162,255,0); }
}
.mp-cta-brillo {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.75) 50%, transparent 65%);
  transform: translateX(-120%); animation: mp-destello 4s ease-in-out 1.5s infinite;
}
@keyframes mp-destello { 0% { transform: translateX(-120%); } 28%, 100% { transform: translateX(120%); } }
.mp-cta-chispa {
  width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,0.55); animation: mp-chispa 2.8s ease-in-out infinite;
}
@keyframes mp-chispa { 0%, 100% { transform: rotate(0) scale(1); } 50% { transform: rotate(18deg) scale(1.1); } }
.mp-cta-texto { padding: 0 2px; }
.mp-cta-flecha {
  position: relative; overflow: hidden; width: 38px; height: 38px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: ${colores.tinta}; box-shadow: 0 4px 10px -4px rgba(14,42,71,0.6);
}
.mp-cta-flecha > * { position: absolute; transition: transform 380ms cubic-bezier(0.22, 1, 0.36, 1); }
.mp-cta-flecha-2 { transform: translateX(-30px); }
.mp-cta:hover { transform: translateY(-2px) scale(1.02); }
.mp-cta:hover .mp-cta-flecha-1 { transform: translateX(30px); }
.mp-cta:hover .mp-cta-flecha-2 { transform: none; }
.mp-cta:active { transform: scale(0.97); }
.mp-cta-compacto { min-height: 44px; padding: 0 4px 0 16px; }
.mp-cta-compacto .mp-cta-flecha { width: 36px; height: 36px; }

/* «Iniciar sesión»: un avatar que salta y un subrayado que se dibuja al pasar el ratón. */
.mp-entrar {
  display: inline-flex; align-items: center; gap: 9px; min-height: 48px; padding: 0 14px 0 6px; border: 0; border-radius: 999px; cursor: pointer;
  background: transparent; font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; white-space: nowrap;
  transition: background-color 200ms ease;
}
.mp-entrar-icono {
  width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: ${colores.aguaSuave}; box-shadow: inset 0 0 0 1px ${colores.aguaBorde};
  transition: transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 200ms ease;
}
.mp-entrar-texto {
  background: linear-gradient(90deg, #8EC5FF, #B9A2FF) 0 100% / 0% 2px no-repeat; padding-bottom: 2px;
  transition: background-size 380ms cubic-bezier(0.22, 1, 0.36, 1);
}
.mp-entrar:hover { background: ${colores.superficie2}; }
.mp-entrar:hover .mp-entrar-icono { transform: translateY(-3px) rotate(-8deg); background-color: ${colores.superficie}; }
.mp-entrar:hover .mp-entrar-texto { background-size: 100% 2px; }
.mp-entrar:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.mp-cta:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .mp-cta, .mp-entrar, .mp-entrar-icono, .mp-entrar-texto, .mp-cta-flecha > * { transition: none; }
  .mp-cta, .mp-cta-brillo, .mp-cta-chispa { animation: none; }
  .mp-cta-brillo { display: none; }
  .mp-cta:hover, .mp-cta:active, .mp-entrar:hover .mp-entrar-icono { transform: none; }
  .mp-cta:hover .mp-cta-flecha-1 { transform: none; }
  .mp-cta:hover .mp-cta-flecha-2 { transform: translateX(-30px); }
}
`;

const CSS_MENU = `
.mp-barra {
  background: color-mix(in srgb, ${colores.superficie} 78%, transparent);
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
  backdrop-filter: blur(16px) saturate(1.4);
  border: 1px solid color-mix(in srgb, ${colores.linea} 80%, transparent);
  box-shadow: 0 10px 30px -22px rgba(14, 42, 71, 0.45);
  transition: box-shadow 260ms ease, background-color 260ms ease, border-color 260ms ease;
}
.mp-flotante {
  background: color-mix(in srgb, ${colores.superficie} 90%, transparent);
  border-color: ${colores.linea};
  box-shadow: 0 18px 40px -20px rgba(14, 42, 71, 0.4);
}
.mp-marca, .mp-enlace, .mp-icono {
  display: inline-flex; align-items: center; gap: 8px; border: 0; cursor: pointer; font: inherit; white-space: nowrap;
}
.mp-marca { background: transparent; padding: 0 6px 0 0; gap: 10px; }
/* Enlaces: cápsula con una pastilla blanca que se desliza bajo el ratón. */
.mp-enlaces {
  position: relative; display: flex; align-items: center; gap: 2px; list-style: none; margin: 0; padding: 4px;
  border-radius: 999px; background: color-mix(in srgb, ${colores.superficie2} 70%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, ${colores.linea} 70%, transparent);
}
.mp-pastilla {
  position: absolute; left: 0; top: 4px; bottom: 4px; border-radius: 999px; pointer-events: none;
  background: ${colores.superficie};
  box-shadow: 0 6px 16px -8px rgba(14,42,71,0.35), inset 0 0 0 1px color-mix(in srgb, var(--mp-tono) 22%, transparent), inset 0 -2px 0 color-mix(in srgb, var(--mp-tono) 55%, transparent);
  transition: transform 460ms cubic-bezier(0.34, 1.3, 0.64, 1), width 460ms cubic-bezier(0.34, 1.3, 0.64, 1), box-shadow 300ms ease;
}
.mp-enlace {
  position: relative; z-index: 1; min-height: 40px; padding: 0 14px 0 6px; border-radius: 999px; background: transparent; gap: 7px;
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta2};
  transition: color 200ms ease;
}
.mp-enlace-icono {
  width: 28px; height: 28px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: transparent; transition: background-color 260ms ease, transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.mp-enlace-activo { color: ${colores.tinta}; }
.mp-enlace-activo .mp-enlace-icono { background: var(--mp-fondo); transform: rotate(-10deg) scale(1.06); }
.mp-icono {
  width: 44px; height: 44px; justify-content: center; border-radius: 50%; background: ${colores.aguaSuave};
}
.mp-marca:focus-visible, .mp-enlace:focus-visible, .mp-icono:focus-visible {
  outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .mp-barra, .mp-enlace, .mp-enlace-icono, .mp-pastilla { transition: none; }
  .mp-enlace-activo .mp-enlace-icono { transform: none; }
}
` + CSS_BOTONES_MENU;
