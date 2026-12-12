import { router } from 'expo-router';
import { Monitor } from 'lucide-react-native';
import { Aviso, Boton, Pantalla } from '@/componentes/base';

/** En el teléfono, el registro de profesionales se hace desde la web (subir el documento y el mapa piden pantalla grande). */
export default function RegistroProfesional() {
  return (
    <Pantalla>
      <Aviso
        icono={Monitor}
        titulo="Regístrate desde la web"
        texto="El registro de profesionales se hace en sanu desde el navegador: allí subes tu documento y marcas tus consultorios en el mapa. Después podrás usar la app con tu cuenta."
        accion={<Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />}
      />
    </Pantalla>
  );
}
