import { createHmac } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { ErrorNegocio } from '../comun/errores';

/** Lo que sabemos de una persona después de verificar su token con el proveedor. */
export interface PerfilExterno {
  proveedor: 'google' | 'facebook';
  /** Identificador estable de la persona en el proveedor. */
  sujeto: string;
  nombre: string | null;
  correo: string | null;
  /** Solo es verdadero si el proveedor garantiza que el correo es de esa persona. */
  correoVerificado: boolean;
}

const noConfigurado = (nombre: string) =>
  new ErrorNegocio(
    'proveedor_no_configurado',
    `El acceso con ${nombre} todavía no está disponible.`,
    HttpStatus.SERVICE_UNAVAILABLE,
  );

const tokenInvalido = (nombre: string) =>
  new ErrorNegocio('token_invalido', `No pudimos confirmar tu cuenta de ${nombre}. Inténtalo de nuevo.`, HttpStatus.UNAUTHORIZED);

const lista = (valor: string | undefined) =>
  (valor ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

/**
 * Verifica los tokens de Google y Facebook contra los propios proveedores.
 * La configuración se lee en cada llamada (variables de entorno), así las pruebas pueden apuntar a servidores falsos.
 */
@Injectable()
export class VerificadorProveedores {
  private jwks = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

  /** Google: el `id_token` (JWT) debe estar firmado por Google y emitido para uno de nuestros clientes. */
  async google(idToken: string): Promise<PerfilExterno> {
    const clientes = lista(process.env.GOOGLE_CLIENT_IDS);
    if (clientes.length === 0) throw noConfigurado('Google');
    const urlJwks = process.env.GOOGLE_JWKS_URL ?? 'https://www.googleapis.com/oauth2/v3/certs';
    let claves = this.jwks.get(urlJwks);
    if (!claves) {
      claves = createRemoteJWKSet(new URL(urlJwks));
      this.jwks.set(urlJwks, claves);
    }
    try {
      const { payload } = await jwtVerify(idToken, claves, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: clientes,
      });
      if (typeof payload.sub !== 'string' || payload.sub === '') throw new Error('sin sujeto');
      const correo = typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
      return {
        proveedor: 'google',
        sujeto: payload.sub,
        nombre: typeof payload.name === 'string' ? payload.name : null,
        correo,
        correoVerificado: correo !== null && payload.email_verified === true,
      };
    } catch {
      throw tokenInvalido('Google');
    }
  }

  /** Facebook: el token debe ser válido y de nuestra app (debug_token); luego se leen nombre y correo. */
  async facebook(accessToken: string): Promise<PerfilExterno> {
    const appId = process.env.FACEBOOK_APP_ID;
    const secreto = process.env.FACEBOOK_APP_SECRET;
    if (!appId || !secreto) throw noConfigurado('Facebook');
    const graph = (process.env.FACEBOOK_GRAPH_URL ?? 'https://graph.facebook.com').replace(/\/$/, '');

    const depuracion = await this.json(
      `${graph}/debug_token?${new URLSearchParams({ input_token: accessToken, access_token: `${appId}|${secreto}` })}`,
    );
    const datos = (depuracion as { data?: { is_valid?: boolean; app_id?: string; user_id?: string } } | null)?.data;
    if (!datos?.is_valid || String(datos.app_id) !== appId || !datos.user_id) throw tokenInvalido('Facebook');

    // appsecret_proof: así un token robado no sirve para llamar a la API en nombre de nuestra app desde otro servidor.
    const prueba = createHmac('sha256', secreto).update(accessToken).digest('hex');
    const yo = (await this.json(
      `${graph}/me?${new URLSearchParams({ fields: 'id,name,email', access_token: accessToken, appsecret_proof: prueba })}`,
    )) as { id?: string; name?: string; email?: string } | null;
    if (!yo?.id || yo.id !== String(datos.user_id)) throw tokenInvalido('Facebook');

    return {
      proveedor: 'facebook',
      sujeto: yo.id,
      nombre: yo.name ?? null,
      correo: yo.email?.toLowerCase() ?? null,
      // Facebook no garantiza que el correo esté confirmado: nunca se usa para enlazar cuentas existentes.
      correoVerificado: false,
    };
  }

  private async json(url: string): Promise<unknown> {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }
}
