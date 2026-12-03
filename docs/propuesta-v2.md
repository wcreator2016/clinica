# Propuesta v2: el alcance de SUMA con el estilo de Curava

> Estado: propuesta para revisión. Nace de la revisión de SUMA (sumasalud.app) del 3 de diciembre de 2026.
> Objetivo: una **app web** y una **app móvil** (Android e iPhone) con el alcance de SUMA, sin repetir sus fallos.
> Aspecto: la web mantiene el estilo inspirado en Curava (DESIGN.md); la app móvil usa la misma marca con composición nativa (sección 3).

## 1. Web y móvil con un solo código

Seguimos con Expo: el mismo código da la app web, la de Android y la de iPhone. Un cambio respecto a hoy:

- Las páginas públicas (portada, buscador, perfil de médico, perfil de clínica, farmacias, laboratorios) se **pre-generan** en el servidor para que carguen rápido y salgan en Google. Expo Router lo permite con `web.output: "server"`; hoy está en `single`, que es una sola página en blanco hasta que carga el JavaScript.
- Las zonas privadas (paciente, médico, clínica, farmacia, laboratorio, administración) comparten datos y lógica en web y en móvil, pero cada plataforma tiene su propia composición: en web, barra lateral y rejillas como Curava; en móvil, la composición de la sección 3.2. Expo lo permite con archivos `.web.tsx` para las pantallas que cambian.

## 2. Alcance por fases

### Fase 1: el núcleo

| Quién | Qué |
|---|---|
| Público | Portada; buscador de médicos, clínicas y farmacias con lista y mapa; perfil de médico **con sus horas libres visibles sin iniciar sesión**; perfil de clínica con sus sedes y médicos; páginas «Soy médico», «Soy clínica», «Soy farmacia», «Soy laboratorio» |
| Paciente | Registro (país, estado, ciudad, cédula, teléfono); reservar para sí o para un familiar; mis citas; avisos; perfil y familiares |
| Médico | Registro con cédula, matrícula, profesión y especialidad, dirección del consultorio; agenda; solicitudes; horarios por consultorio; pacientes e historial |
| Clínica | Sedes, médicos de la clínica, servicios |
| Administración | Aprobar médicos, clínicas y farmacias; registrar pagos a mano |
| Precios | Precio de consulta en USD con su equivalente en Bs. a tasa BCV |

Lo que ya está hecho (reserva segura, límite de citas, avisos, historial protegido) se mantiene debajo.

### Fase 2: farmacias y laboratorios

- **Récipe electrónico:** el médico lo emite desde la cita; la farmacia lo consulta con la cédula del paciente y marca lo dispensado.
- **Órdenes de exámenes:** el médico las emite; el laboratorio las ve por cédula y sube el resultado en PDF, que llega al paciente y al médico.
- Catálogo de exámenes del laboratorio con precios; citas en sede o toma a domicilio.
- Planes y suscripciones por tipo de cuenta (médico, clínica, laboratorio; farmacia gratis), con primer mes gratis.

### Fase 3: lo demás de SUMA

- Jornadas de salud con entrada en código QR.
- Asistente IA, limitado a orientar y buscar especialista, nunca a diagnosticar.
- Argentina y Colombia (moneda y ubicaciones).
- Cupones, promociones y banners de farmacias en el récipe.
- Valoraciones de pacientes, solo después de una cita atendida.

## 3. Aspecto

### 3.1 App web: estilo de Curava (decidido)

Se mantiene DESIGN.md tal cual: fondo piedra, tarjetas claras de 20 px, tipografía Urbanist, verde agua como acento, botón principal casi negro, barra lateral estrecha de iconos, cabecera con fecha, buscador y «Reservar cita», y rejilla de tarjetas de médico con fondo pastel, especialidad, consultorio, «Próxima hora» y «Reservar».

Del alcance de SUMA, en web se añaden con ese mismo lenguaje: pestañas «Médicos · Clínicas · Farmacias · Laboratorios», vista de mapa y las páginas «Soy médico / clínica / farmacia / laboratorio».

Sigue vigente lo que DESIGN.md prohíbe hasta decidirlo: estrellas y valoraciones (fase 3, solo tras cita atendida) y consulta por vídeo.

### 3.2 App móvil: nativa con la misma marca (decidido)

Decidido: **nativa con la misma marca**: mismos colores, tipografía y logo que la web, para que se reconozca como el mismo producto, pero con composición de app:
- títulos grandes, barra inferior de 5 pestañas y hojas que suben desde abajo;
- médicos en lista de filas (avatar, nombre, especialidad, próxima hora) en vez de tarjetas con cabecera pastel, para ver más resultados por pantalla;
- elegir hora en una hoja inferior con días y horas, y botón fijo «Reservar» abajo;
- mapa a pantalla completa con la ficha del consultorio en una hoja.

Descartado: otra paleta para el móvil, porque el paciente usa web y móvil y debe reconocer la misma marca en ambas.

## 4. Fallos de SUMA que no repetiremos

- Datos sensibles: cada dato lo filtra el servidor según quién pide, nunca la app.
- Promesas que no se cumplen («miles de profesionales», 5 estrellas con 0 reseñas): solo se muestran cifras reales.
- Fotos de archivo y testimonios inventados: no se usan.
- Carga de 7 a 12 segundos con pantalla de logo: las páginas públicas se pre-generan y no hay pantalla de carga que tape todo.
- Aviso de instalar la app en todas las páginas: se muestra una vez, discreto, y se puede cerrar para siempre.
- Grabación de sesiones (Clarity) sin consentimiento: no se graba nada sin permiso y nunca en zonas con datos de salud.
- Supabase: seguimos con servidor propio y PostgreSQL.

## 5. Decisiones abiertas

| # | Tema | Propuesta por defecto |
|---|---|---|
| 1 | Nombre y logo | Seguir con «Clinic» provisional hasta que se decida; no usar la marca SUMA sin acuerdo con tu colega |
| 2 | Datos reales de SUMA (médicos, clínicas, farmacias) | No importarlos; cada uno se registra de nuevo o con su permiso |
| 3 | Entrar con Google | Sí, además de correo y contraseña (Google solo identifica; los datos siguen en nuestro servidor) |
| 4 | Países | Solo Venezuela en fases 1 y 2 |
