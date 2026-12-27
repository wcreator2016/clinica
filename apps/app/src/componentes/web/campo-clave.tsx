import { Eye, EyeOff } from 'lucide-react-native';
import { type ComponentProps, useState } from 'react';
import { colores } from '@/tema/tokens';

/** Contraseña con el botón del ojo para verla (formularios de registro de la web, clases `rp-`). */
export function CampoClaveWeb(props: Omit<ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false);
  const Icono = visible ? EyeOff : Eye;
  return (
    <span className="rp-clave">
      <input {...props} type={visible ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} />
      <button type="button" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setVisible((v) => !v)}>
        <Icono size={20} color={colores.tinta2} strokeWidth={2} />
      </button>
    </span>
  );
}
