# Publicar la versión del 27-12-2026

Solo cuando el dueño lo pida. Va desde `93de400` (lo publicado) hasta `main`. No oculta ni borra datos.

## Comprobado antes

- Los cambios de la base (0023 y 0024) se aplican sobre una base vacía en el punto `93de400`, con cuentas inventadas.
- La web se construye con `/api`, incluye Google y las páginas de privacidad y términos.
- La API no tiene dependencias nuevas: sirve el `node_modules` de la versión anterior.
- El servidor web no necesita reglas nuevas.

## Pasos

1. **Respaldo** de la base, y comprobar que se puede restaurar (`ops/probar-restauracion.sh`).
2. **Mirar la tabla `dispositivo`:** debe tener 0 filas. La migración 0023 añade una columna obligatoria y con filas fallaría entera, sin dejar nada a medias. Si las hay, decidir con el dueño antes de seguir.
3. **Clave de Firebase** en el servidor, legible solo por el servicio, fuera del repositorio.
4. **`api.env`:**
   - `FCM_CUENTA_SERVICIO` = ruta de la clave.
   - `GOOGLE_CLIENT_IDS` = los dos identificadores de `docs/acceso-google-facebook.md`, separados por coma.
   - `MOSTRAR_DATOS_PRUEBA`: no ponerla. Los datos de prueba siguen visibles.
5. **API:** carpeta nueva, migraciones y reinicio.
6. **Web:** carpeta nueva y recarga. Construir con `EXPO_PUBLIC_API_URL=/api` y `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
7. **Comprobar:** `/api/salud`, buscar, entrar con correo, entrar con Google, pedir y cancelar una cita, `/privacidad` y `/terminos`.
8. **Después**, nunca antes, la APK que apunta a sanuapp.com. La API vieja no entiende «Reprogramar» y dejaría dos citas.

## Volver atrás

Apuntar la API y la web a las carpetas anteriores. Las tablas y columnas nuevas no molestan a la versión anterior.

## Para abrir a todo el público

- Textos legales con los datos de la empresa, revisados por un abogado.
- En Google: completar «Información de la marca» y pulsar «Publicar app».
- Quitar `noindex` del servidor web para salir en los buscadores.
- Decidir si los datos de prueba se siguen viendo.
