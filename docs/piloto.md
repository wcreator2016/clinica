# Piloto de Sanu: alcance, criterios de salida y métricas

> Estado: borrador del 15 de diciembre de 2026, a partir de la evaluación de producto, desarrollo y QA.
> Para qué sirve: que desarrollo, soporte y QA evalúen la misma versión con los mismos criterios.
> Lo que describe el producto en general está en `PRODUCT.md`; las reglas de negocio, en `docs/proyecto.md`.

## 1. Qué queremos demostrar

Que, **semana tras semana**, en una zona concreta:

1. El paciente encuentra una hora libre y **recibe atención** (la cita se marca como atendida).
2. El profesional mantiene su disponibilidad al día y tiene motivos para **seguir usando y pagando** la agenda.

Abrir más categorías antes de demostrar esto daría un directorio más grande sin mejorar la probabilidad de que el paciente consiga atención.

## 2. Alcance

| Entra en el piloto | Piloto cerrado, aparte | Fuera |
|---|---|---|
| Reserva inmediata **en consultorio** (consulta médica) | **Traslados programados**: grupo cerrado de proveedores, con sus propias métricas | **Historial clínico** (ver sección 6) |
| Reserva inmediata **a domicilio** (un servicio recurrente, por ejemplo fisioterapia, si hay oferta suficiente) | **Servicio técnico biomédico**: grupo cerrado, con sus propias métricas | Horas «flexibles» que confirma el profesional (`CITAS_FLEXIBLES` vacío) |
| Directorio de clínicas, farmacias, laboratorios y centros de imagen de la zona | | Cobro automático, anticipo del paciente, push del navegador |
| Suscripción de prueba con cobro manual, un plan simple | | Valoraciones de profesionales |

**Zona**: una ciudad o un corredor donde ya haya acceso a proveedores. La unidad de expansión es una zona donde el paciente tiene **una alternativa real** cuando su primera opción no está disponible. *Pendiente de decidir: cuál.*

## 3. Criterios de salida (QA)

Se comprueban con **datos sintéticos**, con **ambos roles** (paciente y profesional, más el administrador donde aplique), **en navegador y en un teléfono Android físico**. Un recorrido está cerrado cuando todos sus criterios se cumplen en los dos.

### R1. Consultorio y domicilio: reservar, reprogramar y cancelar

| # | Criterio |
|---|---|
| 1.1 | El paciente reserva una hora en consultorio; queda **confirmada** al instante y el profesional la ve en su agenda con el **mismo** día, hora, consultorio y modalidad. |
| 1.2 | El paciente reserva a domicilio con una dirección **dentro** de la zona: se le informa la cobertura **antes** de confirmar y la cita queda confirmada con la modalidad «a domicilio». |
| 1.3 | Con una dirección **fuera** de la zona no se puede reservar, y el mensaje lo explica. |
| 1.4 | El profesional ve la dirección exacta solo cuando la cita está confirmada. |
| 1.5 | El profesional propone otra hora; el paciente la acepta y ambos ven la nueva hora; día, hora y modalidad se conservan donde no cambiaron. Si el paciente no responde, el plazo vence y la cita conserva su estado según las reglas. |
| 1.6 | El paciente cancela con más de 2 horas de antelación; ambos ven «cancelada» con su actor y motivo. Con menos de 2 horas no se puede. |
| 1.7 | Tras la cita, el profesional la marca como **atendida** o **no asistió**, y el paciente ve el mismo estado. |
| 1.8 | La agenda bloquea el margen de traslado antes y después de cada visita a domicilio. |

### R2. Conexión inestable

| # | Criterio |
|---|---|
| 2.1 | Se corta la red justo después de pulsar «Reservar»; al recuperarla y reintentar, existe **una sola** cita (clave de idempotencia). |
| 2.2 | Al volver a abrir la app, la sesión sigue activa y la cita aparece en «Mis citas» con su estado real. |
| 2.3 | Si la reserva no se pudo completar, la pantalla lo dice y permite reintentar; nunca muestra «confirmada» sin la respuesta del servidor. |
| 2.4 | La carga de direcciones del paciente se puede reintentar si falla. |

### R3. Operación

| # | Criterio |
|---|---|
| 3.1 | El administrador aprueba un profesional; a partir de ese momento aparece en el buscador y en el mapa. |
| 3.2 | El profesional publica su horario; el paciente ve esas horas libres en su ficha. |
| 3.3 | Si el profesional pausa un consultorio («Atiendo aquí»), ese consultorio deja de ofrecer horas nuevas; las citas confirmadas se mantienen y el paciente las sigue viendo. |
| 3.4 | Si vence la suscripción con citas confirmadas: deja de aparecer y no admite reservas nuevas, las confirmadas se mantienen para ambos y las solicitudes pendientes siguen su curso. |
| 3.5 | El administrador registra un pago manual y la suscripción vuelve a estar vigente. |

