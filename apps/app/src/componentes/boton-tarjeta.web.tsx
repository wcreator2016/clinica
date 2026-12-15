import type { LucideIcon } from 'lucide-react-native';
import { useInsertionEffect } from 'react';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';

/**
 * Botón de las tarjetas del directorio (web): médicos, clínicas, farmacias, laboratorios y centros de imagen.
 * Oscuro (la acción principal) o `claro` (la secundaria). Como se repite en toda la rejilla, en
 * reposo está quieto; al pasar por la tarjeta (`activo`) o por el propio botón se enciende el borde
 * de luz que gira, lo cruza un destello, se eleva y el icono da un salto, como los botones principales.
 * El icono dice qué pasará (reservar, ver la clínica, llegar…). Sin `onPress` es solo visual (la
 * tarjeta entera es el enlace); con `onPress` es un botón de verdad.
 */
export function BotonTarjeta({
  texto,
  claro,
  activo,
  icono: Icono,
  lleno,
  onPress,
}: {
  texto: string;
  claro?: boolean;
  activo?: boolean;
  /** Lo que hará el botón: un calendario para reservar, un edificio para ver la clínica… */
  icono: LucideIcon;
  /** Se reparte el ancho con otro botón al lado. */
  lleno?: boolean;
  onPress?: () => void;
}) {
  useEstilos();
  const clase = `bt${claro ? ' bt-claro' : ''}${activo ? ' bt-activo' : ''}${lleno ? ' bt-lleno' : ''}`;
  const colorFlecha = claro ? colores.sobreTinta : colores.sobreAgua;
  const contenido = (
    <>
      <span className="bt-brillo" />
      <span className="bt-texto">{texto}</span>
      <span className="bt-flecha">
        <Icono className="bt-flecha-icono" size={16} color={colorFlecha} strokeWidth={2.3} />
      </span>
    </>
  );
  return onPress ? (
    <button
      type="button"
      className={`${clase} bt-boton`}
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}>
      {contenido}
    </button>
  ) : (
    <span className={clase} aria-hidden>
      {contenido}
    </span>
  );
}

/** Los estilos se ponen una sola vez en la página, aunque haya cien tarjetas. */
function useEstilos() {
  useInsertionEffect(() => {
    if (document.getElementById('estilos-boton-tarjeta')) return;
    const estilo = document.createElement('style');
    estilo.id = 'estilos-boton-tarjeta';
    estilo.textContent = CSS_BOTON_TARJETA;
    document.head.appendChild(estilo);
  }, []);
}

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

const ENCENDIDO = `
  transform: translateY(-2px);
  background:
    linear-gradient(135deg, #183E66, ${colores.tinta} 60%) padding-box,
    conic-gradient(from var(--bt-angulo), ${colores.agua}, transparent 25%, transparent 50%, ${colores.agua} 75%, transparent 90%, ${colores.agua}) border-box;
  box-shadow: 0 18px 32px -16px rgba(${tonoSombra},0.8), 0 0 0 4px color-mix(in srgb, ${colores.agua} 22%, transparent);
  animation: bt-girar 2.6s linear infinite;
`;
const ENCENDIDO_CLARO = `
  transform: translateY(-2px);
  background: linear-gradient(${colores.aguaSuave}, ${colores.aguaSuave}) padding-box, linear-gradient(120deg, ${colores.aguaBorde}, ${colores.tinta}) border-box;
  box-shadow: 0 16px 28px -16px rgba(${tonoSombra},0.55);
  animation: none;
`;
const RELEVO = (s: string) => `
${s} .bt-flecha { transform: scale(1.08); }
${s} .bt-flecha-icono { animation: bt-salto 620ms cubic-bezier(0.34, 1.56, 0.64, 1); }
${s} .bt-brillo { animation: bt-destello 1.1s ease-out; }
`;

const CSS_BOTON_TARJETA = `
@property --bt-angulo { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
.bt {
  position: relative; isolation: isolate; overflow: hidden; flex-shrink: 0; box-sizing: border-box;
  display: inline-flex; align-items: center; gap: 8px; min-height: 46px; padding: 0 5px 0 15px;
  border-radius: 999px; border: 1.5px solid transparent; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 16px; color: ${colores.sobreTinta}; white-space: nowrap;
  background:
    linear-gradient(135deg, #183E66, ${colores.tinta} 60%) padding-box,
    linear-gradient(${colores.tinta}, ${colores.tinta}) border-box;
  box-shadow: 0 12px 24px -14px rgba(${tonoSombra},0.7);
  transition: transform 260ms ${CURVA}, box-shadow 300ms ease;
}
.bt-boton { font: inherit; font-family: ${fuentes.semi}; font-size: 16px; }
.bt-boton:active { transform: scale(0.97); }
.bt-boton:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.bt-texto { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.bt-brillo {
  position: absolute; inset: 0; z-index: -1; pointer-events: none; transform: translateX(-120%);
  background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, ${colores.agua} 45%, transparent) 50%, transparent 65%);
}
.bt-flecha {
  position: relative; overflow: hidden; width: 34px; height: 34px; flex-shrink: 0; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center; background: ${colores.agua};
  transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes bt-salto {
  0% { transform: none; }
  35% { transform: translateY(-3px) rotate(-14deg) scale(1.15); }
  65% { transform: translateY(1px) rotate(6deg) scale(0.98); }
  100% { transform: none; }
}
@keyframes bt-girar { to { --bt-angulo: 360deg; } }
@keyframes bt-destello { to { transform: translateX(120%); } }

/* Claro (acción secundaria): blanco con borde fino y la flecha en oscuro. */
.bt-claro {
  color: ${colores.tinta};
  background: linear-gradient(${colores.superficie}, ${colores.superficie}) padding-box, linear-gradient(${colores.linea}, ${colores.linea}) border-box;
  box-shadow: 0 10px 20px -16px rgba(${tonoSombra},0.5);
}
.bt-claro .bt-flecha { background: ${colores.tinta}; }
.bt-claro .bt-brillo { display: none; }

/* Dos botones lado a lado: cada uno parte del ancho de su texto (nunca se corta) y se reparten
   lo que sobra; si no caben, el contenedor los apila. */
.bt-lleno { flex: 1 0 auto; justify-content: space-between; gap: 6px; padding: 0 4px 0 13px; font-size: 15px; }
.bt-lleno .bt-flecha { width: 32px; height: 32px; }

/* Encendido: al pasar por la tarjeta o por el propio botón. */
.bt-activo { ${ENCENDIDO} }
.bt-claro.bt-activo { ${ENCENDIDO_CLARO} }
${RELEVO('.bt-activo')}
@media (hover: hover) {
  .bt-boton:hover { ${ENCENDIDO} }
  .bt-claro.bt-boton:hover { ${ENCENDIDO_CLARO} }
  ${RELEVO('.bt-boton:hover')}
}

@media (prefers-reduced-motion: reduce) {
  .bt, .bt-flecha { transition: none; }
  .bt, .bt-brillo, .bt-flecha-icono { animation: none !important; }
  .bt-activo, .bt-boton:hover, .bt .bt-flecha { transform: none !important; }
}
`;
