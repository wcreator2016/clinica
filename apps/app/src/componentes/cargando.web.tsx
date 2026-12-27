import { ActivityIndicator, View } from 'react-native';
import { colores, espacios } from '@/tema/tokens';

export function Cargando() {
  return (
    <View style={{ paddingVertical: espacios.xl, alignItems: 'center' }}>
      <ActivityIndicator color={colores.tinta} accessibilityLabel="Cargando" />
    </View>
  );
}
