import { Redirect } from 'expo-router';
import { useState } from 'react';

/**
 * Solicitudes ya no es una sección: las citas se confirman al instante y lo que espera respuesta
 * está en la Agenda, en «En espera». Esta ruta queda para que los enlaces y avisos viejos lleguen allí.
 */
export default function Solicitudes() {
  const [t] = useState(() => String(Date.now()));
  return <Redirect href={{ pathname: '/agenda', params: { ver: 'espera', t } }} />;
}
