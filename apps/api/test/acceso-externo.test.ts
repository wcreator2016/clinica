import { createServer, type Server } from 'node:http';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Entorno, prepararEntorno } from './utilidades';

/**
 * Google y Facebook se sustituyen por un servidor local: publica nuestras propias claves de firma (JWKS)
 * y responde como la Graph API. La API real verifica igual que en producción.
 */
const CLIENTE_GOOGLE = 'cliente-web.apps.googleusercontent.com';
const APP_FACEBOOK = '1234567890';
const SECRETO_FACEBOOK = 'secreto-de-prueba';

type Clave = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
let e: Entorno;
let falso: Server;
let clave: Clave;
let otraClave: Clave;
/** Tokens de Facebook que el servidor falso reconoce. */
const tokensFacebook = new Map<string, { appId: string; id: string; name?: string; email?: string }>();

beforeAll(async () => {
  const par = await generateKeyPair('RS256');
  clave = par.privateKey;
  otraClave = (await generateKeyPair('RS256')).privateKey;
  const jwk = { ...(await exportJWK(par.publicKey)), kid: 'clave-1', alg: 'RS256', use: 'sig' };

  falso = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://local');
    const responder = (estado: number, cuerpo: unknown) => {
      res.writeHead(estado, { 'content-type': 'application/json' });
      res.end(JSON.stringify(cuerpo));
    };
    if (url.pathname === '/jwks') return responder(200, { keys: [jwk] });
    if (url.pathname === '/debug_token') {
      if (url.searchParams.get('access_token') !== `${APP_FACEBOOK}|${SECRETO_FACEBOOK}`) return responder(400, {});
      const t = tokensFacebook.get(url.searchParams.get('input_token') ?? '');
      return responder(200, { data: t ? { is_valid: true, app_id: t.appId, user_id: t.id } : { is_valid: false } });
    }
    if (url.pathname === '/me') {
      const t = tokensFacebook.get(url.searchParams.get('access_token') ?? '');
      if (!t || !url.searchParams.get('appsecret_proof')) return responder(400, {});
      return responder(200, { id: t.id, name: t.name, email: t.email });
    }
    responder(404, {});
  });
  await new Promise<void>((listo) => falso.listen(0, '127.0.0.1', listo));
  const puerto = (falso.address() as { port: number }).port;

  process.env.GOOGLE_CLIENT_IDS = `otro-cliente, ${CLIENTE_GOOGLE}`;
  process.env.GOOGLE_JWKS_URL = `http://127.0.0.1:${puerto}/jwks`;
  process.env.FACEBOOK_APP_ID = APP_FACEBOOK;
  process.env.FACEBOOK_APP_SECRET = SECRETO_FACEBOOK;
  process.env.FACEBOOK_GRAPH_URL = `http://127.0.0.1:${puerto}`;
  e = await prepararEntorno();
});

afterAll(async () => {
  await e?.cerrar();
  await new Promise((listo) => falso?.close(listo));
});

const tokenGoogle = (
  datos: { sub: string; email?: string; email_verified?: boolean; name?: string },
  opciones: { audiencia?: string; firma?: Clave; expira?: string; emisor?: string } = {},
) =>
  new SignJWT(datos)
    .setProtectedHeader({ alg: 'RS256', kid: 'clave-1' })
    .setIssuer(opciones.emisor ?? 'https://accounts.google.com')
    .setAudience(opciones.audiencia ?? CLIENTE_GOOGLE)
    .setIssuedAt()
    .setExpirationTime(opciones.expira ?? '10m')
    .sign(opciones.firma ?? clave);

