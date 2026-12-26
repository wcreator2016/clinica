# Notificaciones en el teléfono

Los avisos de la Bandeja y los mensajes nuevos llegan también como notificación a los teléfonos Android con la sesión abierta. El diseño está en `proyecto.md`, 4.4. En iPhone faltan la cuenta de desarrollador de Apple y el envío por APNs.

## Qué hace

- **Texto genérico siempre** («Tu cita está confirmada», «Tienes un mensaje nuevo»): sin nombres, especialidades ni lugares, porque se lee con la pantalla bloqueada. Los textos están en `apps/api/src/citas/avisos.ts`.
- El teléfono va unido a la **sesión**: al cerrarla, al cambiar la contraseña o al vencer, deja de recibir. Si entra otra persona en el mismo teléfono, no le llega lo pendiente de la anterior.
- No suena lo que ya se leyó en la app, lo que tiene más de 12 horas ni el recordatorio de una cita que cambió.
- La tarea pasa cada 5 segundos (`TELEFONO_SEGUNDOS`; 0 la detiene). Reintenta hasta 5 veces.
- Sin Firebase configurado no se envía nada y todo lo demás funciona igual.

## Activarlo (Firebase, gratis)

1. En https://console.firebase.google.com, con la cuenta de Google de Sanu: **Crear proyecto**, nombre «Sanu». Google Analytics no hace falta.
2. En el proyecto: **Agregar app > Android**. Nombre del paquete: `com.sanuapp.app`. Descarga **`google-services.json`** y déjalo en `apps/app/`. Solo identifica la app, pero git lo ignora porque el repositorio es público.
3. **Configuración del proyecto > Cuentas de servicio > Generar nueva clave privada**. Este archivo **sí es secreto**: permite enviar notificaciones a todos. No se envía por chat ni correo, ni se guarda en el repositorio.

Después, quien mantiene el código:

4. Desde `apps/app`, sube el primer archivo a EAS y compila una APK nueva: `npx eas-cli env:set --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility sensitive --environment development --environment preview --environment production`. Hecho el 2026-12-26 (proyecto `sanuapp-a3cee`).
5. Copia la clave al servidor, fuera de la carpeta de la versión, legible solo por el usuario de la API (permiso 600), y pone su ruta en `api.env`: `FCM_CUENTA_SERVICIO=/ruta/fcm.json`. Reinicia la API.

En local, el archivo secreto va fuera del repositorio y su ruta en `apps/api/.env`.

## Si algo falla

`/salud` responde `telefono_atrasados` si hay notificaciones sin salir desde hace más de 15 minutos. El motivo está en journald, buscando «Telefono», y en `select estado, intentos, error from envio_aviso where canal = 'app' order by ultimo_intento_en desc limit 20`.
