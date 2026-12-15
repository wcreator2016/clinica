import type { LucideIcon } from 'lucide-react-native';
import { type KeyboardEvent, useRef } from 'react';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';

export type ChipTipo<T> = { valor: T; texto: string; icono: LucideIcon; color: string; cuantos: number | null };

/**
 * Botones para filtrar por tipo de lugar (solo web): cada uno con su icono en un círculo de su color
 * y la cifra en una pastilla. El elegido se vuelve oscuro con un aro de luz; al pasar, se eleva y el
 * icono se inclina. Es un grupo de opciones: las flechas mueven entre ellas.
 */
export function ChipsTipo<T>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
}: {
  opciones: ChipTipo<T>[];
  valor: T;
  onCambiar: (v: T) => void;
  etiqueta: string;
}) {
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const elegido = Math.max(
    0,
    opciones.findIndex((o) => o.valor === valor),
  );

  const teclas = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = opciones.length;
    const destino =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? (i + 1) % n
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (destino === null) return;
    e.preventDefault();
    onCambiar(opciones[destino].valor);
    botones.current[destino]?.focus();
  };

  return (
    <div className="ct" role="radiogroup" aria-label={etiqueta}>
      <style>{CSS_CHIPS}</style>
      {opciones.map((o, i) => {
        const activo = i === elegido;
        const Icono = o.icono;
        return (
          <button
            key={o.texto}
            ref={(el) => {
              botones.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={activo}
            tabIndex={activo ? 0 : -1}
            className={activo ? 'ct-chip ct-activo' : 'ct-chip'}
            style={{ ['--ct-color' as string]: o.color }}
            onClick={() => onCambiar(o.valor)}
            onKeyDown={(e) => teclas(e, i)}>
            <span className="ct-icono" aria-hidden>
              <Icono size={15} color={o.color} strokeWidth={2.2} />
            </span>
            <span className="ct-texto">{o.texto}</span>
            {o.cuantos !== null ? <span className="ct-cifra">{o.cuantos}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

const CSS_CHIPS = `
.ct { display: flex; flex-wrap: wrap; gap: 7px; }
.ct-chip {
  display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 5px 0 4px; box-sizing: border-box;
  border-radius: 999px; border: 1.5px solid ${colores.linea}; background: ${colores.superficie}; cursor: pointer;
  font: inherit; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; white-space: nowrap;
  box-shadow: 0 6px 14px -12px rgba(${tonoSombra},0.5);
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms ease, box-shadow 240ms ease, background-color 200ms ease;
}
.ct-icono {
  width: 28px; height: 28px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  background: color-mix(in srgb, var(--ct-color) 13%, ${colores.superficie});
  transition: transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 200ms ease;
}
.ct-cifra {
  min-width: 24px; height: 22px; padding: 0 6px; box-sizing: border-box; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center;
  background: ${colores.superficie2}; color: ${colores.tinta2}; font-family: ${fuentes.semi}; font-size: 12px;
  font-variant-numeric: tabular-nums;
}
@media (hover: hover) {
  .ct-chip:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--ct-color) 45%, ${colores.linea}); box-shadow: 0 14px 22px -16px rgba(${tonoSombra},0.55); }
  .ct-chip:hover .ct-icono { transform: rotate(-10deg) scale(1.08); }
}
.ct-chip:active { transform: scale(0.97); }
.ct-chip:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px; }
.ct-activo, .ct-activo:hover {
  color: ${colores.sobreTinta}; border-color: ${colores.tinta};
  background: linear-gradient(135deg, #183E66, ${colores.tinta} 60%);
  box-shadow: 0 14px 26px -14px rgba(${tonoSombra},0.75), 0 0 0 3px color-mix(in srgb, ${colores.agua} 28%, transparent);
}
.ct-activo .ct-icono { background: ${colores.agua}; }
.ct-activo .ct-icono svg { stroke: ${colores.sobreAgua}; }
.ct-activo .ct-cifra { background: color-mix(in srgb, ${colores.agua} 22%, transparent); color: ${colores.aguaBorde}; }
@media (prefers-reduced-motion: reduce) {
  .ct-chip, .ct-icono { transition: none; }
  .ct-chip:hover, .ct-chip:active, .ct-chip:hover .ct-icono { transform: none; }
}
`;
