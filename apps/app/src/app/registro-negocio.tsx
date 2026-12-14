import { router } from 'expo-router';
import { Monitor } from 'lucide-react-native';
import { Aviso, Boton, Pantalla } from '@/componentes/base';

/** En el teléfono, el registro de negocios se hace desde la web (el documento y el mapa piden pantalla grande). */
export default function RegistroNegocio() {
  return (
    <Pantalla>
      <Aviso
        icono={Monitor}
        titulo="Registra tu negocio desde la web"
        texto="El registro de clínicas, farmacias y laboratorios se hace en sanu desde el navegador: allí subes tu RIF y marcas tu local en el mapa."
        accion={<Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />}
      />
    </Pantalla>
  );
}
