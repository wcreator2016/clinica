import { Redirect } from 'expo-router';

/**
 * Solicitudes ya no es una sección: las citas se confirman al instante y lo que espera respuesta
 * está en la Agenda, en «En espera». Esta ruta queda para que los enlaces y avisos viejos lleguen allí.
 */
export default function Solicitudes() {
  return <Redirect href="/agenda?ver=espera" />;
}
