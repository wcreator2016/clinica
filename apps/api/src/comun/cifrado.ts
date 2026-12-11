import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { Logger } from '@nestjs/common';

/**
 * Cifrado de datos sensibles en reposo (mensajes; más adelante, notas clínicas):
 * AES-256-GCM con la clave de `CLAVE_CIFRADO` (32 bytes en base64).
 *
 * En desarrollo, sin la variable, se usa una clave fija de desarrollo y se avisa una vez.
 * En producción (`NODE_ENV=production`) es obligatoria.
 */
let clave: Buffer | null = null;

function obtenerClave(): Buffer {
  if (clave) return clave;
  const texto = process.env.CLAVE_CIFRADO?.trim();
  if (texto) {
    const bytes = Buffer.from(texto, 'base64');
    if (bytes.length !== 32) throw new Error('CLAVE_CIFRADO debe tener 32 bytes en base64.');
    clave = bytes;
  } else if (process.env.NODE_ENV === 'production') {
    throw new Error('Falta CLAVE_CIFRADO (ver apps/api/.env.example).');
  } else {
    new Logger('Cifrado').warn('Sin CLAVE_CIFRADO: se usa la clave de desarrollo. No la uses en producción.');
    clave = createHash('sha256').update('clave-de-desarrollo-sanu-no-usar-en-produccion').digest();
  }
  return clave;
}

const VERSION = 'v1';

/** Devuelve `v1.<iv>.<etiqueta>.<cifrado>` en base64url. */
export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const cifrador = createCipheriv('aes-256-gcm', obtenerClave(), iv);
  const datos = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
  return [VERSION, iv, cifrador.getAuthTag(), datos].map((p) => (typeof p === 'string' ? p : p.toString('base64url'))).join('.');
}

export function descifrar(guardado: string): string {
  const [version, iv, etiqueta, datos] = guardado.split('.');
  if (version !== VERSION || !iv || !etiqueta || datos === undefined) throw new Error('Formato de cifrado desconocido.');
  const descifrador = createDecipheriv('aes-256-gcm', obtenerClave(), Buffer.from(iv, 'base64url'));
  descifrador.setAuthTag(Buffer.from(etiqueta, 'base64url'));
  return Buffer.concat([descifrador.update(Buffer.from(datos, 'base64url')), descifrador.final()]).toString('utf8');
}
