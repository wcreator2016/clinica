import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';

type Variante = 'principal' | 'secundario' | 'acento' | 'cristal';

/**
 * Botones destacados de la portada (solo web). Sobre fondo claro: `principal` (pastilla oscura con
 * borde de luz que gira, destello y flecha que se releva) y `secundario` (clara, borde en degradado,
 * se tiñe desde la izquierda). Sobre fondo oscuro: `acento` (aguamarina con halo que late, destello
 * y flecha) y `cristal` (translúcida, se llena de blanco desde la izquierda). Con movimiento
 * reducido quedan quietos.
 */
export function BotonPortada({
  texto,
  icono: Icono,
  onClick,
  variante = 'principal',
  compacto,
}: {
  texto: string;
  icono: LucideIcon;
  onClick: () => void;
  variante?: Variante;
  /** Más bajo y estrecho, para cuando dos botones tienen que caber en una columna angosta. */
  compacto?: boolean;
}) {
  const conFlecha = variante === 'principal' || variante === 'acento';
  const colorIcono = { principal: colores.tinta, secundario: colores.aguaTexto, acento: colores.agua, cristal: colores.sobreTinta }[variante];
  const colorFlecha = variante === 'acento' ? colores.sobreTinta : colores.tinta;
  return (
    <>
      <style>{CSS_BOTONES}</style>
      <button type="button" className={`bp bp-${variante}${compacto ? ' bp-compacto' : ''}`} onClick={onClick}>
        <span className="bp-fondo" aria-hidden />
        <span className="bp-icono" aria-hidden>
          <Icono className="bp-icono-svg" size={17} color={colorIcono} strokeWidth={2.4} />
        </span>
        <span className="bp-texto">{texto}</span>
        {conFlecha ? (
          <span className="bp-flecha" aria-hidden>
            <ArrowRight className="bp-flecha-1" size={16} color={colorFlecha} strokeWidth={2.6} />
            <ArrowRight className="bp-flecha-2" size={16} color={colorFlecha} strokeWidth={2.6} />
          </span>
        ) : null}
      </button>
    </>
  );
}

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';
const REBOTE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const CSS_BOTONES = `
@property --bp-angulo { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
.bp {
  --bp-vivo: ${colores.agua}; --bp-tono: ${colores.aguaTexto};
  position: relative; isolation: isolate; overflow: hidden; display: inline-flex; align-items: center; gap: 12px;
  min-height: 58px; border-radius: 999px; cursor: pointer; font-family: ${fuentes.semi}; font-size: 16px; white-space: nowrap;
  transition: transform 240ms ${CURVA}, box-shadow 280ms ease, color 260ms ease;
}
.bp:active { transform: scale(0.97); }
.bp:focus-visible { outline: 3px solid var(--bp-vivo); outline-offset: 3px; }
.bp-fondo { position: absolute; inset: 0; z-index: -1; pointer-events: none; }
.bp-icono {
  width: 42px; height: 42px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  transition: transform 460ms ${REBOTE}, background-color 260ms ease;
}
.bp-flecha {
  position: relative; overflow: hidden; width: 42px; height: 42px; flex-shrink: 0; margin-left: 6px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
}
.bp-flecha > * { position: absolute; transition: transform 380ms ${CURVA}; }
.bp-flecha-2 { transform: translateX(-32px); }
/* Destello diagonal que cruza el botón cada pocos segundos. */
.bp-principal .bp-fondo, .bp-acento .bp-fondo {
  transform: translateX(-120%); animation: bp-destello 4.5s ease-in-out 1s infinite;
}
@keyframes bp-destello { 0% { transform: translateX(-120%); } 30%, 100% { transform: translateX(120%); } }

/* Principal (fondo claro): oscuro con borde de luz que gira. */
.bp-principal {
  padding: 0 8px; color: ${colores.sobreTinta}; border: 1.5px solid transparent;
  background:
    linear-gradient(135deg, #183E66, ${colores.tinta} 60%) padding-box,
    conic-gradient(from var(--bp-angulo), var(--bp-vivo), transparent 25%, transparent 50%, var(--bp-vivo) 75%, transparent 90%, var(--bp-vivo)) border-box;
  box-shadow: 0 18px 36px -16px rgba(${tonoSombra},0.75);
  animation: bp-girar 5s linear infinite;
}
@keyframes bp-girar { to { --bp-angulo: 360deg; } }
.bp-principal .bp-fondo { background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, var(--bp-vivo) 40%, transparent) 50%, transparent 65%); }
.bp-principal .bp-icono { background: var(--bp-vivo); box-shadow: 0 8px 18px -8px var(--bp-vivo); }
.bp-principal .bp-flecha { background: ${colores.sobreTinta}; }

/* Secundario (fondo claro): claro con borde en degradado; se tiñe desde la izquierda. */
.bp-secundario {
  padding: 0 24px 0 8px; color: ${colores.tinta}; border: 1.5px solid transparent;
  background:
    linear-gradient(${colores.superficie}, ${colores.superficie}) padding-box,
    linear-gradient(120deg, ${colores.aguaBorde}, color-mix(in srgb, var(--bp-tono) 35%, ${colores.linea}), ${colores.linea}) border-box;
  box-shadow: 0 14px 30px -20px rgba(${tonoSombra},0.45);
}
.bp-secundario .bp-fondo { background: ${colores.aguaSuave}; transform: scaleX(0); transform-origin: left center; transition: transform 460ms ${CURVA}; }
.bp-secundario .bp-icono { background: ${colores.aguaSuave}; }

/* Acento (fondo oscuro): aguamarina luminoso con un halo que late. */
.bp-acento {
  padding: 0 8px; color: ${colores.sobreAgua}; border: 0;
  background: linear-gradient(135deg, color-mix(in srgb, var(--bp-vivo) 75%, #FFFFFF), var(--bp-vivo) 55%, color-mix(in srgb, var(--bp-vivo) 85%, var(--bp-tono)));
  box-shadow: 0 18px 40px -14px color-mix(in srgb, var(--bp-vivo) 80%, transparent);
  animation: bp-halo 2.6s ease-out 0.8s infinite;
}
@keyframes bp-halo {
  0% { box-shadow: 0 18px 40px -14px color-mix(in srgb, var(--bp-vivo) 80%, transparent), 0 0 0 0 color-mix(in srgb, var(--bp-vivo) 55%, transparent); }
  70%, 100% { box-shadow: 0 18px 40px -14px color-mix(in srgb, var(--bp-vivo) 80%, transparent), 0 0 0 12px transparent; }
}
.bp-acento .bp-fondo { background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.65) 50%, transparent 65%); }
.bp-acento .bp-icono { background: ${colores.tinta}; }
.bp-acento .bp-flecha { background: ${colores.tinta}; }

/* Cristal (fondo oscuro): translúcido; se llena de blanco desde la izquierda. */
.bp-cristal {
  padding: 0 24px 0 8px; color: ${colores.sobreTinta}; border: 1px solid rgba(255,255,255,0.28);
  background: rgba(255,255,255,0.08); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  box-shadow: 0 1px 0 rgba(255,255,255,0.14) inset;
}
.bp-cristal .bp-fondo { background: ${colores.superficie}; transform: scaleX(0); transform-origin: left center; transition: transform 460ms ${CURVA}; }
.bp-cristal .bp-icono { background: rgba(255,255,255,0.14); }
.bp-cristal .bp-icono-svg path, .bp-cristal .bp-icono-svg line, .bp-cristal .bp-icono-svg polyline { transition: stroke 260ms ease; }

.bp-compacto { min-height: 52px; gap: 9px; font-size: 15px; }
.bp-compacto .bp-icono, .bp-compacto .bp-flecha { width: 36px; height: 36px; }
.bp-compacto .bp-flecha { margin-left: 2px; }
.bp-compacto.bp-principal, .bp-compacto.bp-acento { padding: 0 7px; }
.bp-compacto.bp-secundario, .bp-compacto.bp-cristal { padding: 0 20px 0 7px; }

@media (hover: hover) {
  .bp:hover { transform: translateY(-2px); }
  .bp:hover .bp-flecha-1 { transform: translateX(32px); }
  .bp:hover .bp-flecha-2 { transform: none; }
  .bp-principal:hover { box-shadow: 0 24px 44px -18px rgba(${tonoSombra},0.8), 0 0 0 5px color-mix(in srgb, var(--bp-vivo) 22%, transparent); }
  .bp-principal:hover .bp-icono, .bp-acento:hover .bp-icono { transform: rotate(-14deg) scale(1.08); }
  .bp-secundario:hover { box-shadow: 0 20px 36px -20px rgba(${tonoSombra},0.5); }
  .bp-secundario:hover .bp-fondo, .bp-cristal:hover .bp-fondo { transform: scaleX(1); }
  .bp-secundario:hover .bp-icono { transform: scale(1.1) rotate(8deg); background-color: ${colores.superficie}; }
  .bp-cristal:hover { color: ${colores.tinta}; border-color: ${colores.superficie}; }
  .bp-cristal:hover .bp-icono { transform: translateX(3px); background-color: ${colores.aguaSuave}; }
  .bp-cristal:hover .bp-icono-svg path, .bp-cristal:hover .bp-icono-svg line, .bp-cristal:hover .bp-icono-svg polyline { stroke: ${colores.tinta}; }
}

@media (prefers-reduced-motion: reduce) {
  .bp, .bp-fondo { animation: none !important; }
  .bp-principal .bp-fondo, .bp-acento .bp-fondo { display: none; }
  .bp, .bp-icono, .bp-flecha > *, .bp-fondo { transition: none !important; }
  .bp:hover, .bp:hover .bp-icono { transform: none !important; }
  .bp:hover .bp-flecha-1 { transform: none; }
  .bp:hover .bp-flecha-2 { transform: translateX(-32px); }
}
`;
