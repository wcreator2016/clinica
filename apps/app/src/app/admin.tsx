import { Monitor } from 'lucide-react-native';
import { Aviso, Pantalla } from '@/componentes/base';

/** El panel del equipo de Sanu solo está en la web. */
export default function Admin() {
  return (
    <Pantalla>
      <Aviso icono={Monitor} titulo="Abre el panel en la web" texto="La revisión de registros de profesionales se hace desde el navegador." />
    </Pantalla>
  );
}
