# Plataforma de citas médicas — Documento del proyecto

> Estado: borrador para revisión. Nombre provisional: **Clinic**. Logo, colores y textos: **[PENDIENTE]**.
> Carpeta de trabajo: `clinica` (nombre provisional; no es la web de una clínica).

## 1. Qué es

Una aplicación **móvil y web** en la que:

1. **Función principal:** médicos de todas las especialidades se registran y los pacientes **solicitan o reservan citas online**.
2. **Función secundaria:** un **mapa** muestra dónde está cada consultorio o clínica en la que trabaja cada médico, y desde la cita el paciente abre la **ruta GPS** para llegar.
3. **Tercera función:** los médicos **gestionan su agenda de citas y el historial** de sus pacientes.

País de uso: **Venezuela**.

## 2. Roles

| Rol | Quién es | Qué hace |
|---|---|---|
| Paciente | Cualquier persona con cuenta | Busca médicos, reserva o solicita citas, ve el mapa y la ruta, recibe avisos |
| Médico | Profesional aprobado | Publica horarios por consultorio, confirma o reprograma citas, lleva el historial |
| Administrador | El equipo de la plataforma | Aprueba o da de alta médicos, gestiona consultorios y especialidades, registra pagos |

## 3. Decisiones tomadas

| # | Tema | Decisión |
|---|---|---|
| 1 | Alta de médicos | Dos vías: el administrador los da de alta, o el médico se registra y queda **pendiente** hasta que el administrador lo aprueba. |
| 2 | Horarios | El médico publica sus horas disponibles y marca cada una como **automática** (la cita se confirma al momento) o **flexible** (el médico puede cambiarla por motivos personales; la cita queda pendiente de su confirmación o reprogramación). |
| 3 | Consultorios | Un médico puede trabajar en **varios consultorios o clínicas**, cada uno con su dirección, ubicación en el mapa y horario propio. Una clínica puede tener varios médicos. |
| 4 | Cuenta del paciente | **Obligatoria** para pedir cita. |
| 5 | Avisos | Versión 1: **notificaciones en la app**. Estructura preparada para añadir **correo electrónico** después. |
| 6 | Pagos | Modelo de negocio: **el médico paga por aparecer** en la app. Versión 1: el cobro se gestiona por fuera y el administrador lo **registra a mano**. Más adelante: cobro automático y **anticipo opcional** del paciente (nunca obligatorio). |
| 7 | País | Venezuela. |

## 4. Reglas de negocio

### 4.1 Estados de una cita

| Estado | Cuándo | ¿Ocupa agenda? |
|---|---|---|
| Pendiente | El paciente la solicitó en una hora **flexible**; espera al médico. | Sí |
| Confirmada | Hora **automática**, o el médico aceptó la solicitud, o el paciente aceptó un cambio. | Sí |
| Cambio propuesto | El médico propuso otra hora, sobre una solicitud pendiente o una cita confirmada de hora flexible; espera al paciente. | Sí, en la hora **propuesta** |
| Rechazada | El médico **declinó** la solicitud. | No |
| Vencida | **Cualquiera de las partes dejó pasar su plazo**: el médico no respondió a la solicitud, o el paciente no respondió al cambio. | No |
| Cancelada | Alguien la canceló, o el paciente **rechazó el cambio** propuesto. Siempre con actor y motivo. | No |
| Atendida | La consulta tuvo lugar; puede tener nota clínica. | No (ya pasó) |
| No asistió | El paciente no se presentó. | No (ya pasó) |

**Transiciones permitidas** (cualquier otra la rechaza la API):

| Desde | Acción | Hacia | Quién |
|---|---|---|---|
| (nueva) | Reservar hora automática | Confirmada | Paciente |
| (nueva) | Solicitar hora flexible | Pendiente | Paciente |
| Pendiente | Aceptar | Confirmada | Médico |
| Pendiente | Declinar | Rechazada | Médico |
| Pendiente | Proponer otra hora | Cambio propuesto | Médico |
| Pendiente | Plazo agotado | Vencida | Sistema |
| Confirmada (flexible) | Proponer otra hora | Cambio propuesto | Médico |
| Cambio propuesto | Aceptar cambio | Confirmada (en la nueva hora) | Paciente |
| Cambio propuesto | Rechazar cambio | Cancelada (motivo: cambio no aceptado) | Paciente |
| Cambio propuesto | Plazo agotado | Vencida | Sistema |
| Pendiente, Confirmada o Cambio propuesto | Cancelar | Cancelada (si había propuesta pendiente, pasa a **retirado**) | Paciente o médico (en automáticas, el médico siempre con motivo) |
| Confirmada | Marcar resultado | Atendida o No asistió | Médico |

Reservas: ver sección 10.

**Cancelación por el paciente: hasta 2 horas antes** del inicio de la cita (confirmado).
- En las últimas 2 horas la app ya no ofrece cancelar; la API también lo rechaza («Ya no se puede cancelar esta cita»). Si el paciente no acude, el médico la marca como **no asistió**.
- Excepción: rechazar un **cambio propuesto** por el médico se permite siempre dentro de su plazo, porque el cambio lo originó el médico.
- El médico puede cancelar en cualquier momento, siempre con motivo; esas cancelaciones cuentan en el indicador del administrador.

### 4.2 Médicos

- Un médico **pendiente** o **suspendido** no aparece en búsquedas ni en el mapa.
- **Suscripción vigente** = existe un pago de suscripción **no anulado** cuyo período **cubre la fecha de hoy** (`periodo_desde` ≤ hoy ≤ `periodo_hasta`). El último día es **inclusivo**, y «hoy» es la fecha en hora de Venezuela (`America/Caracas`).
  - No se usa el mayor `periodo_hasta`: un pago que empieza el mes que viene no habilita reservas hoy si hay un hueco sin pagar.
  - La vigencia **se calcula al consultarla**, no se guarda, y así anular un pago la recalcula al instante. Se quita `MEDICO.suscripcion_hasta`.
  - Para mostrar «tu suscripción vence el…», se calcula el último día del tramo continuo de períodos pagados que incluye hoy.
- **Al vencer la suscripción:**
  - El perfil **deja de aparecer** en búsquedas y en el mapa, y **no se admiten reservas ni solicitudes nuevas**: la API lo comprueba en cada reserva, no solo al buscar.
  - Las **citas confirmadas se conservan** y se atienden con normalidad.
  - Las **solicitudes pendientes** siguen su curso: el médico puede aceptarlas o declinarlas hasta su plazo, y si no responde, vencen como cualquier otra. Así el paciente no pierde una solicitud ya hecha por un asunto de pagos entre el médico y la plataforma. (confirmado)
  - El médico **conserva el acceso** a su agenda, a sus citas existentes y al historial de sus pacientes. También puede proponer cambios o cancelar citas existentes, con las reglas de siempre.
  - Aviso al médico **7 días antes** y el día del vencimiento. **Sin días de gracia** (confirmado).

