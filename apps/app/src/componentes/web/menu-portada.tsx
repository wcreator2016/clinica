import { router } from 'expo-router';
import { ArrowRight, type LucideIcon, Map, Plus, Search } from 'lucide-react-native';
import { colores, fuentes } from '@/tema/tokens';

export type SeccionPortada = 'como' | 'profesionales' | 'app';

type Enlace = { etiqueta: string; icono?: LucideIcon; ir: () => void };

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
    { etiqueta: 'Buscar médicos', icono: Search, ir: () => router.push('/buscar') },
    { etiqueta: 'Mapa', icono: Map, ir: () => router.push('/mapa') },
  ];
  const secciones: Enlace[] = [
    { etiqueta: 'Cómo funciona', ir: () => onSeccion('como') },
    { etiqueta: 'Para profesionales', ir: () => onSeccion('profesionales') },
    { etiqueta: 'Descargar app', ir: () => onSeccion('app') },
  ];
  // En anchos medios no caben todos: primero se va «Cómo funciona», luego quedan solo buscar y el mapa.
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

        {!estrecho ? (
          <ul style={{ display: 'flex', alignItems: 'center', gap: 4, listStyle: 'none', margin: 0, padding: 0 }}>
            {enlaces.map(({ etiqueta, icono: Icono, ir }, i) => (
              <li key={etiqueta}>
                <button
                  type="button"
                  className={i === 0 ? 'mp-enlace mp-destacado mp-principal' : Icono ? 'mp-enlace mp-destacado' : 'mp-enlace'}
                  onClick={ir}>
                  {Icono ? <Icono size={16} color={colores.aguaTexto} strokeWidth={2.2} /> : null}
                  {etiqueta}
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {conSesion ? (
            <button type="button" className="mp-cta" onClick={() => router.push('/buscar')}>
              Ir a mi cuenta
              <ArrowRight size={16} color={colores.agua} strokeWidth={2.4} />
            </button>
          ) : estrecho ? (
            <>
              <button
                type="button"
                className="mp-icono"
                aria-label="Buscar médicos"
                onClick={() => router.push('/buscar')}>
                <Search size={19} color={colores.tinta} strokeWidth={2.2} />
              </button>
              <button type="button" className="mp-cta" onClick={() => router.push('/entrar')}>
                Entrar
              </button>
            </>
          ) : (
            <>
              <button type="button" className="mp-enlace" onClick={() => router.push('/entrar')}>
                Iniciar sesión
              </button>
              <button
                type="button"
                className="mp-cta"
                onClick={() => router.push({ pathname: '/entrar', params: { modo: 'crear' } })}>
                Crear cuenta
                <ArrowRight size={16} color={colores.agua} strokeWidth={2.4} />
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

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
.mp-marca, .mp-enlace, .mp-cta, .mp-icono {
  display: inline-flex; align-items: center; gap: 8px; border: 0; cursor: pointer; font: inherit; white-space: nowrap;
}
.mp-marca { background: transparent; padding: 0 6px 0 0; gap: 10px; }
.mp-enlace {
  min-height: 44px; padding: 0 14px; border-radius: 999px; background: transparent;
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta2};
  transition: background-color 180ms ease, color 180ms ease;
}
.mp-enlace:hover { background: ${colores.aguaSuave}; color: ${colores.tinta}; }
.mp-destacado { color: ${colores.tinta}; }
.mp-principal { background: ${colores.aguaSuave}; box-shadow: inset 0 0 0 1px ${colores.aguaBorde}; }
.mp-principal:hover { background: ${colores.aguaBorde}; }
.mp-icono {
  width: 44px; height: 44px; justify-content: center; border-radius: 50%; background: ${colores.aguaSuave};
}
.mp-cta {
  min-height: 44px; padding: 0 18px; border-radius: 999px; background: ${colores.tinta};
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.sobreTinta};
  box-shadow: 0 8px 18px -10px ${colores.tinta};
  transition: background-color 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.mp-cta:hover { background: ${colores.tintaHover}; transform: translateY(-1px); }
.mp-cta:active { transform: scale(0.97); }
.mp-marca:focus-visible, .mp-enlace:focus-visible, .mp-cta:focus-visible, .mp-icono:focus-visible {
  outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .mp-barra, .mp-enlace, .mp-cta { transition: none; }
  .mp-cta:hover, .mp-cta:active { transform: none; }
}
`;
