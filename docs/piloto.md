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
| 4.3 | El cliente cancela; ambos ven «cancelada». |
| 4.4 | Cada cuenta ve solo lo que le corresponde: un proveedor no ve los datos de contacto del cliente antes de que acepte su presupuesto. |
| 4.5 | Si ningún proveedor responde, la solicitud caduca y el cliente lo sabe. |

## 4. Antes de abrir: operación observable

| # | Pendiente | Estado |
|---|---|---|
| O1 | Registros con un identificador por petición, para seguir una reserva de punta a punta | Falta |
| O2 | Los registros **nunca** guardan motivos de consulta, direcciones ni datos de salud | Revisar al hacer O1 |
| O3 | Alertas de reservas fallidas, avisos demorados y la tarea de vencimientos detenida | Falta |
| O4 | Quién atiende cada alerta y en qué plazo | Por decidir |
| O5 | Restaurar una copia de seguridad en un entorno aparte y comprobar que la app funciona con ella | Falta (hay respaldo antes de cada migración, nunca se ha probado restaurarlo) |
| O6 | `/salud` vigilado desde fuera | Por revisar |
| O7 | Correo de avisos activo (Resend y correo del administrador) | Pendiente |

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

Se ven en el panel del administrador. *Pendiente de construir.*

## 6. Historial clínico

Antes de construirlo, validar que los profesionales usan Sanu para administrar su agenda durante varias semanas. El historial añade otra responsabilidad operativa: acceso por profesional, auditoría, retención y restauración de información sensible. En el piloto solo se guardan los datos necesarios para coordinar y completar la atención.

Mientras no exista, **la web no debe prometerlo**: hoy los planes y la página de Sanu Pro anuncian «Historial clínico privado». Hay que quitarlo o marcarlo como «próximamente».

## 7. Orden de trabajo

1. Este documento y `PRODUCT.md` al día. *(Hecho.)*
2. QA de R1 a R4 en navegador, y arreglar lo que falle. Después, la pasada en el teléfono físico.
3. Operación observable (sección 4).
4. Panel de métricas (sección 5).
5. Decisiones del negocio: zona, servicio recurrente, plan y precio de la suscripción de prueba.