### 4.3 Historial clínico

- Cada nota clínica está ligada a una cita y la escribe el médico que la atendió.
- **Solo ese médico** puede leer sus notas de ese paciente. Compartir historial entre médicos: más adelante, con permiso del paciente (ver 10.3).
- Las notas se guardan **cifradas** y se registra quién consulta cada historial.

### 4.4 Avisos

Cada aviso (cita confirmada, cambio de hora, recordatorio, médico aprobado…) se crea una sola vez y se envía por los **canales activos**. Hoy: app. Después: correo. Añadir un canal no toca la lógica de citas.

- Cada aviso tiene **destinatario** (`usuario_id`) y **destino**: la cita (`cita_id`), el estado del perfil del médico o su suscripción. Al tocarlo, la app abre ese destino.
- **Cada aviso se crea una sola vez.** Cada aviso lleva una **clave de evento** (`clave_evento`) que identifica el hecho que lo origina, y el par *destinatario + clave de evento* es **único**. Si el mismo hecho se procesa dos veces (un reintento o una tarea repetida), el segundo intento no crea otro aviso. Ejemplos de clave:
  - `cita:{cita_id}:v{version}:confirmada`, `cita:{cita_id}:v{version}:recordatorio:24h`: llevan la **versión de la cita** (ver abajo), porque una cita reprogramada se confirma de nuevo y necesita su propio recordatorio para la hora nueva
  - `cita:{cita_id}:rechazada`, `cita:{cita_id}:vencida`, `cita:{cita_id}:cancelada`: son estados finales y solo ocurren una vez por cita
  - `cambio:{cambio_id}:propuesto`: va por propuesta, porque una cita puede tener varias a lo largo del tiempo
  - `medico:{medico_id}:aprobado`, `medico:{medico_id}:suscripcion_por_vencer:{fecha_fin}` (va por fecha de fin del tramo pagado, para que cada vencimiento avise una vez)
- **Versión de la cita:** `CITA.version` empieza en 1 y **sube cada vez que cambia su hora o su consultorio** (al aceptar un cambio). Los avisos de confirmación y de recordatorio guardan la versión para la que se crearon (`AVISO.version_cita`).
- **Recordatorios de versiones anteriores:** antes de enviar un recordatorio, la tarea comprueba que la cita sigue confirmada y que su versión actual es la del aviso. Si no, lo marca como **descartado** y no lo envía. Así, un recordatorio de la hora original nunca llega después de una reprogramación.
- El aviso se crea **en la misma transacción** que el cambio de estado que lo origina; el envío ocurre después, en la cola de trabajos.
- **Cada envío tiene un único registro por aviso, canal y dispositivo.** Si la cola reintenta, actualiza el mismo registro (más intentos, nuevo estado) en lugar de crear otro. Para el correo, que no tiene dispositivo, el dispositivo queda vacío y la clave única lo trata como un valor más (`NULLS NOT DISTINCT`, PostgreSQL 15 o superior).
- **Un registro único no garantiza una entrega única.** Si el servicio de push (Google o Apple) acepta el mensaje y el trabajador falla antes de marcarlo como enviado, la cola lo reenviará. La garantía real es **«al menos una vez»**, y los duplicados se neutralizan así:
  - Antes de llamar al servicio, el envío pasa a `enviando` con la hora del intento. Un reintento solo ocurre si ese estado se quedó colgado más de un tiempo de espera, lo que reduce la ventana del problema.
  - Cada push lleva el **`aviso_id` como identificador estable**: en Android como etiqueta de la notificación (`tag`) y en iPhone como `apns-collapse-id`. Si llega dos veces, la segunda **sustituye** a la primera en el teléfono en lugar de mostrarse repetida.
  - La lista de avisos dentro de la app sale de `AVISO`, no de las notificaciones recibidas, así que ahí nunca hay duplicados.
  - Correo (más adelante): se usará el `aviso_id` en el identificador del mensaje, pero el correo no permite eliminar duplicados en destino. Ahí se acepta que, en un fallo así, pueda llegar repetido.
- Cada envío (`ENVIO_AVISO`) guarda el aviso, el canal, el **dispositivo** al que se envió, el estado (pendiente, enviando, enviado, fallido o descartado), los intentos, la hora del último intento y el error.
- Los avisos push **no llevan datos clínicos**: «Tienes un cambio en tu cita». El detalle se ve al abrir la app.
- Los móviles registran su token de notificaciones en `DISPOSITIVO`, unido a su sesión: al cerrarla dejan de recibir. Los mensajes nuevos van aparte, en `ENVIO_MENSAJE`. Cómo se activa: `avisos-telefono.md`.

