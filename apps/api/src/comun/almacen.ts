import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Injectable } from '@nestjs/common';

/** Nombre de archivo que genera el almacén: uuid + «.jpg». Nada que venga del usuario. */
export const NOMBRE_ARCHIVO = /^[0-9a-f-]{36}\.jpg$/;

/**
 * Archivos subidos (por ahora, fotos de perfil). En desarrollo, una carpeta del disco
 * (`apps/api/storage`, fuera de git); en producción se cambia por un almacén de objetos
 * sin tocar a quien lo usa.
 */
@Injectable()
export class Almacen {
  private readonly carpeta = path.resolve(process.env.CARPETA_ARCHIVOS ?? path.join(__dirname, '..', '..', 'storage'));

  /** Dirección pública con la que la app pide el archivo. */
  url(nombre: string): string {
    const base = (process.env.URL_PUBLICA_API ?? `http://localhost:${process.env.PORT ?? 3000}`).replace(/\/$/, '');
    return `${base}/archivos/${nombre}`;
  }

  async guardarJpeg(datos: Buffer): Promise<string> {
    const nombre = `${randomUUID()}.jpg`;
    await mkdir(this.carpeta, { recursive: true });
    await writeFile(path.join(this.carpeta, nombre), datos);
    return nombre;
  }

  async leer(nombre: string): Promise<Buffer | null> {
    if (!NOMBRE_ARCHIVO.test(nombre)) return null;
    try {
      return await readFile(path.join(this.carpeta, nombre));
    } catch {
      return null;
    }
  }

  async borrar(nombre: string): Promise<void> {
    if (!NOMBRE_ARCHIVO.test(nombre)) return;
    await rm(path.join(this.carpeta, nombre), { force: true });
  }
}