### R4. Presupuestos (traslados y técnica)

| # | Criterio |
|---|---|
| 4.1 | El cliente pide un traslado; la pantalla dice desde el principio que es **programado** y da el canal para una urgencia (también en la app nativa). |
| 4.2 | Un proveedor cotiza; el cliente acepta; ambos ven el mismo estado y el resto de proveedores deja de poder cotizar. |
| 4.3 | El cliente cancela; ambos ven «cancelada». Con proveedor ya elegido, cancela con motivo o marca el servicio como cumplido. |
| 4.4 | Cada cuenta ve solo lo que le corresponde: un proveedor no ve los datos de contacto del cliente antes de que acepte su presupuesto. |
| 4.5 | Si ningún proveedor responde, la solicitud caduca y el cliente lo sabe. |

## 4. Antes de abrir: operación observable

| # | Pendiente | Estado |
|---|---|---|
| O1 | Registros con un identificador por petición, para seguir una reserva de punta a punta | Hecho y publicado (`x-request-id`, una línea JSON por petición en journald) |
| O2 | Los registros **nunca** guardan motivos de consulta, direcciones ni datos de salud | Hecho: ruta como patrón, sin cuerpos ni consultas; errores sin el detalle de PostgreSQL. Con prueba |
| O3 | Alertas de reservas fallidas, avisos demorados y la tarea de vencimientos detenida | Hecho en código: `/salud` responde 503 con el problema, también con correos de avisos sin salir hace más de 15 minutos. Falta el vigilante (O6) |
| O4 | Quién atiende cada alerta y en qué plazo | Decidido el 16 de diciembre: el responsable del piloto, en menos de 1 hora de día y a primera hora las de la noche |
| O5 | Restaurar una copia de seguridad en un entorno aparte y comprobar que la app funciona con ella | Hecho el 15 de diciembre en el servidor (`ops/probar-restauracion.sh`). Repetir una vez al mes y tras cada migración |
| O6 | `/salud` vigilado desde fuera | Hecho el 16 de diciembre: UptimeRobot vigila la web y `/api/salud` cada 5 minutos y avisa por correo |
| O7 | Correo de avisos activo (Resend y correo del administrador) | Hecho y publicado el 16 de diciembre: Resend con sanuapp.com verificado; avisos importantes y recordatorio por correo; nunca a cuentas de demostración |

Cómo se usa todo esto: `docs/operacion.md`.

## 5. Métricas

**Indicador principal**: citas **atendidas** por semana en la zona del piloto.

| Métrica | Para qué |
|---|---|
| Búsquedas sin disponibilidad | Dónde falta oferta |
| Conversión de búsqueda a reserva | Si el paciente encuentra lo que busca |
| Cancelaciones por actor (paciente, profesional, sistema) | Quién falla y por qué |
| Citas «no asistió» | Si la confirmación sirve de algo |
| Profesionales con horarios publicados en las próximas 2 semanas | Si la oferta se mantiene al día |
| Profesionales que renuevan la suscripción | Si la agenda les vale lo que cuesta |
| Presupuestos: tiempo hasta la primera respuesta y servicios cumplidos | Por separado en traslados y técnica |

Se ven en el panel del administrador, en la pestaña **Métricas** (`/admin`), filtradas por zona (ciudad) y período, con una tabla semana a semana. Notas:

- **Búsquedas:** se registran desde la migración `0019`, de forma anónima. Se guardan solo los filtros elegidos de listas cerradas y cuántos resultados tenían hora libre; nunca el texto escrito, el usuario ni la ubicación. Se borran a los 180 días. Un listado sin filtros no cuenta como búsqueda.
- **Conversión:** es aproximada (reservas ÷ búsquedas de las mismas semanas), porque no se sigue a cada persona. Se muestra a partir de 30 búsquedas.
- **Zona:** cuenta las citas por la ciudad del consultorio, también las de domicilio.

## 6. Historial clínico

Antes de construirlo, validar que los profesionales usan Sanu para administrar su agenda durante varias semanas. El historial añade otra responsabilidad operativa: acceso por profesional, auditoría, retención y restauración de información sensible. En el piloto solo se guardan los datos necesarios para coordinar y completar la atención.

Mientras no exista, **la web no debe prometerlo**: en los planes y en la página de Sanu Pro figura como «(próximamente)».

## 7. Orden de trabajo

1. Este documento y `PRODUCT.md` al día. *(Hecho.)*
2. QA de R1 a R4 en navegador, y arreglar lo que falle. *(Hecho en navegador, ver sección 8.)* Falta la pasada en el teléfono físico.
3. Operación observable (sección 4). *(Hecho.)*
4. Panel de métricas (sección 5). *(Hecho.)*
5. Decisiones del negocio: zona, servicio recurrente, plan y precio de la suscripción de prueba.

