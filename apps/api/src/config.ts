import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export interface Entorno {
  databaseUrl: string;
  puerto: number;
  sesionDias: number;
}

/** Lee `apps/api/.env` (si existe) sin pisar variables ya definidas. */
function leerArchivoEnv(): void {
  const archivo = path.resolve(__dirname, '..', '.env');
  if (!existsSync(archivo)) return;
  for (const linea of readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith('#')) continue;
    const igual = limpia.indexOf('=');
    if (igual === -1) continue;
    const clave = limpia.slice(0, igual).trim();
    const valor = limpia.slice(igual + 1).trim();
    if (process.env[clave] === undefined) process.env[clave] = valor;
  }
}

export function cargarEntorno(): Entorno {
  leerArchivoEnv();
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Falta DATABASE_URL (ver apps/api/.env.example).');
  return {
    databaseUrl,
    puerto: Number(process.env.PORT ?? 3000),
    sesionDias: Number(process.env.SESION_DIAS ?? 30),
  };
}

/** Zona horaria de todas las reglas de agenda (Venezuela, sin horario de verano). */
export const ZONA_HORARIA = 'America/Caracas';
