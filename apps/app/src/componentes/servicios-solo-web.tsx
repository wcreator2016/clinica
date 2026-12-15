import { router } from 'expo-router';
import { Monitor } from 'lucide-react-native';
import { Aviso, Boton, Pantalla } from '@/componentes/base';

/** En el teléfono, de momento, las solicitudes de Traslados y Técnica se piden desde la web. */
export function ServiciosSoloWeb() {
  return (
    <Pantalla>
      <Aviso
        icono={Monitor}
        titulo="Pide traslados y técnicos desde la web"
        texto="Las solicitudes de Sanu Traslados y Sanu Técnica se gestionan en Sanu desde el navegador: allí marcas el lugar en el mapa y comparas los presupuestos. Sanu Traslados es solo para traslados programados o no urgentes: ante una emergencia, llama al 911."
        accion={<Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />}
      />
    </Pantalla>
  );
}
