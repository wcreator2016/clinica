import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import { colores } from '@/tema/tokens';

/** Nombre de la app, en un solo sitio. */
export const NOMBRE_APP = 'Sanu';

/**
 * Símbolo de Sanu: un pin de mapa con una cruz, apoyado sobre su punto de ubicación (variante F,
 * «Aquí estás»). `clara` para fondos claros (pin azul tinta, cruz blanca); `oscura` para fondos
 * oscuros (pin blanco, cruz azul tinta); `sobreAzul`, para la cabecera de la app. La sombra aguamarina es igual en las dos.
 */
export function MarcaSanu({ tamano = 32, variante = 'clara' }: { tamano?: number; variante?: 'clara' | 'oscura' | 'sobreAzul' }) {
  const pin = variante === 'clara' ? colores.tinta : '#FFFFFF';
  const cruz = variante === 'clara' ? colores.sobreTinta : variante === 'sobreAzul' ? '#1A45FF' : colores.tinta;
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 64 64" aria-hidden>
      <Ellipse cx={32} cy={58} rx={13} ry={4} fill={variante === 'sobreAzul' ? '#9FE0FF' : colores.agua} />
      <Path d="M32 2C20.4 2 11.5 10.8 11.5 22 11.5 36.5 32 54.5 32 54.5S52.5 36.5 52.5 22C52.5 10.8 43.6 2 32 2z" fill={pin} />
      <Rect x={28.5} y={11.5} width={7} height={21} rx={2.5} fill={cruz} />
      <Rect x={21.5} y={18.5} width={21} height={7} rx={2.5} fill={cruz} />
    </Svg>
  );
}
