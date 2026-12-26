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
| `correos_atrasados` | Hay correos de avisos sin salir desde hace más de 15 minutos |

La respuesta solo trae cuentas, rutas como patrón y la hora de la última pasada de la tarea. No incluye datos de nadie.

El contador vive en la memoria de la API: al reiniciarla vuelve a cero. Los errores siguen en journald.

**Avisos demorados:** los avisos se guardan en la bandeja dentro de la misma operación que los causa, así que no pueden quedarse atrás. Los importantes salen además por **correo** (Resend): cita confirmada, rechazada, cancelada o vencida, recordatorio 24 h antes, solicitud nueva para el médico y aprobación, rechazo o suspensión de una cuenta. Cada uno tiene su envío en `envio_aviso` (canal `correo`), que la tarea de correos manda cada 20 s (`CORREOS_SEGUNDOS`), con hasta 5 intentos y la clave de idempotencia `aviso-<id>`. Se descartan si la persona los desactivó en su perfil, si el aviso tiene más de 48 h o si es el recordatorio de una cita que cambió. `/salud` responde 503 con `correos_atrasados` si hay envíos sin salir desde hace más de 15 minutos. Para ver por qué no salió uno: `select estado, intentos, error from envio_aviso where aviso_id = '…'`.

**Vigilante externo (O6), activo desde el 16 de diciembre:** UptimeRobot, plan gratuito, con la cuenta del responsable del piloto. Revisa cada 5 minutos desde fuera y avisa por correo cuando algo cae y cuando se recupera. Hay dos monitores:

| Monitor | Dirección | Avisa si |
|---|---|---|
| `sanuapp.com` | `https://sanuapp.com/` | La web o nginx no responden |
| `sanuapp.com/api/salud` | `https://sanuapp.com/api/salud` | La API no responde o `/salud` da 503 por cualquiera de los problemas de arriba |

UptimeRobot consulta con `HEAD`; la API responde igual que a `GET`, también con el 503. El plan gratuito no muestra el cuerpo: el problema concreto se ve abriendo `https://sanuapp.com/api/salud` en el navegador.

**Quién atiende (O4), decidido el 16 de diciembre:** las alertas le llegan solo al responsable del piloto, por correo. Se revisan en menos de 1 hora durante el día; las de la noche, a primera hora de la mañana, salvo que sigan activas. Si más adelante atiende otra persona, se añade su correo como contacto de alertas en UptimeRobot y se anota aquí.

**Qué hacer cuando llega una alerta:**

1. Abre `https://sanuapp.com/api/salud` y mira `problemas`. Si la página no carga, es la web o la API entera.
2. Según el caso:
   - **Web caída:** `systemctl status nginx` y `sudo nginx -t`.
   - **API caída o `base_de_datos`:** `systemctl status clinic-staging postgresql` y `journalctl -u clinic-staging -n 100`.
   - **`reservas_fallidas` o `errores_5xx`:** busca en `rutasConErrores` la ruta y en journald las líneas con `"estado":5` para tener el `id` de la petición.
   - **`tarea_vencimientos`:** journald, buscando «vencimientos». Reiniciar la API la vuelve a lanzar.
   - **`correos_atrasados`:** `select estado, intentos, error from envio_aviso where canal = 'correo' and estado in ('pendiente','enviando')`, y el panel de Resend (clave, dominio, límites).
   - **`telefono_atrasados`:** journald, buscando «Telefono». Ver `docs/avisos-telefono.md`.
3. Si hiciste un cambio, anótalo. Si la alerta vino de una publicación, vuelve a la versión anterior (cambia `release.conf` y la raíz de nginx a la versión anterior y reinicia).

## Prueba de restauración (O5)

`ops/probar-restauracion.sh` se ejecuta en el servidor como root:

```bash
sudo bash probar-restauracion.sh                  # respaldo nuevo y restauración
sudo bash probar-restauracion.sh /root/x.dump     # un respaldo concreto
```

Hace lo siguiente:
1. Restaura el respaldo en una base aparte (`clinic_restauracion`), sin tocar la de verdad.
2. Compara las filas de las tablas principales con la base actual.
3. Arranca la versión publicada de la API contra esa base, en el puerto 17699 y sin las tareas de vencimientos, correos y notificaciones (una copia no debe escribir a nadie).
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

## Soporte y avisos generales

**Mensajes al equipo.** Cada paciente, profesional o negocio tiene en su Bandeja una conversación con «Equipo de Sanu». Del lado del equipo, todos los administradores ven las mismas conversaciones en su Bandeja (pestaña Mensajes) y responden como «Equipo de Sanu»: la persona no ve quién escribió. Lo que uno lee queda leído para todo el equipo. Los mensajes se guardan cifrados, como los de las citas, y el equipo **no** ve las conversaciones entre pacientes y médicos.

- Para escribir primero a alguien, usa **«Escribirle»** en su ficha del panel de revisión (profesionales o negocios).
- El formulario «¿Te ayudo?» del asistente: si quien escribe tiene sesión, su mensaje entra en su conversación con el equipo. Si no tiene cuenta, aparece en la Bandeja, pestaña **Formularios sin cuenta**: se responde por correo y se marca como atendido.

**Avisos generales** (panel `/admin`, pestaña Avisos generales). Un aviso a pacientes, profesionales, negocios aprobados o todos, del país o de una ciudad. Llega a la sección Avisos de la Bandeja de cada persona.

- Antes de enviarlo se ve a cuántas personas llega, y el envío exige confirmar esa cifra. Si cambió mientras tanto, la API lo rechaza y hay que volver a confirmar.
- La ciudad es la de algún consultorio del profesional; la del establecimiento, sede o zona del negocio; y la del perfil del paciente. Muchos pacientes no la indican, así que un aviso a los pacientes de una ciudad llega a menos personas de las que viven allí.
- Un aviso enviado no se puede retirar. Queda en el historial con su autor.
