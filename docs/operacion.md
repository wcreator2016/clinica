# Operación de Sanu en el piloto

Cómo saber si Sanu funciona, cómo seguir una petición que falló y cómo comprobar que los respaldos sirven. Es la parte práctica de la sección 4 de `docs/piloto.md`.

## Registros (O1 y O2)

La API escribe **una línea JSON por petición** en la salida estándar; en el servidor la guarda journald.

```json
{"t":"2026-12-15T14:03:11.204Z","nivel":"info","id":"6c1e…","metodo":"POST","ruta":"/citas","estado":201,"ms":84,"usuario":"5b2…","rol":"paciente"}
```

- `id` es el identificador de la petición. Viaja en la cabecera `x-request-id`: si la app manda uno válido, se usa ese; si no, la API crea uno y lo devuelve en la respuesta.
- `ruta` es el **patrón** (`/citas/:id`), nunca la URL real: ni búsquedas, ni identificadores en la consulta.
- **Nunca** se registran cuerpos, cabeceras, motivos de consulta, direcciones, teléfonos ni correos. Del usuario solo van su id y su rol.
- Los errores 500 dejan además una línea con el mismo `id`, el tipo y el código del error y la traza. No incluyen el detalle de PostgreSQL, que puede llevar valores de la fila.
- `/salud` solo se registra cuando falla, para no llenar el registro con el vigilante.
- `REGISTRO_PETICIONES=0` los apaga. En las pruebas ya están apagados.

Para seguir una petición en el servidor:

```bash
sudo journalctl -u clinic-staging -o cat --since "1 hour ago" | grep '"id":"6c1e'
sudo journalctl -u clinic-staging -o cat --since today | grep '"nivel":"error"'
```

## Salud y alertas (O3 y O6)

`GET /api/salud` responde **200** si todo va bien y **503** en estos casos:

| Problema | Cuándo |
|---|---|
| `base_de_datos` | La API no llega a PostgreSQL |
| `reservas_fallidas` | Al menos una reserva (`POST /citas…`) terminó en error 5xx en los últimos 15 minutos |
| `errores_5xx` | Más de 5 errores 5xx en cualquier ruta en los últimos 15 minutos |
| `tarea_vencimientos` | La tarea que vence solicitudes y propuestas falló en su última pasada o lleva más de 5 minutos sin pasar |

La respuesta solo trae cuentas, rutas como patrón y la hora de la última pasada de la tarea. No incluye datos de nadie.

El contador vive en la memoria de la API: al reiniciarla vuelve a cero. Los errores siguen en journald.

**Avisos demorados:** hoy los avisos se guardan en la bandeja dentro de la misma operación que los causa, así que no pueden quedarse atrás. Cuando existan las notificaciones push (tabla `envio_aviso`), habrá que añadir a la salud los envíos pendientes de hace más de unos minutos.

**Vigilante externo (O6), por configurar:** un servicio de monitoreo gratuito que consulte `https://sanuapp.com/api/salud` cada 1 a 5 minutos y avise por correo o Telegram cuando no responda 200. Hay que crear la cuenta con un correo del equipo, así que lo hace una persona del equipo, no el código.

**Quién atiende (O4), por decidir:** quién recibe la alerta, en qué plazo responde en horario del piloto y qué hace primero (ver `/api/salud`, después journald con el `id`).

## Prueba de restauración (O5)

`ops/probar-restauracion.sh` se ejecuta en el servidor como root:

```bash
sudo bash probar-restauracion.sh                  # respaldo nuevo y restauración
sudo bash probar-restauracion.sh /root/x.dump     # un respaldo concreto
```

Hace lo siguiente:
1. Restaura el respaldo en una base aparte (`clinic_restauracion`), sin tocar la de verdad.
2. Compara las filas de las tablas principales con la base actual.
3. Arranca la versión publicada de la API contra esa base, en el puerto 17699 y sin la tarea de vencimientos.
4. Comprueba `/salud` y el directorio.
5. Lo borra todo al terminar, salga bien o mal.

**Lo que enseñó la primera prueba:** el respaldo no se restaura tal cual. PostGIS y `btree_gist` solo los puede crear el superusuario, y la tabla `spatial_ref_sys` viene con la extensión. Para restaurar a mano en una emergencia hay que seguir los mismos pasos que el script:
1. Crear la base y, como `postgres`, sus extensiones.
2. Ejecutar `pg_restore --no-owner --role=<usuario de la API>`, con una lista (`pg_restore -l`) sin las entradas de extensiones ni `TABLE DATA public spatial_ref_sys`.

Conviene ejecutarlo una vez antes de abrir el piloto, y después una vez al mes y tras cada migración. Anota aquí la fecha y el resultado.

| Fecha | Respaldo | Resultado |
|---|---|---|
| 2026-12-15 | `clinic_staging-antes-bbd7a62-20261215-0550.dump` y uno nuevo | Correcta: mismas filas en las 8 tablas, `/salud` 200 y directorio con 60 profesionales en la primera página |

## Correo (O7)

La API envía por Resend cuando `api.env` tiene `RESEND_API_KEY` y `CORREO_REMITENTE`. Hasta entonces, «olvidé mi contraseña» no llega. Falta verificar el dominio en Resend y elegir el correo del administrador.
