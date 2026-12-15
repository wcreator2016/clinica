import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Camera, FileCheck2, ImageUp } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { type CuentaProfesional, ErrorApi, subirJpeg } from '@/api/cliente';
import { Boton, Texto } from '@/componentes/base';
import { colores, espacios } from '@/tema/tokens';

/**
 * Reduce la foto a 1600 px por el lado mayor y la guarda como JPEG nuevo: se lee bien, pesa poco y
 * no viaja el EXIF (la ubicación) del teléfono.
 */
async function prepararFoto(foto: ImagePicker.ImagePickerAsset): Promise<Blob> {
  const escala = Math.min(1, 1600 / Math.max(foto.width || 1600, foto.height || 1600));
  const contexto = ImageManipulator.manipulate(foto.uri);
  if (escala < 1) contexto.resize({ width: Math.round(foto.width * escala) });
  const imagen = await contexto.renderAsync();
  const guardada = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return (await fetch(guardada.uri)).blob();
}

/**
 * La foto del carnet, del título o del RIF, con la cámara o desde la galería. Solo la ve el equipo de
 * Sanu para verificar el registro: nunca aparece en la ficha pública.
 */
export function SubirDocumentoMovil<T = CuentaProfesional>({
  token,
  yaSubido,
  onSubido,
  ruta = '/medico/documento',
  pista = 'Una foto nítida donde se lean tu nombre y tu número de registro. Solo la ve el equipo de Sanu; no aparece en tu ficha.',
}: {
  token: string;
  yaSubido: boolean;
  onSubido: (cuenta: T) => void;
  ruta?: string;
  pista?: string;
}) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const elegir = async (origen: 'camara' | 'galeria') => {
    setError(null);
    const permiso =
      origen === 'camara' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setError(
        origen === 'camara'
          ? 'Sanu no tiene permiso para usar la cámara. Actívalo en los ajustes del teléfono o elige una foto de la galería.'
          : 'Sanu no tiene permiso para ver tus fotos. Actívalo en los ajustes del teléfono o usa la cámara.',
      );
      return;
    }
    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
    const r = origen === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
    if (r.canceled || !r.assets[0]) return;
    setSubiendo(true);
    try {
      onSubido(await subirJpeg<T>(ruta, token, await prepararFoto(r.assets[0])));
    } catch (e) {
      setError(e instanceof ErrorApi || e instanceof Error ? e.message : 'No pudimos subir el documento.');
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <View style={{ gap: espacios.sm }}>
      {yaSubido ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <FileCheck2 size={20} color={colores.aguaTexto} strokeWidth={2} />
          <Texto variante="cuerpoSm" style={{ flex: 1 }}>
            Documento recibido. Si quieres, puedes cambiar la foto.
          </Texto>
        </View>
      ) : null}
      <Boton
        titulo={subiendo ? 'Subiendo…' : 'Hacer una foto'}
        icono={Camera}
        variante={yaSubido ? 'secundario' : 'primario'}
        cargando={subiendo}
        desactivado={subiendo}
        onPress={() => void elegir('camara')}
      />
      <Boton titulo="Elegir de la galería" icono={ImageUp} variante="secundario" desactivado={subiendo} onPress={() => void elegir('galeria')} />
      <Texto variante="cuerpoSm" color={colores.tenue}>
        {pista}
      </Texto>
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
    </View>
  );
}
