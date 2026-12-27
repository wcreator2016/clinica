import { Image, View } from 'react-native';
import { fotoValida, iniciales } from '@/componentes/directorio/portada';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { Texto } from '@/componentes/base';
import { EQUIPO_ID } from '@/datos/mensajes';
import { crearEstilos } from '@/tema/estilos';
import { colores, ES_APP, fuentes, lavadoDe, tintaLavado } from '@/tema/tokens';

/** Foto, iniciales sobre su lavado o, para el equipo de Sanu, el símbolo de la marca. */
export function AvatarContacto({ id, nombre, fotoUrl, tamano }: { id: string; nombre: string; fotoUrl: string | null; tamano: number }) {
  const forma = { width: tamano, height: tamano, borderRadius: tamano / 2 };
  if (id === EQUIPO_ID) {
    return (
      <View style={[estilos.base, forma, { backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.linea }]}>
        <MarcaSanu tamano={tamano * 0.66} />
      </View>
    );
  }
  return (
    <View style={[estilos.base, forma, { backgroundColor: lavadoDe(id) }]}>
      {fotoValida(fotoUrl) ? (
        <Image source={{ uri: fotoUrl }} style={forma} accessibilityIgnoresInvertColors />
      ) : (
        <Texto style={{ fontFamily: fuentes.negrita, fontSize: tamano * 0.36, ...(ES_APP && { color: tintaLavado }) }}>{iniciales(nombre)}</Texto>
      )}
    </View>
  );
}

const estilos = crearEstilos(() => ({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
}));
