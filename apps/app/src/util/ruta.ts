import { Linking } from 'react-native';

/** «Cómo llegar»: abre Google Maps (o la app de mapas del teléfono) con las coordenadas. Es un enlace, no una API de pago. */
export function abrirRuta(lat: number, lng: number) {
  void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
}
