import type { CSSProperties, ReactNode } from 'react';
import type { ViewStyle } from 'react-native';

/**
 * `<form>` de verdad para los formularios compartidos con la app: Enter envía desde cualquier campo y los
 * gestores de contraseñas reconocen el acceso.
 */
export function Formulario({ id, onEnviar, children, style }: { id: string; onEnviar: () => void; children: ReactNode; style?: ViewStyle }) {
  return (
    <form
      id={id}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onEnviar();
      }}
      style={{ display: 'flex', flexDirection: 'column', margin: 0, ...(style as CSSProperties) }}>
      {children}
      {/* El botón visible es de react-native-web y no puede ser de tipo «submit»: este hace que Enter envíe. */}
      <button type="submit" hidden tabIndex={-1} aria-hidden />
    </form>
  );
}

/** Envía el formulario desde su botón, como un envío normal del navegador. */
export const enviarFormulario = (id: string, onEnviar: () => void) => {
  const formulario = document.getElementById(id);
  if (formulario instanceof HTMLFormElement) formulario.requestSubmit();
  else onEnviar();
};