**Canales en la versión 1 (decidido):**
- **La bandeja de avisos dentro de la app es la fuente de verdad** en Android, iPhone y web. Sale de `AVISO` y muestra todos los avisos, se haya entregado o no el push.
- **Push solo en móvil** (Android por FCM, iPhone por APNs), siempre con texto genérico. Es un empujón para abrir la bandeja, no el aviso en sí: si el push falla o el usuario lo desactiva, no se pierde nada.
- **Web en la versión 1: solo la bandeja**, sin notificaciones del navegador. `expo-notifications` no cubre el push en navegador; si se quiere, será una **integración separada** (Web Push con un service worker) en una versión posterior. Por eso en la versión 1 `DISPOSITIVO` solo registra móviles.
- **Cómo se llega a FCM y APNs:** Expo permite enviar directamente a FCM y APNs con el token nativo del dispositivo, o a través de su servicio intermediario (Expo Push Service). Decidido: **envío directo**, en línea con la decisión de no depender de plataformas de terceros. La app registra el token nativo del dispositivo (no el token de Expo) y nuestro servidor envía a FCM con su cuenta de servicio y a APNs con su clave de Apple; esas credenciales se guardan solo en el servidor. Ver [Notificaciones de Expo](https://docs.expo.dev/guides/using-push-notifications-services/).

### 4.5 Pagos

Cada pago guarda:
- **Médico beneficiario** (`medico_id`): a quién se le acredita la suscripción.
- **Quién lo registró** (`registrado_por`): el administrador que lo anotó. Con la pasarela, quedará vacío y `origen` = pasarela.
- Concepto (suscripción; anticipo más adelante, que irá ligado a una cita), monto, moneda (VES o USD) y método (Pago Móvil, transferencia, Zelle, efectivo, otro).
- **Referencia** del pago (número de operación) y **fecha del pago**.
- **Período cubierto** (`periodo_desde` y `periodo_hasta`, ambos días inclusive). Dos pagos de suscripción **no anulados** del mismo médico no pueden solaparse: la restricción de exclusión solo mira los no anulados, así que, tras anular un pago erróneo, se puede registrar el correcto para el mismo período. Los períodos consecutivos (uno termina el 31 y el siguiente empieza el 1) no se solapan.
- Origen: **manual** hoy, **pasarela** más adelante.

Un pago registrado no se borra: si hay un error, se **anula** (con motivo y quién lo anuló) y se registra uno nuevo.

**Anticipo del paciente (más adelante):** opcional, nunca obligatorio. Valor provisional: **10 % del precio de la consulta**, a consultar con los médicos. Debe ser un ajuste configurable, no un valor fijo en el código. Cuando se implemente:
- `MEDICO_CONSULTORIO` añade `precio_consulta` y `moneda`, porque el precio puede variar por consultorio.
- `PAGO` añade `cita_id` y `paciente_id` para los pagos con concepto anticipo.
- **[PENDIENTE]** qué pasa con el anticipo si la cita se cancela, vence o es rechazada (devolución total, parcial o crédito).

## 5. Venezuela: consideraciones

- **Pagos:** Stripe y la mayoría de pasarelas internacionales no operan allí; empezar con registro manual es lo adecuado. Pasarela local: **[PENDIENTE]** de elegir cuando toque automatizar.
- **Dispositivos y conexión:** predominio de Android de gama media y conexión inestable. La app debe ser ligera, rápida y tolerar cortes sin perder lo que el usuario hacía.
- **Mapa y rutas:** mostrar los consultorios en un mapa propio y abrir **Google Maps o Waze** con las coordenadas para la ruta GPS (sin coste y con mejor navegación).
- **Datos médicos:** no hay una ley general de protección de datos al estilo europeo, pero la Constitución reconoce el *habeas data* y el secreto médico es obligatorio. Se tratarán como datos sensibles. **Revisión por un abogado local antes del lanzamiento.**

## 6. Modelo de datos

![Modelo de datos](modelo-de-datos.png)

Versión 7, con las decisiones, correcciones, reglas de borde y avisos por versión de cita de las secciones 4 y 10. Entidades: `USUARIO`, `PACIENTE`, `MEDICO`, `ESPECIALIDAD`, `MEDICO_ESPECIALIDAD`, `CONSULTORIO`, `MEDICO_CONSULTORIO` (la pieza central: un médico en un consultorio), `HORARIO`, `BLOQUEO`, `CITA`, `OCUPACION_AGENDA`, `CAMBIO_CITA`, `NOTA_CLINICA`, `ADJUNTO`, `ACCESO_HISTORIAL`, `IDEMPOTENCIA`, `AVISO`, `ENVIO_AVISO`, `DISPOSITIVO`, `PAGO`.

## 7. Alcance por versiones

| Versión 1 | Más adelante |
|---|---|
| Registro de pacientes y médicos, aprobación de médicos | Correo electrónico como canal de avisos |
| Búsqueda por especialidad, nombre y cercanía | Cobro automático de suscripciones |
| Horarios automáticos y flexibles por consultorio | Anticipo opcional del paciente |
| Reserva, solicitud, confirmación, reprogramación y cancelación | Valoraciones de médicos **[por decidir]** |
| Mapa de consultorios y ruta con Google Maps o Waze | Compartir historial entre médicos, con permiso del paciente |
| Agenda del médico e historial clínico | |
| Notificaciones en la app | |
| Panel de administración con registro manual de pagos | |

## 8. Pantallas por rol

Inventario funcional: qué pantallas hay, qué contienen y sus estados. Aún **sin estilo visual** (depende de la marca, pendiente). Criterios aplicados: navegación inferior de 5 pestañas como máximo en móvil (menú lateral en web), progreso visible en procesos de varios pasos, estados vacíos con una acción, errores junto al campo y anunciados a lectores de pantalla, y el estado de una cita o un horario nunca indicado solo con color.

### 8.1 Comunes

| Pantalla | Contenido | Estados |
|---|---|---|
| Bienvenida | Qué es la app; entrar o crear cuenta; elegir «soy paciente» o «soy médico» | — |
| Iniciar sesión | Teléfono o correo y contraseña; recuperar acceso | Error de credenciales, sin conexión |
| Crear cuenta | Datos básicos según el rol | Errores por campo |
| Notificaciones | Lista de avisos con marca de leído. **Cada aviso abre su destino:** los de cita (confirmada, rechazada, cambio propuesto, vencida, cancelada, recordatorio) abren **esa cita**; los de cuenta del médico (aprobado, rechazado, suspendido) abren **el estado de su perfil**; los de suscripción (por vencer, vencida) abren **Suscripción** | Vacío: «No tienes avisos»; destino ya no disponible (p. ej. cita de otro tiempo): se muestra igualmente en modo lectura |
| Perfil y ajustes | Datos personales, permisos de ubicación y avisos, cerrar sesión | — |

### 8.2 Paciente (navegación: Inicio · Buscar · Mapa · Mis citas · Perfil)

| Pantalla | Contenido | Estados |
|---|---|---|
| Inicio | Próxima cita con botón «Cómo llegar»; acceso rápido a buscar por especialidad | Sin citas: invita a buscar médico |
| Buscar médico | Búsqueda por nombre o especialidad; filtros: especialidad, zona o cercanía, con hora automática disponible | Sin resultados (sugiere ampliar zona); cargando; sin conexión |
| Perfil del médico | Foto o iniciales, especialidades, consultorios con dirección y mapa pequeño, próximas horas libres | Médico sin horas libres |
| Elegir hora | Selector de consultorio → día → hora. Cada hora indica **«Confirmación inmediata»** o **«Sujeta a confirmación del médico»** (con texto, no solo con color) | Día sin horas; hora ocupada en el último momento |
| Confirmar solicitud | Resumen: médico, consultorio, dirección, fecha y hora, tipo de hora; motivo de consulta (opcional) | Enviando; éxito; error |
| Cita creada | Resultado claro: «Cita confirmada» o «Solicitud enviada, te avisaremos»; añadir al calendario; «Cómo llegar» | — |
| Mapa | Consultorios cercanos con chinchetas; al tocar uno, se ven sus médicos y especialidades; filtrar por especialidad | Permiso de ubicación denegado (buscar por zona); sin resultados en la zona |
| Mis citas | Pestañas Próximas / Anteriores; estado escrito en cada cita | Vacío por pestaña |
| Detalle de cita | Estado escrito, médico, consultorio, mapa, **Cómo llegar** (abre Google Maps o Waze), cancelar. Según el estado: **pendiente**, «Esperando al médico» y hasta cuándo; **cambio propuesto**, la hora y el consultorio nuevos con **aceptar** o **rechazar** y el plazo para responder; **rechazada**, «El médico no puede atenderte en esa hora» y buscar otra; **vencida**, quién dejó pasar el plazo y buscar otra; **cancelada**, quién la canceló y el motivo | Cancelación con confirmación; cita pasada; plazo terminado al responder («El plazo para responder terminó») |
| Mi historial (resumen) | Desde Perfil: lista de consultas atendidas con fecha, médico, consultorio y motivo. Sin el contenido de las notas | Vacío: «Aún no tienes consultas atendidas» |

### 8.3 Médico (navegación: Agenda · Solicitudes · Pacientes · Horarios · Perfil)

| Pantalla | Contenido | Estados |
|---|---|---|
| Registro de médico | Datos, profesión y título, cédula, número de registro (MPPS o colegio) y **foto del carnet o del título** (almacén privado, solo la ve el administrador); después, consultorios con chincheta y horarios | Al terminar: «Pendiente de aprobación»; al aprobar, 30 días de prueba gratis |
| En revisión | Explica que su perfil no es visible hasta que se apruebe | Rechazado, con motivo |
| Agenda | Vista del día y de la semana, filtrable por consultorio; cada cita con paciente, hora y estado | Día libre; cargando |
| Solicitudes | Citas pendientes (de horas flexibles), con su plazo: **aceptar**, **proponer otra hora** o **declinar** (pasa a rechazada) | Vacío: «No hay solicitudes pendientes»; plazo terminado al responder |
| Detalle de cita | Paciente, motivo, estado escrito; en horas flexibles, **proponer otra hora**; cancelar (con motivo); marcar **atendida** o **no asistió**; escribir nota clínica | Propuesta fallida porque la hora ya no está libre |
| Pacientes | Lista de sus pacientes con búsqueda | Vacío |
| Historial del paciente | Notas clínicas en orden cronológico, ligadas a cada cita, con sus adjuntos; nueva nota; adjuntar archivo (PDF o imagen) | Sin notas; aviso de dato confidencial; subida de adjunto en curso, fallida (reintentar) o demasiado grande |
| Mis consultorios | Lista; añadir consultorio (dirección escrita y **chincheta en el mapa**) o elegir uno existente | — |
| Horarios | Por consultorio: bloques semanales (día, inicio, fin, duración de cita) marcados **automático** o **flexible**; bloquear días (vacaciones) | Choque de horarios entre consultorios: aviso |
| Suscripción | Estado y fecha de vencimiento; cómo pagar (instrucciones manuales **[PENDIENTE]**) | Por vencer; vencida |

### 8.4 Administrador (web, menú lateral)

| Pantalla | Contenido | Estados |
|---|---|---|
| Resumen | Médicos pendientes de aprobar, suscripciones por vencer, citas de hoy | — |
| Médicos | Lista con filtro por estado; dar de alta un médico | Vacío |
| Revisión de médico | Datos y documentos; **aprobar**, **rechazar** (con motivo) o **suspender** | — |
| Consultorios | Lista y mapa; crear o corregir dirección y **chincheta**; fusionar duplicados | — |
| Especialidades | Catálogo editable | — |
| Pagos | Registrar pago manual (médico, monto, moneda, método, referencia, periodo); historial | Errores por campo |
| Pacientes | Búsqueda y bloqueo de cuentas por abuso (**sin acceso al historial clínico**) | — |

### 8.5 Flujos clave a prototipar primero

1. Paciente: buscar → perfil → elegir hora → confirmar → cita creada → cómo llegar.
2. Médico: solicitud pendiente → aceptar o proponer otra hora → el paciente acepta.
3. Médico: configurar horarios de un consultorio con horas automáticas y flexibles.
4. Administrador: aprobar un médico y registrar su pago.

## 9. Tecnología

**La decide el equipo.** Hay dos decisiones independientes: con qué se hace la app (lo que ve el usuario) y con qué se hace el servidor (datos, cuentas, permisos).

### 9.1 La app (Android, iPhone y web)

| | A. Expo (React Native) | B. Flutter | C. Web instalable (PWA) primero |
|---|---|---|---|
| Un solo código para Android, iPhone y web | Sí | Sí | Solo web; las apps de tienda vendrían después |
| Lenguaje | JavaScript / TypeScript, el mismo que usa el equipo en sus webs | Dart (nuevo para el equipo) | JavaScript / TypeScript |
| Versión web | Buena para app y panel de administración | Más pesada al cargar; menos adecuada para web | La mejor |
| Rendimiento en Android modesto | Bueno | Muy bueno | Depende del navegador |
| Notificaciones push | Sí, en Android y iPhone | Sí, en Android y iPhone | En iPhone solo si el usuario la instala en la pantalla de inicio |
| Publicación en Google Play y App Store | Sí | Sí | No (al principio) |
| Coste y velocidad para la versión 1 | Medio | Medio, con curva de aprendizaje | El más bajo y rápido |

### 9.2 El servidor — DECIDIDO: servidor propio con PostgreSQL

Decisión del equipo: **nada de plataformas de terceros como Supabase o Firebase**. Todo el servidor depende solo del equipo.

| Pieza | Propuesta | Por qué |
|---|---|---|
| Base de datos | **PostgreSQL** con la extensión **PostGIS** | Relacional, encaja con el modelo de datos; PostGIS resuelve «consultorios cerca de mí» |
| API | **NestJS** (Node.js + TypeScript), con Fastify como motor interno | Estructura modular, permisos por rol y tareas programadas incluidos; el mismo lenguaje que la app |
| Acceso a datos y migraciones | **Drizzle** (decidido), con migraciones versionadas en SQL | Consultas cercanas al SQL y tablas definidas en TypeScript; los rangos de tiempo, la restricción de solapes, Row Level Security y PostGIS se escriben directamente en las migraciones |
| Cuentas e inicio de sesión | Propio: contraseñas con hash (argon2), sesiones o tokens con caducidad, recuperación de acceso | Sin depender de un proveedor de identidad |
| Permisos | Por rol en la API, y además **Row Level Security de PostgreSQL** para el historial clínico | Si la API tiene un fallo, la base de datos sigue sin entregar historiales ajenos |
| Historial clínico | Notas cifradas y tabla de registro de accesos | Dato sensible (sección 5) |
| Avisos | Cola de trabajos en el propio servidor (por ejemplo pg-boss, que usa el mismo PostgreSQL) | Recordatorios programados sin servicios externos |
| Archivos (fotos, documentos del médico, adjuntos del historial) | **Disco del propio servidor** (decidido), con los adjuntos clínicos cifrados y fuera de la carpeta pública; la API los entrega tras comprobar el permiso. Más adelante se puede pasar a MinIO (compatible con S3, autoalojado) sin cambiar la app | Lo más sencillo para la versión 1 y sin dependencia externa. El disco entra en las copias de seguridad |
| Alojamiento | Servidor propio o VPS, con Docker | Se puede mover de proveedor sin rehacer nada |

**Dependencias externas que no se pueden evitar** (y conviene saberlo desde ya):
- **Notificaciones push en el móvil:** Android solo las entrega a través de Firebase Cloud Messaging de Google, y el iPhone a través del servicio de Apple (APNs). Nuestro servidor envía a esos dos canales; no guardan datos de la app y el aviso puede ir sin datos clínicos («Tienes un cambio en tu cita»).
- **Publicación** en Google Play y App Store, si se hacen apps de tienda.
- **Mapas: MapLibre + OpenStreetMap, alojado en nuestro servidor** (decidido). Coste cero, sin tarjeta ni claves de terceros:
  - **MapLibre** (librería libre) muestra el mapa en Android, iPhone y web desde Expo.
  - Las imágenes del mapa salen de un archivo **PMTiles de Venezuela** (datos de OpenStreetMap, extraídos con Protomaps) servido desde nuestro servidor. Se actualiza de vez en cuando descargando una extracción nueva.
  - La ubicación de cada consultorio se fija **poniendo la chincheta en el mapa** al darlo de alta; no se usa ningún servicio de conversión de direcciones.
  - **«Cómo llegar»** abre la app Google Maps o Waze del teléfono del paciente con las coordenadas: es un enlace, no usa ninguna API de pago.
  - La búsqueda por cercanía la hace nuestro PostgreSQL (PostGIS).
  - OpenStreetMap exige mostrar su atribución en el mapa («© OpenStreetMap»).

**Lo que asume el equipo al no usar una plataforma:** mantener el servidor, las copias de seguridad automáticas (y comprobar que se restauran), las actualizaciones de seguridad, los certificados HTTPS y la vigilancia de caídas.

### 9.3 Recomendación para la app

Con el servidor propio, **A (Expo)** sigue siendo la recomendación para la app: TypeScript de punta a punta, un solo código para Android, iPhone y web, y push nativo. **C (web instalable)** sigue siendo la vía más barata para validar, con la limitación de los avisos en iPhone.

Decisión del equipo sobre la app: **Expo (React Native)**, que genera la app de Android, la de iPhone y la versión web.

### 9.4 Primeras pruebas técnicas

Antes de construir pantallas se comprueban las dos piezas con más riesgo técnico. Cada prueba tiene un criterio de aprobado claro.

**Prueba 1: reservas simultáneas del mismo turno contra PostgreSQL real**
- Base de datos: PostgreSQL real (la misma versión que en producción, con `btree_gist` y PostGIS), no una base simulada ni en memoria.
- Se lanzan muchas reservas a la vez (por ejemplo 50) para el **mismo médico y el mismo turno**, desde pacientes distintos, a través de la API.
- Variantes: el mismo paciente reintentando con la misma clave de idempotencia; un paciente que ya tiene 2 citas activas pidiendo dos turnos a la vez; un turno que se solapa parcialmente; una solicitud vencida cuyo hueco se libera al reservar (caso 7 de 10.6).
- **Aprobado si:** exactamente una reserva ocupa el turno y las demás reciben un error claro de «turno ocupado»; no hay dos filas solapadas en `OCUPACION_AGENDA`; ningún paciente pasa de 3 citas activas; los reintentos idempotentes devuelven la misma respuesta sin crear otra cita.

**Prueba 2: mapa de Venezuela desde el VPS en Android, iPhone y web**
- El archivo PMTiles de Venezuela se sirve desde el VPS por HTTPS, con peticiones por rangos (`Range`) y caché.
- Se muestra con MapLibre en una compilación de desarrollo de Expo (MapLibre no funciona en Expo Go) en un **Android de gama media**, un **iPhone** y la **web**.
- Se comprueba: que el mapa carga y se mueve con fluidez, el tiempo de carga inicial con una conexión lenta, el consumo de datos, que se ven la chincheta del consultorio y la atribución «© OpenStreetMap», y que «Cómo llegar» abre Google Maps o Waze.
- **Aprobado si:** las tres plataformas muestran el mapa desde nuestro servidor sin claves ni servicios de terceros, con una carga aceptable en el Android modesto.

## 10. Turnos, cambios de hora e historial (decidido)

> Decidido el 2026-12-03. El equipo aprueba las propuestas de esta sección, con estas respuestas:

| # | Decisión |
|---|---|
| 1 | El médico tiene **24 horas** para responder a una solicitud, y nunca más allá de 2 horas antes de la cita. Si no responde, vence. |
| 2 | Un paciente puede tener como máximo **3 citas activas** (pendientes o próximas). |
| 3 | Antelación mínima para reservar una hora automática: **1 hora**. |
| 4 | El médico propone cambios **solo en horas flexibles**. En las automáticas solo puede **cancelar, con motivo**. |
| 5 | El paciente tiene **12 horas** para responder a un cambio, y nunca más allá de 1 hora antes de la nueva cita. |
| 6 | El administrador ve cuántas veces **cancela o cambia** cada médico. |
| 7 | El paciente ve **solo un resumen** de su historial: fecha, médico, consultorio y motivo. No ve el contenido de las notas. |
| 8 | Compartir el historial entre médicos queda para **más adelante**. |
| 9 | Las notas clínicas **llevan archivos adjuntos** (análisis, imágenes) desde la versión 1, con las mismas reglas de acceso y cifrado que la nota. |

### 10.1 Cómo se ocupa un turno

- Los **turnos no se guardan uno a uno.** El médico guarda **bloques** de horario: día, hora de inicio y fin, duración de cada cita, tipo automático o flexible y consultorio. Los turnos libres se calculan al vuelo: el bloque, menos las citas que ocupan hueco, menos los días bloqueados (vacaciones).
- **Una cita ocupa el tiempo del médico, no solo el del consultorio.** Así se evita que el mismo médico tenga dos citas a la vez en dos consultorios distintos.
- **Una sola fuente de verdad para la agenda: la tabla `OCUPACION_AGENDA`.** Cada cita activa tiene **exactamente una ocupación vigente** (médico + intervalo). Una *restricción de exclusión* de PostgreSQL impide que dos ocupaciones del mismo médico se solapen. Aunque dos pacientes pulsen a la vez, solo uno gana; el otro ve «Esta hora acaba de ocuparse».
- **Qué estados ocupan agenda:** pendiente, confirmada y cambio propuesto (ver la tabla de 4.1). Al pasar a rechazada, vencida o cancelada, la ocupación se borra en la misma transacción que el cambio de estado.
- Los **bloqueos** del médico (vacaciones, horas sin consulta) también son ocupaciones. Si al crear un bloqueo hay citas en ese tramo, la operación falla y la API devuelve la lista de citas que el médico debe resolver antes.
- **Una solicitud en hora flexible reserva el hueco** mientras el médico decide. Si no responde a tiempo, **vence sola**, el hueco se libera y se avisa al paciente.
- Si el médico cambia su horario, las citas ya hechas **no se borran**: se le avisa de las que quedan fuera del nuevo horario para que las resuelva.
- Todas las horas se guardan con zona horaria (`America/Caracas`).

**Plazos sin solicitudes que nazcan vencidas:**
- Plazo de una solicitud: `vence_en` = el menor entre *creación + 24 h* e *inicio de la cita − 2 h*.
- La API **no admite una solicitud flexible** si su plazo quedaría por debajo de un margen mínimo de respuesta para el médico: **1 hora**, lo que equivale a pedir las horas flexibles con al menos 3 horas de antelación. (confirmado)
- Lo mismo en los cambios: `vence_en` = el menor entre *propuesta + 12 h* y *nueva hora − 1 h*. No se puede proponer una hora cuyo plazo quede por debajo del mismo margen de 1 hora (es decir, a menos de 2 horas vista). (confirmado)
- **Toda respuesta comprueba `vence_en` en el momento**, aunque la tarea programada de vencimientos aún no haya pasado. Si el plazo ya terminó, la API marca la cita como vencida y responde «El plazo para responder terminó».
- **El turno se libera en cuanto vence el plazo, no cuando pasa la tarea.** Si la tarea de limpieza se retrasa, la ocupación de una solicitud o propuesta vencida seguiría en `OCUPACION_AGENDA` y bloquearía reservas. Por eso, **al reservar, solicitar o proponer una hora**, la API, dentro de la misma transacción:
  1. Busca las ocupaciones **de ese médico que se solapan** con el intervalo pedido.
  2. Para cada una que pertenezca a una cita pendiente con `CITA.vence_en` ya pasado, o en cambio propuesto con la propuesta pendiente ya vencida, bloquea la cita y luego su propuesta (el orden de siempre), lee el reloj de la base **después** del bloqueo y vuelve a comprobar estado y plazo.
  3. Si siguen vencidas, las **vence en ese momento**, igual que lo haría la tarea: cita vencida, propuesta vencida, ocupación borrada y aviso creado (con su clave, así que la tarea no lo repetirá después).
  4. Solo entonces inserta la nueva ocupación. Si queda alguna ocupación vigente, la restricción de solapamiento rechaza la reserva como siempre.
- La lista de **horas libres** que ve el paciente trata igualmente como libres los turnos cuyo plazo ya venció, aunque la tarea no haya pasado.
- La tarea programada sigue existiendo para vencer y avisar a tiempo aunque nadie intente ocupar ese turno.

**Cambios en el modelo de datos:** `CITA` añade `medico_id`, `fin`, `vence_en`, `version`, `actor_final` y `motivo_final`. Nueva tabla `OCUPACION_AGENDA` (`medico_id`, `intervalo`, `cita_id` o `bloqueo_id`, con restricción de exclusión por médico). Nueva tabla `BLOQUEO`. `HORARIO` añade `duracion_minutos`.


### 10.2 Cómo se acepta un cambio de hora

1. El médico abre una cita y pulsa **«Proponer otra hora»**. Elige una hora libre suya y puede escribir un motivo.
2. En **una sola transacción**: se crea la propuesta en `CAMBIO_CITA`, la **ocupación de la cita se mueve** del intervalo original al propuesto y la cita pasa a *cambio propuesto*. Si el intervalo propuesto ya está ocupado, la restricción hace fallar todo: **no se crea la propuesta y la cita conserva su hora y su ocupación originales**. El médico ve «Esa hora ya no está libre».
3. El paciente recibe un aviso y elige una de dos opciones:
   - **Aceptar:** la cita copia la nueva hora (y el consultorio, si cambió) y queda **confirmada**. La ocupación ya estaba en la nueva hora.
   - **Rechazar:** la cita queda **cancelada** (actor: paciente; motivo: cambio no aceptado), se borra la ocupación y se le ofrece buscar otra hora con ese médico.
4. Si el paciente **no responde** a tiempo, la propuesta queda **vencida** y la cita también pasa a **vencida**, con aviso a los dos. Se borra la ocupación.
5. Queda **historial de todas las propuestas** (quién, cuándo, de qué hora a qué hora y el motivo), útil ante reclamaciones.

Versión 1 sin contraoferta: el paciente no propone otra hora; si no le sirve, rechaza y reserva de nuevo.

**Cambios en el modelo de datos:** nueva tabla `CAMBIO_CITA` (`cita_id`, `inicio_anterior`, `fin_anterior`, `inicio_propuesto`, `fin_propuesto`, `medico_consultorio_propuesto_id` para poder proponer otro consultorio, `motivo`, `estado`: pendiente, aceptado, rechazado, vencido o **retirado** (la cita se canceló mientras la propuesta estaba pendiente), `vence_en`, `respondido_en`). **Como mucho una propuesta pendiente por cita** (índice único parcial sobre `cita_id` cuando `estado` = pendiente).

**Cómo termina cada propuesta** (cita, propuesta y ocupación se actualizan juntas, en una transacción):

| Acción | Cita | Propuesta | Ocupación |
|---|---|---|---|
| El paciente acepta | Confirmada, con la nueva hora | Aceptado | Se queda en la nueva hora |
| El paciente rechaza | Cancelada (cambio no aceptado) | Rechazado | Se borra |
| Vence el plazo | Vencida | Vencido | Se borra |
| El paciente o el médico cancelan la cita | Cancelada | **Retirado** | Se borra |

**Orden de bloqueo único:** toda operación que toca una cita con propuesta (aceptar, rechazar, cancelar, vencer) bloquea **primero la fila de `CITA` y después la de su propuesta pendiente en `CAMBIO_CITA`** (`FOR UPDATE`). **Solo después de tener los bloqueos** lee el reloj de la base de datos (`clock_timestamp()`, no la hora de inicio de la transacción) y comprueba los dos estados y el plazo; entonces actualiza cita, propuesta y ocupación. Así, una aceptación que empezó a tiempo pero se quedó esperando el bloqueo hasta después del plazo se rechaza. Al usar todas el mismo orden, no hay bloqueos cruzados, y la operación que llega segunda ve el estado final y responde en consecuencia.


### 10.3 Quién puede acceder al historial

De más a menos acceso:

| Quién | Acceso |
|---|---|
| Médico que escribió la nota | Lee y añade notas de **sus** pacientes. **No borra ni edita** una nota firmada: añade una corrección enlazada, y la original se conserva. |
| Otro médico de la plataforma | **Nada**, salvo que el paciente lo autorice expresamente (permiso revocable). Queda para más adelante. |
| El propio paciente | **Solo un resumen:** fecha, médico, consultorio y motivo de cada consulta. No ve el contenido de las notas ni los adjuntos. |
| Administrador | **Nada.** Gestiona cuentas, pero no lee historiales. |
| Equipo técnico | Sin acceso al contenido: las notas van **cifradas**. |

**Auditoría:** cada acceso queda registrado en `ACCESO_HISTORIAL` con quién, cuándo, de qué paciente y **qué se abrió**:

| Tipo de acceso | Objeto |
|---|---|
| `resumen_paciente` | El paciente abre su propio resumen (no se abre ninguna nota) |
| `nota` | Una nota concreta (`nota_id`) |
| `adjunto` | Un archivo concreto (`adjunto_id`) |

El registro es de **solo escritura**: el usuario de base de datos de la API puede insertar, pero no modificar ni borrar.

**Servir un adjunto:** el servidor comprueba el permiso **sobre la nota a la que pertenece** (que sea del médico tratante), registra qué archivo entregó y lo envía. Nunca hay un enlace público ni permanente al archivo.

Los intentos **denegados** también se registran (`resultado` = denegado), para detectar accesos indebidos. Como la Row Level Security oculta los archivos ajenos, la API puede no ver ni el adjunto ni su paciente. Por eso el registro de un intento denegado guarda **lo que se sabe con certeza**: actor, tipo de recurso, **identificador solicitado** (`recurso_solicitado_id`, tal como llegó en la petición), fecha y resultado. Las referencias verificadas (`paciente_id`, `nota_id`, `adjunto_id`) quedan **vacías** si no se pudieron comprobar. La respuesta es la misma, «no encontrado», para un archivo ajeno y para uno inexistente. El registro de auditoría se escribe con un permiso propio que no depende de poder ver el recurso.

Si se suspende a un médico, pierde el acceso a la app, pero sus notas **se conservan** (no se borran) y siguen ligadas al paciente.

**Firma de la nota y adjuntos:**
1. La nota nace como **borrador**, visible solo para su autor. El médico escribe y sube adjuntos.
2. Cada adjunto tiene estado `subiendo`, `listo` o `fallido`. La subida se puede reintentar.
3. **Solo se puede firmar cuando todos los adjuntos están `listo`** (los fallidos se reintentan o se quitan). Al firmar se guarda la huella (SHA-256) de cada archivo: la versión firmada queda definida por la nota y esos archivos exactos.
4. Una nota firmada no admite cambios ni adjuntos nuevos. Para añadir algo se crea una **nota de corrección** enlazada (`corrige_a`), con sus propios adjuntos.

**Cambios en el modelo de datos:** `NOTA_CLINICA` añade `medico_id`, `paciente_id`, `estado` (borrador o firmada), `firmada_en` y `corrige_a`. Nueva tabla `ADJUNTO` (`nota_id`, nombre, tipo, tamaño, `estado`, `sha256`, ruta cifrada en el almacenamiento propio, `subido_en`). Nueva tabla `ACCESO_HISTORIAL` (`usuario_id`, `tipo_acceso`, `recurso_solicitado_id`, `resultado`: permitido o denegado, fecha; y `paciente_id`, `nota_id` o `adjunto_id` como referencias verificadas, vacías en un intento denegado que no pudo comprobarlas). Para el futuro, la tabla `PERMISO_HISTORIAL` (paciente → médico, con fecha de revocación).

**Adjuntos:** los sube el médico a una nota, se guardan cifrados en nuestro servidor y solo los abre el médico tratante. Cada descarga queda registrada en `ACCESO_HISTORIAL` con el archivo concreto. Límites: **PDF, JPG y PNG, hasta 10 MB por archivo** (confirmado). Como el móvil puede tener mala conexión, la subida debe poder reintentarse.

### 10.4 Reglas que aplica el servidor (no la app)

**Límite de 3 citas activas por paciente**
- **Activas:** una cita cuenta para el cupo si cumple las tres condiciones:
  1. Su estado es pendiente, confirmada o cambio propuesto.
  2. El **fin de su ocupación vigente** (`OCUPACION_AGENDA`) está en el futuro, **no** la hora de `CITA`. En un cambio propuesto, la ocupación ya está en la hora nueva: aunque la hora original pase, la cita sigue contando mientras tenga un turno futuro reservado.
  3. Su plazo **no ha vencido**: una solicitud pendiente con `CITA.vence_en` ya pasado, o un cambio propuesto con `CAMBIO_CITA.vence_en` ya pasado, **no cuenta**, aunque la tarea de vencimientos aún no la haya marcado.
- Si el médico olvida marcar una cita pasada como atendida, no bloquea al paciente, porque su ocupación ya terminó. A las 8 p. m. recibe un solo aviso si le quedan citas de ese día sin cerrar.
- Comprobar el límite y crear la cita ocurre en **una sola transacción**, que primero bloquea la fila del paciente (`SELECT … FOR UPDATE`). Dos solicitudes simultáneas del mismo paciente se ejecutan una detrás de otra, y la segunda ve ya la primera: nunca se supera el máximo.

**Reintentos seguros (idempotencia)**
- Cada operación que crea o cambia algo (reservar, solicitar, aceptar o rechazar un cambio, cancelar, subir un adjunto, firmar) lleva una **clave de idempotencia** generada por el móvil.
- El servidor guarda la clave con el resultado en la misma transacción. Si el móvil reintenta con la misma clave, por ejemplo porque se perdió la respuesta por mala conexión, recibe **el resultado original** y no se crea nada dos veces.
- Si llega la misma clave con datos distintos, el servidor responde con un error. Las claves caducan a las 24 horas.

**Cambios en el modelo de datos:** nueva tabla `IDEMPOTENCIA` (`usuario_id`, `clave`, `operacion`, huella de la petición, respuesta guardada, `creada_en`, `expira_en`; única por usuario y clave).

### 10.5 Integridad del modelo (reglas en la base de datos)

- `MEDICO.usuario_id` y `PACIENTE.usuario_id` son **clave primaria**: un usuario tiene como mucho un perfil de cada tipo.
- `MEDICO_ESPECIALIDAD` materializa la relación muchos a muchos (clave primaria: médico + especialidad).
- `MEDICO_CONSULTORIO`: el par **médico + consultorio es único**.
- **Coherencia del médico en toda la cadena**, con claves foráneas compuestas:
  - `CITA (medico_consultorio_id, medico_id)` → `MEDICO_CONSULTORIO (id, medico_id)`: el médico de la cita es el del consultorio.
  - `CAMBIO_CITA (medico_consultorio_propuesto_id, medico_id)` → `MEDICO_CONSULTORIO (id, medico_id)` y `CAMBIO_CITA (cita_id, medico_id)` → `CITA (id, medico_id)`: solo se propone otro consultorio del mismo médico.
  - `OCUPACION_AGENDA (cita_id, medico_id)` → `CITA (id, medico_id)` y `(bloqueo_id, medico_id)` → `BLOQUEO (id, medico_id)`: la ocupación siempre es del médico correcto. Además, exactamente uno de `cita_id` o `bloqueo_id`, y como mucho una ocupación por cita.
  - `NOTA_CLINICA (cita_id, medico_id, paciente_id)` → `CITA (id, medico_id, paciente_id)`: la nota es del médico y del paciente de esa cita.
- Los estados son tipos enumerados de PostgreSQL; no se admiten textos libres.

### 10.6 Casos de validación

Cada caso tiene un resultado definido y una regla que lo garantiza. Serán pruebas automáticas de la API contra un PostgreSQL real, con peticiones simultáneas.

| # | Caso | Resultado esperado | Regla que lo garantiza |
|---|---|---|---|
| 1 | Una **reserva** y una **propuesta de cambio** compiten por el mismo turno del mismo médico | Gana la operación que confirma primero. Si gana la reserva, la propuesta falla con «Esa hora ya no está libre» y la cita original **conserva su hora, su estado y su ocupación**. Si gana la propuesta, la reserva falla con «Esta hora acaba de ocuparse». Nunca hay dos ocupaciones solapadas. | Restricción de exclusión en `OCUPACION_AGENDA`; mover la ocupación, crear `CAMBIO_CITA` y cambiar el estado ocurren en **una sola transacción** (10.1, 10.2) |
| 2 | El paciente **acepta un cambio justo al vencer** | El plazo se mide con el **reloj del servidor de base de datos**, nunca con el del móvil. Aceptar es válido solo si *ahora < `vence_en`*, con «ahora» leído **después** de obtener los bloqueos. La API bloquea primero la `CITA` y luego la propuesta (`FOR UPDATE`) y comprueba estados y plazo; la tarea de vencimientos y la cancelación usan el mismo orden y solo actúan sobre propuestas aún pendientes. Variante: una aceptación que llega a tiempo pero espera el bloqueo hasta después del plazo **se rechaza**. Gana quien bloquea primero y el otro ve el estado final: o queda confirmada, o el paciente recibe «El plazo para responder terminó». | Bloqueo de fila + comprobación de `vence_en` dentro de la transacción (10.1); transición única desde «cambio propuesto» (4.1) |
| 3 | Un paciente con 2 citas activas envía **dos solicitudes a la vez** por su tercer cupo | Se crea **una**; la otra recibe «Ya tienes 3 citas activas». Si el móvil reintenta la que sí entró, con la misma clave, recibe la misma cita, no una nueva. | Bloqueo de la fila del paciente (`FOR UPDATE`) antes de contar y crear; tabla `IDEMPOTENCIA` (10.4) |
| 4 | **Otro médico** intenta descargar un adjunto que no es suyo | Respuesta **«no encontrado»**, sin confirmar que el archivo existe, y **no se entrega ningún byte**. La misma respuesta que para un archivo inexistente. El intento queda registrado como **denegado** en `ACCESO_HISTORIAL` con el actor, el identificador solicitado y la fecha, aunque la API no pueda ver el adjunto. | La API comprueba adjunto → nota → médico tratante; además, **Row Level Security** en `NOTA_CLINICA` y `ADJUNTO` con el usuario de la petición, para que un fallo de la API tampoco lo entregue; auditoría con `recurso_solicitado_id` y referencias opcionales (10.3) |
| 5 | Un paciente con 3 citas activas tiene una en **cambio propuesto**: su **hora original ya pasó** y la propuesta sigue pendiente, para una hora futura. Intenta reservar otra | Se rechaza con «Ya tienes 3 citas activas»: la cita sigue contando por su ocupación vigente (la hora nueva). Si la propuesta **vence** sin respuesta, deja de contar aunque la tarea de limpieza no haya pasado, y la reserva se admite. | Conteo por el fin de `OCUPACION_AGENDA` y por el plazo de `CAMBIO_CITA.vence_en` (10.4) |
| 6 | Se **anula** el único pago que cubre hoy a un médico | Desde ese momento no se admiten reservas nuevas con ese médico; registrar el pago correcto para el mismo período vuelve a habilitarlas. Un pago que empieza el mes que viene no habilita reservas hoy. | Vigencia calculada al consultar con pagos no anulados que cubren hoy; exclusión de solapes solo entre pagos no anulados (4.2, 4.5) |
| 7 | Con la **tarea de vencimientos detenida**, una solicitud pendiente supera su plazo y otro paciente intenta reservar ese mismo turno | La reserva **se admite**: la API vence la solicitud en esa misma transacción (cita vencida, ocupación liberada y aviso al primer paciente) y crea la nueva. Cuando la tarea vuelve, no repite el vencimiento ni el aviso. | Vencimiento al reservar (10.1); clave de evento única de `AVISO` (4.4) |
| 8 | Una cita confirmada y con recordatorio ya enviado se **reprograma** y el paciente acepta | Llega una **nueva confirmación** para la hora nueva, y su recordatorio se envía 24 h antes de esa hora. Un recordatorio pendiente de la hora original se descarta y no llega. | `CITA.version` en la clave de evento; la tarea comprueba la versión antes de enviar (4.4) |

## 11. Pendiente

- [x] Nombre provisional: Clinic.
- [x] Estilo visual y colores: propio, inspirado en la plantilla Curava (`DESIGN.md`).
- [ ] Logo y textos.
- [x] Qué pasa al vencer la suscripción (4.2).
- [x] Días de gracia al vencer la suscripción: ninguno; las solicitudes pendientes siguen su curso (4.2, confirmado).
- [x] Compartir historial entre médicos: más adelante (10).
- [x] Servidor: propio con PostgreSQL (9.2).
- [x] Tecnología de la app: Expo (9.1).
- [x] Framework de la API: NestJS (9.2).
- [x] Ocupación de turnos, cambio de hora y acceso al historial (sección 10).
- [x] Límites de los adjuntos: PDF, JPG y PNG, hasta 10 MB (10.3).
- [x] Antelación para que el paciente cancele: 2 horas (4.1).
- [x] Margen mínimo de respuesta de 1 hora, confirmado: horas flexibles con al menos 3 horas de antelación y cambios propuestos con al menos 2 horas (10.1).
- [x] Mapa: MapLibre + OpenStreetMap alojado en nuestro servidor; «Cómo llegar» abre Google Maps o Waze (9.2).
- [x] Acceso a datos y migraciones: Drizzle (9.2, decisión de la versión 1).
- [x] Archivos: disco privado del propio servidor, adjuntos clínicos cifrados (9.2, decisión de la versión 1).
- [x] Avisos en la versión 1: bandeja dentro de la app como fuente de verdad; push genérico solo en móvil; push en navegador como integración posterior (4.4).
- [x] Push en móvil: envío directo a FCM y APNs, sin Expo Push Service (4.4).
- [ ] Revisión legal del tratamiento de datos médicos.