const enviar = async (ruta: string, cuerpo: unknown) => {
  const r = await fetch(`${e.url}${ruta}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
  return { estado: r.status, cuerpo: await r.json() };
};

const crearConClave = async (correo: string) => {
  const r = await enviar('/auth/registro', { nombre: 'Persona con clave', correo, clave: 'clave-segura-1' });
  expect(r.estado).toBe(201);
  return r.cuerpo.usuario.id as string;
};

describe('Acceso con Google', () => {
  it('crea una cuenta de paciente sin contraseña y la reconoce en el siguiente acceso', async () => {
    const idToken = await tokenGoogle({ sub: 'g-1', email: 'Ana@Gmail.com', email_verified: true, name: 'Ana Pérez' });
    const primero = await enviar('/auth/google', { idToken });
    expect(primero.estado).toBe(200);
    expect(primero.cuerpo).toMatchObject({ nueva: true, usuario: { rol: 'paciente', nombre: 'Ana Pérez' } });

    const yo = await fetch(`${e.url}/auth/yo`, { headers: { authorization: `Bearer ${primero.cuerpo.token}` } });
    expect(yo.status).toBe(200);

    const segundo = await enviar('/auth/google', { idToken: await tokenGoogle({ sub: 'g-1', email: 'ana@gmail.com', email_verified: true }) });
    expect(segundo.cuerpo).toMatchObject({ nueva: false, usuario: { id: primero.cuerpo.usuario.id } });

    const { rows } = await e.pool.query(
      `select u.clave_hash, u.correo, (select count(*)::int from paciente p where p.usuario_id = u.id) as pacientes
         from usuario u where u.id = $1`,
      [primero.cuerpo.usuario.id],
    );
    expect(rows[0]).toEqual({ clave_hash: null, correo: 'ana@gmail.com', pacientes: 1 });

    // Sin contraseña, el acceso por correo falla como una contraseña incorrecta (no con error interno).
    const conClave = await enviar('/auth/sesion', { correo: 'ana@gmail.com', clave: 'cualquier-cosa' });
    expect(conClave.estado).toBe(401);
    expect(conClave.cuerpo.error).toBe('credenciales_invalidas');
  });

  it('rechaza tokens de otro cliente, caducados, mal firmados o de otro emisor', async () => {
    const datos = { sub: 'g-2', email: 'b@gmail.com', email_verified: true };
    const malos = [
      await tokenGoogle(datos, { audiencia: 'cliente-ajeno' }),
      await tokenGoogle(datos, { expira: '-1m' }),
      await tokenGoogle(datos, { firma: otraClave }),
      await tokenGoogle(datos, { emisor: 'https://falso.example' }),
    ];
    for (const idToken of malos) {
      const r = await enviar('/auth/google', { idToken });
      expect(r.estado).toBe(401);
      expect(r.cuerpo.error).toBe('token_invalido');
    }
    const { rows } = await e.pool.query(`select count(*)::int as n from usuario where correo = 'b@gmail.com'`);
    expect(rows[0].n).toBe(0);
  });

  it('enlaza la cuenta existente solo si Google garantiza el correo', async () => {
    const id = await crearConClave('carla@ejemplo.test');

    const sinVerificar = await enviar('/auth/google', {
      idToken: await tokenGoogle({ sub: 'g-3', email: 'carla@ejemplo.test', email_verified: false }),
    });
    expect(sinVerificar.estado).toBe(409);
    expect(sinVerificar.cuerpo.error).toBe('correo_en_uso');

    const verificado = await enviar('/auth/google', {
      idToken: await tokenGoogle({ sub: 'g-4', email: 'carla@ejemplo.test', email_verified: true }),
    });
    expect(verificado.estado).toBe(200);
    expect(verificado.cuerpo).toMatchObject({ nueva: false, usuario: { id } });
    // Su contraseña sigue funcionando.
    expect((await enviar('/auth/sesion', { correo: 'carla@ejemplo.test', clave: 'clave-segura-1' })).estado).toBe(200);
  });
});

describe('Acceso con Facebook', () => {
  it('crea la cuenta con el token de nuestra app', async () => {
    tokensFacebook.set('fb-token-diego-xxxxxxxxxxxxx', { appId: APP_FACEBOOK, id: 'fb-1', name: 'Diego Ruiz', email: 'diego@correo.test' });
    const r = await enviar('/auth/facebook', { accessToken: 'fb-token-diego-xxxxxxxxxxxxx' });
    expect(r.estado).toBe(200);
    expect(r.cuerpo).toMatchObject({ nueva: true, usuario: { nombre: 'Diego Ruiz', rol: 'paciente' } });
  });

  it('rechaza tokens de otra app y desconocidos', async () => {
    tokensFacebook.set('fb-token-ajeno-xxxxxxxxxxxxxx', { appId: '999', id: 'fb-2', email: 'x@correo.test' });
    for (const accessToken of ['fb-token-ajeno-xxxxxxxxxxxxxx', 'fb-token-que-no-existe-xxxxx']) {
      const r = await enviar('/auth/facebook', { accessToken });
      expect(r.estado).toBe(401);
    }
  });

  it('no enlaza por correo (Facebook no lo garantiza) y pide correo si no lo comparte', async () => {
    await crearConClave('elena@ejemplo.test');
    tokensFacebook.set('fb-token-elena-xxxxxxxxxxxxx', { appId: APP_FACEBOOK, id: 'fb-3', email: 'elena@ejemplo.test' });
    const choque = await enviar('/auth/facebook', { accessToken: 'fb-token-elena-xxxxxxxxxxxxx' });
    expect(choque.estado).toBe(409);
    expect(choque.cuerpo.error).toBe('correo_en_uso');

    tokensFacebook.set('fb-token-sin-correo-xxxxxxxx', { appId: APP_FACEBOOK, id: 'fb-4', name: 'Sin correo' });
    const sinCorreo = await enviar('/auth/facebook', { accessToken: 'fb-token-sin-correo-xxxxxxxx' });
    expect(sinCorreo.estado).toBe(422);
    expect(sinCorreo.cuerpo.error).toBe('correo_requerido');
  });

  it('avisa si el proveedor no está configurado', async () => {
    const secreto = process.env.FACEBOOK_APP_SECRET;
    delete process.env.FACEBOOK_APP_SECRET;
    try {
      const r = await enviar('/auth/facebook', { accessToken: 'fb-token-diego-xxxxxxxxxxxxx' });
      expect(r.estado).toBe(503);
      expect(r.cuerpo.error).toBe('proveedor_no_configurado');
    } finally {
      process.env.FACEBOOK_APP_SECRET = secreto;
    }
  });
});

