import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

/** Agrupa los campos de un formulario. En la app es una vista; en la web, un `<form>` (`formulario.web.tsx`). */
export function Formulario({ children, style }: { id: string; onEnviar: () => void; children: ReactNode; style?: ViewStyle }) {
  return <View style={style}>{children}</View>;
}

/** Envía el formulario desde su botón. */
export const enviarFormulario = (_id: string, onEnviar: () => void) => onEnviar();
