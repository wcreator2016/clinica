import { readFileSync } from 'node:fs';
import { Injectable, Logger } from '@nestjs/common';
import { importPKCS8, SignJWT } from 'jose';

export interface Notificacion {
  token: string;
  titulo: string;
  cuerpo: string;
  /** Datos que recibe la app al tocarla (FCM solo admite textos). */
  datos: Record<string, string>;
  /** Si llega dos veces con la misma etiqueta, la segunda sustituye a la primera en el teléfono. */
  etiqueta: string;
}

/**
 * - `sin_telefono`: la app se desinstaló o el token cambió; hay que olvidarlo.
 * - `rechazado`: el mensaje no sirve y repetirlo no lo arregla.
 * - `reintentar`: fallo pasajero o de configuración.
 */
export type ResultadoEnvio = 'enviado' | 'sin_telefono' | 'rechazado' | 'reintentar';

interface CuentaServicio {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri: string;
}

/** Canal de Android que crea la app (`datos/notificaciones.ts`): deben llamarse igual. */
const CANAL = 'avisos';
const ESPERA_MS = 10_000;

/**
 * Notificaciones de Android por FCM (HTTP v1), directo y sin intermediarios (4.4). `FCM_CUENTA_SERVICIO` es la
 * ruta del archivo JSON de la cuenta de servicio de Firebase: vive solo en el servidor, nunca en el repositorio.
 */
@Injectable()
export class Telefono {
  private readonly log = new Logger('Telefono');
  private leida?: { ruta: string; cuenta: CuentaServicio | null };
  private acceso?: { token: Promise<string>; venceEn: number };

  get configurado(): boolean {
    return this.cuenta() !== null;
  }

  async enviar(n: Notificacion): Promise<ResultadoEnvio> {
    const cuenta = this.cuenta();
    if (!cuenta) return 'reintentar';
    try {
      const base = process.env.FCM_API_URL || 'https://fcm.googleapis.com';
      const r = await fetch(`${base}/v1/projects/${cuenta.project_id}/messages:send`, {
        method: 'POST',
        headers: { authorization: `Bearer ${await this.tokenAcceso(cuenta)}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          message: {
            token: n.token,
            notification: { title: n.titulo, body: n.cuerpo },
            data: n.datos,
            android: { priority: 'high', ttl: '86400s', notification: { channel_id: CANAL, tag: n.etiqueta } },
          },
        }),
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      if (r.ok) return 'enviado';
      const detalle = (await r.json().catch(() => null)) as { error?: { status?: string; details?: { errorCode?: string }[] } } | null;
      const codigo = detalle?.error?.details?.find((d) => d.errorCode)?.errorCode ?? detalle?.error?.status ?? '';
      if (codigo === 'UNREGISTERED') return 'sin_telefono';
      // Sin el token ni el texto: solo el motivo.
      this.log.warn(`FCM no aceptó una notificación: ${r.status} ${codigo}`);
      if (r.status === 401) this.acceso = undefined;
      return r.status === 400 ? 'rechazado' : 'reintentar';
    } catch (error) {
      this.log.warn(`No se pudo hablar con FCM: ${error instanceof Error ? error.message : String(error)}`);
      return 'reintentar';
    }
  }

  private cuenta(): CuentaServicio | null {
    const ruta = process.env.FCM_CUENTA_SERVICIO?.trim();
    if (!ruta) return null;
    if (this.leida?.ruta === ruta) return this.leida.cuenta;
    let cuenta: CuentaServicio | null = null;
    try {
      const datos = JSON.parse(readFileSync(ruta, 'utf8')) as Partial<CuentaServicio>;
      if (datos.project_id && datos.client_email && datos.private_key && datos.token_uri) cuenta = datos as CuentaServicio;
      else this.log.error('El archivo de FCM_CUENTA_SERVICIO no es una cuenta de servicio de Firebase.');
    } catch {
      this.log.error('No se pudo leer el archivo de FCM_CUENTA_SERVICIO.');
    }
    this.leida = { ruta, cuenta };
    this.acceso = undefined;
    return cuenta;
  }

  /** Token de acceso de Google (dura una hora; se renueva antes). Los envíos simultáneos comparten la petición. */
  private async tokenAcceso(cuenta: CuentaServicio): Promise<string> {
    if (this.acceso && this.acceso.venceEn > Date.now()) return this.acceso.token;
    const acceso = { token: this.pedirAcceso(cuenta), venceEn: Date.now() + 55 * 60_000 };
    this.acceso = acceso;
    try {
      return await acceso.token;
    } catch (error) {
      if (this.acceso === acceso) this.acceso = undefined;
      throw error;
    }
  }

  private async pedirAcceso(cuenta: CuentaServicio): Promise<string> {
    const firma = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(cuenta.client_email)
      .setAudience(cuenta.token_uri)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(await importPKCS8(cuenta.private_key, 'RS256'));
    const r = await fetch(cuenta.token_uri, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: firma }),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    if (!r.ok) throw new Error(`Google rechazó la cuenta de servicio (${r.status})`);
    return ((await r.json()) as { access_token: string }).access_token;
  }
}