## 8. Resultado de la QA en navegador (15 de diciembre de 2026)

Base local con datos sintéticos (`db:demo` y `db:paciente-prueba`), web en el navegador y API con sus pruebas de integración (136, todas en verde, incluidas las nuevas de `apps/api/test/piloto.test.ts`). **Falta la pasada en un Android físico.**

| Criterio | Resultado | Cómo se comprobó |
|---|---|---|
| 1.1 Reserva en consultorio, mismo estado para los dos | Pasa | Navegador + prueba `respuestas` |
| 1.2 Domicilio dentro de la zona, cobertura antes de confirmar | Pasa (corregido) | Navegador. El resumen antes de «Reservar» ahora dice «A domicilio · *dirección* · dentro de su zona», y la confirmación nombra la dirección en vez de «en tu casa» |
| 1.3 Fuera de la zona no se reserva | Pasa | Navegador: «Fuera de cobertura», explicación, enlace a otros profesionales y botón bloqueado |
| 1.4 Dirección exacta solo con la cita confirmada | Pasa | API: la agenda de la profesional muestra dirección y referencia de la cita confirmada; prueba `domicilio` |
| 1.5 Proponer otra hora, aceptar, vencer | Pasa | Pruebas `respuestas` (15 casos); en «Mis citas» se ve la propuesta con «Aceptar nueva hora» y «Mantener mi hora» |
| 1.6 Cancelar con más de 2 h; con menos, no | Pasa | Navegador: pasa a «Anteriores» como «Cancelado por el paciente» y libera el cupo; prueba de cancelación |
| 1.7 Atendida / no asistió | Pasa | Prueba «marcar resultado» |
| 1.8 Margen de traslado antes y después | Pasa | Prueba `domicilio` |
| 2.1 Se pierde la respuesta de «Reservar»: una sola cita | Pasa | Navegador: el servidor creó la cita, la respuesta se perdió, el reintento usó la **misma** clave y existe una sola cita |
| 2.2 Sesión y cita tras volver a abrir | Pasa | Navegador: tras recargar, la cita aparece una vez, confirmada |
| 2.3 Nunca «confirmada» sin respuesta del servidor | Pasa | Navegador: «No hay conexión con el servidor…» y el botón sigue disponible |
| 2.4 Reintentar la carga de direcciones | Pasa | Código y QA anterior |
| 3.1 Aprobar → aparece y se puede reservar | Pasa | Prueba `profesionales` |
| 3.2 Horario publicado → horas libres | Pasa | Prueba `horarios` |
| 3.3 Pausar un consultorio | Pasa | Prueba nueva `piloto` |
| 3.4 Suscripción vencida con citas confirmadas | Pasa | Prueba nueva `piloto` |
| 3.5 Pago manual reactiva la suscripción | Pasa | Prueba `profesionales` |
| 4.1 Traslado programado y canal de urgencia | Pasa (corregido) | El aviso «Ante una emergencia, llama al 911» está ahora también en la primera pantalla de Traslados y en la app nativa |
| 4.2 Cotizar y elegir | Pasa | Prueba `servicios` |
| 4.3 Cancelar o cumplir | Pasa (corregido) | Con el presupuesto elegido, el cliente marca el servicio como cumplido o lo cancela con motivo. El proveedor recibe un aviso y ve el motivo; si se cancela, deja de ver la dirección y el teléfono. Prueba en `servicios` y comprobado en el navegador |
| 4.4 Privacidad del contacto | Pasa | Prueba `servicios` |
| 4.5 Nadie responde | Pasa (corregido) | A los 14 días (o al pasar la fecha) la solicitud pasa a «vencida» y el cliente recibe un aviso, uno solo: si nadie respondió o si no eligió presupuesto. La ficha le ofrece publicarla de nuevo. Prueba en `servicios` y comprobado con la tarea local |

### Pendientes que deja la QA

1. ~~Presupuesto elegido sin cierre~~ (4.3): resuelto con el estado «cumplida» y la cancelación con motivo (migración `0018`). Con eso ya se puede medir el cumplimiento de los servicios aceptados.
2. ~~Aviso de solicitud vencida sin respuestas~~ (4.5): resuelto. La tarea de vencimientos avisa una sola vez a quien la pidió, y la ficha ofrece publicarla de nuevo.
3. ~~Mapa del formulario de dirección~~: resuelto. Todos los mapas de la web usan el plano de Sanu; los de los formularios conservan los nombres de las calles.
4. **Teléfono físico**: repetir R1 y R2 en un Android de gama media con red lenta.
