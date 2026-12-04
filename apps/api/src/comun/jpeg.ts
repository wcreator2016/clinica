/**
 * Comprueba que los bytes son un JPEG y le quita los metadatos: EXIF (que puede llevar la
 * ubicación GPS de donde se hizo la foto), XMP, ICC y comentarios. Se conservan solo los
 * segmentos necesarios para mostrar la imagen. Devuelve null si no es un JPEG válido.
 */
export function limpiarJpeg(entrada: Buffer): Buffer | null {
  if (entrada.length < 4 || entrada[0] !== 0xff || entrada[1] !== 0xd8) return null;
  const partes: Buffer[] = [entrada.subarray(0, 2)];
  let i = 2;
  let tieneImagen = false;
  while (i + 4 <= entrada.length) {
    if (entrada[i] !== 0xff) return null;
    const marcador = entrada[i + 1];
    // Relleno entre segmentos.
    if (marcador === 0xff) {
      i += 1;
      continue;
    }
    const largo = entrada.readUInt16BE(i + 2);
    if (largo < 2 || i + 2 + largo > entrada.length) return null;
    const segmento = entrada.subarray(i, i + 2 + largo);
    // SOS: a partir de aquí vienen los datos de la imagen; se copian tal cual hasta el final.
    if (marcador === 0xda) {
      partes.push(entrada.subarray(i));
      tieneImagen = true;
      break;
    }
    const esMetadato = (marcador >= 0xe1 && marcador <= 0xef) || marcador === 0xfe;
    if (!esMetadato) partes.push(segmento);
    i += 2 + largo;
  }
  if (!tieneImagen) return null;
  const salida = Buffer.concat(partes);
  // Debe terminar en EOI.
  if (salida[salida.length - 2] !== 0xff || salida[salida.length - 1] !== 0xd9) return null;
  return salida;
}
