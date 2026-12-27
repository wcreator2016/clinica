# Acceso con Google y Facebook

Las personas pueden registrarse o entrar con su cuenta de Google o de Facebook, además de con correo y contraseña.

## Cómo funciona

1. La app (web o móvil) abre el inicio de sesión del proveedor y recibe un token:
   - Google: un `id_token` firmado por Google.
   - Facebook: un token de acceso.
2. La app envía ese token a la API (`POST /auth/google` o `POST /auth/facebook`).
3. La API lo verifica directamente con el proveedor; nunca confía en lo que diga la app:
   - Google: firma con las claves públicas de Google, emisor, caducidad y que el token sea para uno de nuestros IDs de cliente.
   - Facebook: `debug_token` con el secreto de la app (el token debe ser de nuestra app) y luego `/me` con `appsecret_proof`.
4. Con la identidad verificada:
   - Si ya entró antes con ese proveedor, inicia sesión.
   - Si existe una cuenta con el mismo correo, se enlaza solo cuando Google confirma que el correo está verificado. Con Facebook nunca se enlaza por correo (Facebook no lo garantiza) y se pide entrar con la contraseña.
   - Si no existe, se crea una cuenta de paciente sin contraseña.
   - Si Facebook no comparte el correo, se pide registrarse de otra forma.

Las cuentas creadas así no tienen contraseña: el acceso por correo y contraseña les responde «Correo o contraseña incorrectos».

## Credenciales que hay que crear

Las crea la persona dueña del proyecto, con su cuenta. Ninguna clave secreta va en la app ni en el repositorio.

### Google (Google Cloud Console > APIs y servicios)

1. Pantalla de consentimiento de OAuth: tipo «Externo», nombre de la app, correo de soporte y dominios.
2. Credenciales > Crear ID de cliente de OAuth, tres veces:
   - **Aplicación web**. Orígenes de JavaScript y URI de redirección: `http://localhost:8081` en desarrollo y el dominio real en producción.
   - **Android**. Nombre de paquete de la app y la huella SHA-1 del certificado con que se firma (EAS la muestra con `eas credentials`). Paquete: `com.sanuapp.app`. Huella de las APK de EAS: `10:99:A3:35:CB:2C:CA:1C:06:A2:5C:D9:46:25:B5:69:07:BD:16:E7`. Google Play firma con otra: habrá que añadirla.
   - **iOS**. Identificador del paquete (bundle ID).

Variables:

| Dónde | Variable | Valor |
| --- | --- | --- |
| `apps/app/.env` | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | ID del cliente web (también lo usa Android para emitir el token) |
| `apps/app/.env` | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | ID del cliente iOS |
| `apps/api/.env` | `GOOGLE_CLIENT_IDS` | Los IDs web, Android e iOS separados por comas |

Hecho el 27-12-2026 en el proyecto `sanuapp-a3cee`, en modo de prueba (solo entran los correos añadidos en «Público»):

- Web: `29075253639-fse65rph7r08tbkl1lfvg8n7ckn42san.apps.googleusercontent.com`
- Android: `29075253639-h465nj8hpt52snb4k0qosbh9agd7ifl2.apps.googleusercontent.com`

Antes de abrirlo a todos: completar «Información de la marca» (página principal y política de privacidad publicadas) y pulsar «Publicar app».

### Facebook (developers.facebook.com)

1. Crear una app de tipo «Consumidor» y añadir el producto «Inicio de sesión con Facebook».
2. URI de redirección de OAuth válidos: `http://localhost:8081` en desarrollo y el dominio real en producción.
3. Plataformas Android e iOS con el paquete de la app.
4. Para publicarla, Facebook pide política de privacidad y la verificación de la empresa.

| Dónde | Variable | Valor |
| --- | --- | --- |
| `apps/app/.env` | `EXPO_PUBLIC_FACEBOOK_APP_ID` | ID de la app |
| `apps/api/.env` | `FACEBOOK_APP_ID` | ID de la app |
| `apps/api/.env` | `FACEBOOK_APP_SECRET` | Clave secreta de la app (solo en el servidor) |

## App móvil

- Google usa el selector nativo de cuentas (`@react-native-google-signin/google-signin`); Facebook, el navegador del sistema.
- Ambos necesitan una compilación propia de la app (EAS), no Expo Go.
- `app.config.ts` añade el esquema `fb<ID>` y el plugin de Google solo cuando sus variables existen.
