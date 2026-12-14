import { router } from 'expo-router';
import { Monitor } from 'lucide-react-native';
import { Aviso, Boton, Pantalla } from '@/componentes/base';

/** El panel del negocio, de momento, vive en la web. */
export default function PanelNegocio() {
  return (
    <Pantalla>
      <Aviso
        icono={Monitor}
        titulo="Gestiona tu negocio desde la web"
        texto="Tu ficha, tus sedes y el estado de tu cuenta se gestionan en sanu desde el navegador."
        accion={<Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />}
      />
    </Pantalla>
  );
}
