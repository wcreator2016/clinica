import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Boton } from '@/componentes/base';
import { colores, fuentes } from '@/tema/tokens';

/** Enlace que no lleva a ninguna página (el servidor responde 404 con esta). */
export default function NoEncontrada() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colores.fondo }}>
      <Text style={{ fontFamily: fuentes.semi, fontSize: 26, color: colores.tinta, textAlign: 'center' }}>No encontramos esta página</Text>
      <Text style={{ fontFamily: fuentes.media, fontSize: 16, lineHeight: 23, color: colores.tinta2, textAlign: 'center', maxWidth: 420 }}>
        Puede que el enlace esté incompleto o que la página ya no exista.
      </Text>
      <Boton titulo="Ir al inicio" onPress={() => router.replace('/')} />
    </View>
  );
}
