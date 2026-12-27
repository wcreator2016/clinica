import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { crearEstilos } from '@/tema/estilos';
import { colores, sobreRelleno } from '@/tema/tokens';
import { Boton, Texto } from './base';

/**
 * Botón de las tarjetas del directorio en la app móvil: el de siempre, sin animación.
 * En la web, `boton-tarjeta.web.tsx`.
 */
export function BotonTarjeta({
  texto,
  claro,
  icono: Icono,
  lleno,
  onPress,
}: {
  texto: string;
  claro?: boolean;
  activo?: boolean;
  icono: LucideIcon;
  lleno?: boolean;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Boton
        titulo={texto}
        variante={claro ? 'secundario' : undefined}
        icono={Icono}
        compacto
        style={lleno ? { flex: 1, paddingHorizontal: 8 } : undefined}
        onPress={onPress}
      />
    );
  }
  return (
    <View style={estilos.boton} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Texto variante="encabezado" color={sobreRelleno} style={{ fontSize: 16 }}>
        {texto}
      </Texto>
      <Icono size={16} color={sobreRelleno} strokeWidth={2.2} />
    </View>
  );
}

const estilos = crearEstilos(() => ({
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: colores.relleno,
  },
}));
