import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export type TocableProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; escala?: number; vibra?: 'toque' | 'seleccion' };

/** En la web, un botón normal: el movimiento de `tocable.tsx` es de la app. */
export function Tocable({ style, escala: _escala, vibra: _vibra, ...resto }: TocableProps) {
  return <Pressable {...resto} style={({ pressed }) => [style, pressed && { opacity: 0.85 }]} />;
}
