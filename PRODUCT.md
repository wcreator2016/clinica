# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Stack

- Servidor: decidido. Servidor propio con PostgreSQL (más PostGIS) y API en NestJS (Node.js con TypeScript) y Drizzle para el acceso a datos y las migraciones; nada de plataformas de terceros como Supabase o Firebase. Ver `docs/proyecto.md`, sección 9.2.
- App: Expo (React Native) con TypeScript, con un solo código para Android, iOS y web.

## Users

- **Pacientes** en Venezuela: buscan un médico de cualquier especialidad, piden cita desde el móvil (sobre todo Android de gama media, con conexión inestable) y llegan al consultorio con la ruta GPS.
- **Médicos**: publican su horario en uno o varios consultorios o clínicas, aceptan, declinan o proponen otra hora para sus citas y llevan el historial de sus pacientes, a menudo entre consulta y consulta.
- **Administradores** (el equipo de la plataforma): aprueban médicos, gestionan consultorios y especialidades y registran los pagos de suscripción.

## Product Purpose

Conectar pacientes con médicos de todas las especialidades para pedir citas online, llegar al consultorio con GPS y que el médico gestione su agenda y su historial clínico en el mismo sitio. Hay éxito cuando un paciente consigue una cita confirmada y llega a la consulta sin llamar a nadie.

## Positioning

Directorio y agenda en uno: cada médico publica su horario por consultorio, con horas de reserva automática y horas flexibles que el médico puede cambiar, y cada cita lleva directamente a la ruta del consultorio correcto.

## Operating Context

- Un médico trabaja en varios consultorios; cada consultorio tiene dirección, ubicación y horario propios.
- Ciclo de una cita: pendiente, confirmada, cambio propuesto, rechazada (el médico declina), vencida (alguien dejó pasar su plazo), cancelada (con actor y motivo), atendida o no asistió.
- El mapa usa MapLibre con OpenStreetMap alojado en el servidor propio (sin coste ni cuentas de terceros); la ubicación del consultorio se fija con una chincheta; «Cómo llegar» abre Google Maps o Waze con las coordenadas.
- Los pagos de suscripción se cobran por fuera (Pago Móvil, transferencia, Zelle, efectivo) en bolívares o dólares y se registran a mano.

## Capabilities and Constraints

- La cuenta es obligatoria para pedir cita.
- Alta de médicos por el administrador, o autorregistro con aprobación.
- Versión 1: la bandeja de avisos dentro de la app es la fuente de verdad en Android, iPhone y web; en móvil un push genérico invita a abrirla; en web no hay push del navegador. Más adelante: push en navegador, correo, cobro automático y anticipo opcional del paciente.
- El historial clínico es un dato sensible: cifrado, visible solo para el médico tratante y con registro de accesos.
- Debe ser ligera y tolerar cortes de conexión.
- Reservas y cancelación: las horas automáticas se reservan con al menos 1 hora de antelación y las flexibles con al menos 3; el paciente cancela hasta 2 horas antes; máximo 3 citas activas por paciente.
- Al vencer la suscripción de un médico: deja de aparecer y no admite reservas nuevas; se conservan sus citas confirmadas, sus solicitudes pendientes siguen su curso y no hay días de gracia.
- El paciente ve solo un resumen de su historial; compartir el historial entre médicos, con permiso del paciente, queda para una versión posterior.
- Sin decidir: valoraciones de médicos.

## Brand Commitments

Nombre provisional: **Clinic**. Estilo visual definido en `DESIGN.md`: sereno, cálido y legible, inspirado en el lenguaje de la plantilla Curava (fondo piedra, tarjetas claras redondeadas, tinta azul, verde agua como único acento, Urbanist), con valores propios y sin copiar su código ni su composición. El logo y los textos están pendientes. Todo en español (Venezuela).

## Evidence on Hand

No hay médicos, clínicas, testimonios, cifras ni fotos reales. No se deben inventar: el contenido pendiente va como marcador visible.

## Product Principles

1. Una cita confirmada en el menor número de pasos posible.
2. El estado de cada cita siempre está claro para el paciente y para el médico.
3. Los datos clínicos son privados por defecto.
4. Funciona bien en un Android modesto con mala conexión.
5. Nada inventado: los datos pendientes se muestran como pendientes.

## Accessibility & Inclusion

Usuarios de todas las edades, incluidas personas mayores: texto legible, zonas táctiles amplias, el estado no se transmite solo con color y lenguaje claro sin jerga médica innecesaria.
