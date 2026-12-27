import type { ReactNode } from 'react';
import { View } from 'react-native';

/** En la web los campos no cambian: el movimiento es de la app (`movimiento-campo.tsx`). */
export function Sacudible({ children }: { mal: boolean; intento?: number; children: ReactNode }) {
  return <View>{children}</View>;
}

export function BordeFoco(_: { activo: boolean; radio: number }) {
  return null;
}

export function Correcto(_: { visible: boolean; derecha?: number }) {
  return null;
}
