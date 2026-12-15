import { FileCheck2, Upload } from 'lucide-react-native';
import { type ChangeEvent, useRef, useState } from 'react';
import { type CuentaProfesional, ErrorApi, subirJpeg } from '@/api/cliente';
import { colores, fuentes, sombrasWeb } from '@/tema/tokens';

/**
 * Reduce la foto del documento a 1600 px por el lado mayor y la pasa a JPEG: se lee bien, pesa poco
 * y no viaja el EXIF (la ubicación) del teléfono.
 */
async function prepararDocumento(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, 1600 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no puede preparar la imagen.');
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return new Promise((listo, fallo) =>
    lienzo.toBlob((b) => (b ? listo(b) : fallo(new Error('No pudimos preparar la imagen.'))), 'image/jpeg', 0.85),
  );
}

/**
 * Subir la foto del carnet profesional o del título. Solo la ve el equipo de Sanu para verificar el
 * registro: nunca aparece en la ficha pública.
 */
export function SubirDocumento<T = CuentaProfesional>({
  token,
  yaSubido,
  onSubido,
  ruta = '/medico/documento',
  boton = 'Subir foto del carnet o del título',
  pista = 'Una foto nítida donde se lean tu nombre y tu número de registro. Solo la ve el equipo de Sanu; no aparece en tu ficha.',
}: {
  token: string;
  yaSubido: boolean;
  onSubido: (cuenta: T) => void;
  /** A dónde se sube: el profesional o el negocio. */
  ruta?: string;
  boton?: string;
  pista?: string;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const elegido = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    if (!archivo.type.startsWith('image/')) return setError('Elige una foto (JPG o PNG) del documento.');
    setSubiendo(true);
    setError(null);
    try {
      onSubido(await subirJpeg<T>(ruta, token, await prepararDocumento(archivo)));
    } catch (err) {
      setError(err instanceof ErrorApi || err instanceof Error ? err.message : 'No pudimos subir el documento.');
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <div className="dv">
      <style>{CSS}</style>
      <input ref={entrada} type="file" accept="image/*" hidden onChange={(e) => void elegido(e)} />
      <button type="button" className={yaSubido ? 'dv-boton dv-listo' : 'dv-boton'} disabled={subiendo} onClick={() => entrada.current?.click()}>
        {yaSubido ? (
          <FileCheck2 size={20} color={colores.tinta} strokeWidth={2} />
        ) : (
          <Upload size={20} color={colores.sobreTinta} strokeWidth={2} />
        )}
        {subiendo ? 'Subiendo…' : yaSubido ? 'Documento recibido · Cambiar foto' : boton}
      </button>
      <p className="dv-pista">{pista}</p>
      {error ? (
        <p className="dv-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const CSS = `
.dv { display: grid; gap: 8px; }
.dv-boton {
  display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 48px; padding: 0 20px;
  border-radius: 999px; border: none; cursor: pointer; background: ${colores.relleno}; color: ${colores.sobreTinta};
  box-shadow: ${sombrasWeb.brillo};
  font-family: ${fuentes.semi}; font-size: 15px; justify-self: start;
}
.dv-boton.dv-listo { background: ${colores.aguaSuave}; color: ${colores.tinta}; border: 1px solid ${colores.aguaBorde}; }
.dv-boton:disabled { opacity: 0.6; cursor: default; }
.dv-boton:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.dv-pista { margin: 0; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.dv-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
`;
