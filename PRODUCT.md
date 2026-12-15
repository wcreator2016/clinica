# Product

<!-- impeccable:product-schema 1 -->

> Actualizado el 15 de diciembre de 2026. El alcance del piloto, sus criterios de aceptación y sus métricas están en `docs/piloto.md`.

## Platform

adaptive

## Stack

- Servidor: servidor propio con PostgreSQL (más PostGIS) y API en NestJS (Node.js con TypeScript, Fastify) y Drizzle para el acceso a datos y las migraciones; nada de plataformas de terceros como Supabase o Firebase. Las reglas de reserva, disponibilidad y cobertura viven en el servidor y en la base de datos, no en la app. Ver `docs/proyecto.md`, sección 9.2.
- App: Expo (React Native) con TypeScript, con un solo código para Android, iOS y web.

## Users

- **Pacientes** en Venezuela: buscan un profesional de salud, reservan una hora desde el móvil (sobre todo Android de gama media, con conexión inestable) y llegan al consultorio con la ruta GPS, o reciben al profesional en casa.
- **Profesionales de salud**: médicos, fisioterapeutas, terapeutas ocupacionales, enfermeros y técnicos radiólogos. Publican sus horarios en uno o varios consultorios o una zona de cobertura a domicilio, y gestionan su agenda, a menudo entre consulta y consulta.
- **Negocios**: clínicas, farmacias, laboratorios y centros de imagen (con ficha en el directorio), y proveedores de traslados programados y de servicio técnico biomédico (que responden solicitudes con presupuesto).
- **Administradores** (el equipo de Sanu): aprueban profesionales y negocios, gestionan el catálogo y registran los pagos de suscripción.

## Product Purpose

Que un paciente en Venezuela consiga atención de salud sin llamar a nadie: encuentra una hora libre real, la reserva con confirmación inmediata y llega al lugar correcto, o sabe con certeza que el profesional llega hasta su casa. Hay éxito cuando la cita se **atiende**, no solo cuando se reserva, y cuando el profesional sigue usando y pagando la agenda semana tras semana.

## Positioning

Disponibilidad real, confirmación y ubicación correcta en un solo lugar. A domicilio responde una pregunta que un mapa no responde: **¿este profesional llega hasta mi casa?**

## Operating Context

- **Tres formas de atención** (ver `docs/propuesta-v3-servicios.md`), que se mantienen separadas en la app:
  - **Reserva inmediata**: el profesional publica horas y el paciente reserva; en consultorio o a domicilio.
  - **Solicitud con presupuesto**: el cliente describe lo que necesita, los proveedores responden con precio y el cliente acepta uno. Hoy: traslados programados en ambulancia y servicio técnico biomédico.
  - **Directorio**: ficha, mapa, horario y contacto de clínicas, farmacias, laboratorios y centros de imagen.
- Un profesional puede atender en varios consultorios (cada uno con dirección, ubicación y horario propios), a domicilio dentro de un radio de cobertura (de 3 a 50 km desde un punto del mapa), o de ambas formas. La agenda reserva su margen de traslado antes y después de cada visita a domicilio.
- Ciclo de una cita: pendiente, confirmada, cambio propuesto, rechazada, vencida, cancelada (con actor y motivo), atendida o no asistió.
- Las horas que confirma el profesional («flexibles») existen en el código pero están desactivadas por defecto (`CITAS_FLEXIBLES`). En el piloto todas las horas son de reserva inmediata.
- El mapa usa MapLibre con el estilo de OpenFreeMap repintado con la paleta de Sanu (sin clave ni datos de la persona); servirlo desde el servidor propio sigue pendiente. «Cómo llegar» abre Google Maps o Waze con las coordenadas.
- Los pagos de suscripción se cobran por fuera (Pago Móvil, transferencia, Zelle, efectivo) en bolívares o dólares y se registran a mano.

## Capabilities and Constraints

- La cuenta es obligatoria para reservar o pedir un presupuesto.
- Alta de profesionales y negocios por autorregistro con aprobación del administrador, según el documento de su colegio o registro.
- Reservas: con al menos 1 hora de antelación; el paciente cancela hasta 2 horas antes; máximo 3 citas activas por paciente. El profesional puede proponer otra hora con al menos 2 horas de antelación. Cada reserva lleva una clave de idempotencia: si la red se corta después de pulsar Reservar, reintentar no crea una segunda cita.
- A domicilio: solo se reserva si la dirección del paciente está dentro de la zona del profesional y hay hueco con su margen. El profesional ve la dirección exacta solo con la cita confirmada.
- Avisos: la bandeja dentro de la app es la fuente de verdad. El correo (Resend) está listo en el código y se activa con su clave. Push del navegador y cobro automático quedan para después.
- Al vencer la suscripción de un profesional: deja de aparecer y no admite reservas nuevas; se conservan sus citas confirmadas y sus solicitudes pendientes siguen su curso; no hay días de gracia.
- Traslados: las emergencias nunca pasan por un flujo de reserva. Toda pantalla de traslados debe decir que la solicitud es programada y cuál es el canal para una urgencia (hoy lo dice el formulario web; falta en la app nativa y en la primera pantalla, ver `docs/piloto.md`).
- **Historial clínico: fuera del piloto.** El modelo de datos existe (notas cifradas, adjuntos y registro de accesos), pero no hay pantallas ni API. No se construye hasta validar que los profesionales usan la agenda durante varias semanas (ver `docs/piloto.md`).
- Debe ser ligera y tolerar cortes de conexión: la lista y la disponibilidad primero, el mapa cuando aporte.
- Sin decidir: valoraciones de profesionales.

## Brand Commitments

Nombre: **Sanu** (sanuapp.com). Estilo luminoso y legible: fondo casi blanco, azul índigo intenso como acento (paleta «Índigo»), cabeceras claras con un toque de color, tarjetas blancas con sombras azuladas y la tipografía Urbanist. La fuente de verdad de los colores son `apps/app/src/tema/paletas.ts` y `tokens.ts`; `DESIGN.md` todavía describe la paleta anterior. Todo en español (Venezuela).

## Evidence on Hand

No hay profesionales, clínicas, testimonios, cifras ni fotos reales. No se deben inventar: el contenido pendiente va como marcador visible y los datos de prueba se marcan como tales.

## Product Principles

1. Una cita atendida, no solo reservada: lo que mide el éxito es que el paciente reciba atención.
2. Una cita confirmada en el menor número de pasos posible.
3. El estado de cada cita siempre está claro y es el mismo para el paciente y para el profesional.
4. Los datos de salud son privados por defecto y no aparecen en los registros técnicos.
5. Funciona bien en un Android modesto con mala conexión.
6. Nada inventado: los datos pendientes se muestran como pendientes y no se promete lo que aún no existe.

## Accessibility & Inclusion

Usuarios de todas las edades, incluidas personas mayores: texto legible, zonas táctiles amplias, el estado no se transmite solo con color y lenguaje claro sin jerga médica innecesaria.
