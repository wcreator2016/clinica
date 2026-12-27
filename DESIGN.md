---
name: Clinic
description: Citas médicas en Venezuela con un estilo sereno, cálido y legible.
colors:
  fondo: "#F3F6FA"
  superficie: "#FFFFFF"
  superficie-2: "#EEF2F8"
  linea: "#DCE3EE"
  linea-fuerte: "#B9C4D4"
  tinta: "#0E2A47"
  tinta-hover: "#1C3D63"
  tinta-2: "#33475E"
  tenue: "#56677C"
  sobre-tinta: "#FFFFFF"
  sobre-tinta-suave: "#C6D3E3"
  sobre-tinta-tenue: "#9DB0C6"
  agua: "#8EC5FF"
  agua-hover: "#74B6FF"
  agua-suave: "#E1EFFF"
  agua-borde: "#BCD9FB"
  agua-texto: "#0B5394"
  lavado-cielo: "#DCEBFF"
  lavado-menta: "#E3F4EC"
  lavado-mantequilla: "#FFF1D6"
  lavado-lavanda: "#EDE7FB"
  lavado-rosa: "#FDE4E1"
  estado-pendiente-fondo: "#FBE6BF"
  estado-pendiente-texto: "#7A4F00"
  estado-confirmada-fondo: "#D4EEDB"
  estado-confirmada-texto: "#1D6B3A"
  estado-cambio-fondo: "#D7E4F8"
  estado-cambio-texto: "#1F4F99"
  estado-cerrada-fondo: "#F6DAD5"
  estado-cerrada-texto: "#9B2C1F"
  estado-neutro-fondo: "#E8E7E2"
  estado-neutro-texto: "#3A4152"
  error: "#B42318"
typography:
  display:
    fontFamily: "Urbanist, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  titulo:
    fontFamily: "Urbanist, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.2
  subtitulo:
    fontFamily: "Urbanist, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.3
  encabezado:
    fontFamily: "Urbanist, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.35
  cuerpo:
    fontFamily: "Urbanist, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.5
  cuerpo-sm:
    fontFamily: "Urbanist, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.45
  etiqueta:
    fontFamily: "Urbanist, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.01em"
rounded:
  sm: "10px"
  md: "14px"
  lg: "20px"
  xl: "26px"
  full: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  boton-primario:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.sobre-tinta}"
    typography: "{typography.encabezado}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  boton-primario-hover:
    backgroundColor: "{colors.tinta-hover}"
  boton-secundario:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta}"
    typography: "{typography.encabezado}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  boton-acento:
    backgroundColor: "{colors.agua}"
    textColor: "{colors.tinta}"
    typography: "{typography.encabezado}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "48px"
  boton-acento-hover:
    backgroundColor: "{colors.agua-hover}"
  chip:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta-2}"
    typography: "{typography.cuerpo-sm}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "40px"
  chip-activo:
    backgroundColor: "{colors.agua}"
    textColor: "{colors.tinta}"
    typography: "{typography.cuerpo-sm}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "40px"
  campo:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta}"
    typography: "{typography.cuerpo}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "52px"
  tarjeta:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.lg}"
    padding: "16px"
  tarjeta-cabecera-medico:
    backgroundColor: "{colors.lavado-cielo}"
    rounded: "{rounded.md}"
    height: "96px"
  insignia-estado:
    backgroundColor: "{colors.estado-pendiente-fondo}"
    textColor: "{colors.estado-pendiente-texto}"
    typography: "{typography.etiqueta}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
---

# Design System: Clinic

## Overview

**Sereno, cálido y legible.** Clinic tiene que transmitir calma a un paciente que busca médico y orden a un médico que gestiona su agenda entre consultas. No es una interfaz fría ni una app de moda: es un fondo blanco azulado, tarjetas blancas muy redondeadas, un azul marino para lo importante y un celeste como único acento.

Referencia de partida: la plantilla comercial «Curava» (demo de codeandchill.store). **Clinic toma su lenguaje (paleta cálida, formas redondeadas, tipografía geométrica, lavados pastel detrás de cada médico), no su código, sus ilustraciones ni su composición exacta.** Los valores de este archivo son propios y están ajustados a nuestras reglas de accesibilidad.

Modo de las superficies: casi toda la app es **Operate** (pedir cita, gestionar agenda, administrar). Aquí la marca vive en los detalles precisos (color, radio, ritmo) y no en efectos. Los patrones que el usuario ya conoce de su móvil se respetan.

Plataformas: Expo (React Native) para Android, iPhone y web, con un mismo sistema de tokens. La web del administrador usa los mismos tokens con más densidad.

## Colors

Paleta vigente: **Océano** (elegida el 3 de diciembre de 2026; antes era «Menta»: crema, azul noche y verde agua). Las demás paletas probadas viven en `apps/app/src/tema/paletas.ts`; en desarrollo, la web tiene un selector para compararlas. El acento se sigue llamando `agua` en el código por historia: hoy es celeste.

### Primary
- **Tinta** (`tinta`): texto principal, botones principales, barra de navegación lateral en web. Es el color de la acción: «Reservar», «Confirmar», «Guardar».
- **Tinta secundaria** (`tinta-2`) y **tenue** (`tenue`): texto de apoyo y metadatos. `tenue` sobre `fondo` cumple 4,5:1; no se usa nada más claro para texto.

### Secondary
- **Agua** (`agua`, celeste en Océano): el único acento. Se usa como **relleno** (chip activo, pestaña activa, botón de acento, indicador de selección) siempre con texto `tinta` encima. **Nunca como color de texto sobre fondo claro**: para texto o iconos con acento se usa `agua-texto`.
- **Agua suave** (`agua-suave`): fondo de selección y de avisos no leídos, con borde `agua-borde`.

### Neutral
- **Fondo** (`fondo`): blanco azulado, el lienzo de todas las pantallas.
- **Superficie** (`superficie`, `superficie-2`): tarjetas, campos y hojas inferiores.
- **Línea** (`linea`): separadores y bordes de campos. `linea-fuerte` para bordes discontinuos o que deben verse más.
- **Sobre tinta** (`sobre-tinta`, `sobre-tinta-suave`, `sobre-tinta-tenue`): texto e iconos sobre fondos `tinta` (barra lateral, panel del acceso); todos cumplen 4,5:1.

### Lavados
`lavado-cielo`, `lavado-menta`, `lavado-mantequilla`, `lavado-lavanda` y `lavado-rosa` van **solo detrás de la foto o las iniciales de cada médico**, rotando por médico de forma estable (el mismo médico siempre con el mismo lavado). Dan calidez sin decorar el resto de la interfaz.

### Estados de la cita
Cada estado tiene fondo y texto propios, **siempre con icono y palabra**; nunca se distingue solo por color:

| Estado | Tokens | Icono orientativo |
|---|---|---|
| Pendiente | `estado-pendiente-*` | reloj |
| Confirmada | `estado-confirmada-*` | marca de verificación |
| Cambio propuesto | `estado-cambio-*` | flechas de intercambio |
| Rechazada, vencida, cancelada | `estado-cerrada-*` | círculo con aspa |
| Atendida, no asistió | `estado-neutro-*` | marca o guion |

### Named Rules
- **Un solo acento.** El celeste es la única nota de color de la interfaz; los lavados pastel solo acompañan al médico.
- **El color nunca va solo.** Estados, errores y selección llevan siempre texto o icono además del color.

## Typography

Una sola familia: **Urbanist** (Google Fonts, licencia libre OFL), con `system-ui` como respaldo. Pesos 500 para texto y 600 para títulos; nunca menos de 500 en texto corrido, porque Urbanist en 400 se queda fino en pantallas modestas.

### Hierarchy
- `display` 32 px: título de pantalla principal («Busca tu médico», «Agenda de hoy»).
- `titulo` 24 px: título de pantalla secundaria y nombre del médico en su perfil.
- `subtitulo` 20 px: secciones dentro de una pantalla.
- `encabezado` 17 px: nombre del médico en tarjetas, botones, encabezados de lista.
- `cuerpo` 16 px: **tamaño base**. Todo el texto que hay que leer.
- `cuerpo-sm` 14 px: metadatos (especialidad, consultorio, hora siguiente).
- `etiqueta` 13 px: insignias de estado y contadores. Es el mínimo absoluto.

### Named Rules
- **Base de 16 px.** La plantilla de referencia usa 14 px; Clinic sube a 16 px porque la usan personas mayores.
- **El texto crece con el sistema.** Se respeta el tamaño de letra del teléfono (Dynamic Type y escala de Android); los diseños deben aguantar hasta un 130 % sin cortar textos.
- **Horas y fechas en formato venezolano**: «mar. 24 nov., 10:30 a. m.», cifras alineadas en listas de agenda.

## Layout

- **Móvil primero.** Margen lateral de 16 px, separación entre tarjetas de 16 px, separación entre secciones de 24 a 32 px.
- **Zonas táctiles de al menos 48 × 48 px** (más que el mínimo habitual de 44, por los usuarios mayores), con 8 px entre elementos tocables.
- **Navegación en móvil:** barra inferior con un máximo de 5 destinos por rol.
  - Paciente: Inicio, Mis citas, Ayuda (lo demás se abre desde Inicio).
  - Médico: Agenda, Buscar, Bandeja, Perfil. Negocio: Buscar, Bandeja, Perfil.
- **Navegación en web y tableta:** barra lateral estrecha de color `tinta` con iconos y nombre visible al pasar o al ampliar; el contenido en una columna de hasta 1200 px. El administrador solo usa web.
- **Listas de médicos:** rejilla de 2 a 5 tarjetas en web (estilo Curava); en la app móvil, lista de filas compactas (ver «Web y app móvil»).
- **Respetar las zonas seguras** (muesca, barra de gestos) en Android e iPhone.

### Web y app móvil (decidido el 3 de diciembre de 2026)

Una sola marca (colores, tipografía, logo, formas) con dos composiciones:

- **Web:** el lenguaje inspirado en Curava descrito en este archivo: barra lateral estrecha, cabecera con fecha, buscador y «Reservar cita», pestañas subrayadas, chips de especialidad y rejilla de tarjetas de médico con cabecera pastel.
- **App móvil (Android e iPhone): claro y oscuro «Obsidian Pulse»** (26 de diciembre de 2026; especificación del dueño, sustituye al vidrio de «Cristal» y «Noche»). La mayoría de sus usuarios son personas mayores: manda la facilidad. Paletas `cristal` (claro) y `noche` (oscuro) de `paletas.ts`, que solo usa la app.
  - **Un diseño, dos aspectos.** Claro por defecto; se cambia con la luna o el sol en Inicio y en el registro, o en Perfil → Apariencia. No cambia solo. Se guarda en el teléfono y la app se recarga para aplicarlo.
  - **Pocas palabras:** etiquetas de una a tres palabras, cifras y estados. Sin explicaciones fuera de las fichas.
  - **Azul vivo** (`#1A50FF`, 27 de diciembre de 2026): pedir, confirmar, entrar (`relleno`) y lo elegido (`fondoActivo`: pestaña, chip, día), en los dos aspectos. Las acciones de apoyo («Cómo llegar», «Continuar») van en `tinta`: negro en claro, blanco en oscuro. Lo demás, tarjeta con borde fino.
  - **Inicio** (`componentes/portada-inicio.tsx`): cabecera azul en degradado de borde a borde con la ciudad, el título, el buscador y «Pedir cita» en blanco; debajo, el mapa a todo el ancho y los servicios a color. El mapa crece en los teléfonos altos y «Traslados y técnicos» asoma sobre la barra (con una cita próxima, asoman los servicios), para que se note que hay más abajo. El celeste del degradado, solo donde no lleva texto encima.
  - **Un color por servicio** (`servicios`), el mismo en Inicio y en el mapa de la app: farmacias verde, clínicas rojo, exámenes morado, a domicilio ámbar, traslados celeste; los médicos, azul. El icono va en blanco sobre su cuadro de color y siempre con su nombre.
  - **Tarjetas** de `superficie` con borde `bordeVidrio` de 1 px y radio 24; campos con radio 18; botones, chips y barra, redondos. Arriba, un brillo suave (`componentes/luces.tsx`).
  - **Letra grande:** textos de 16 a 20 px, títulos de 28 a 34 (`tipografiaApp`). Botones principales de 60 px y secundarios de 52; nada que se toque baja de 48.
  - **Barra flotante de cuatro destinos** para el paciente: Inicio, Mapa, Citas y Perfil. En los directorios que se abren desde Inicio sigue marcado Inicio. El médico y el negocio conservan los suyos.
  - **Volver** es siempre el mismo botón redondo con flecha, arriba a la izquierda (`Volver`, en `cristal.tsx`).
  - **Primera vez:** registro con mapa animado (`entrar.tsx`), «Explorar sin cuenta» y, tras crear la cuenta, una sola pantalla para la ciudad y los avisos (`bienvenida.tsx`). La ciudad vale también sin cuenta (`datos/ciudad.ts`).
  - **Pedir cita, en dos pasos** (`pedir.tsx`): qué necesitas (buscador, profesión, «¿No sabes cuál?» en ámbar y ocho especialidades) y con quién (filtros y tarjetas). La hora se elige en la ficha, con el resumen y «Confirmar cita» fijos abajo.
  - **El invitado confirma una sola vez:** tras entrar o crear la cuenta, su hora se reserva sola. A domicilio no: antes elige la dirección.
  - **Precio** siempre «USD 40» y, con tasa, «Bs. 2.180 BCV» (`Precio`); sin tarifa, «A consultar». Horas de Caracas.
  - **Ámbar** (`ambar`) para orientar y para «A domicilio»; **verde** (`verde`) para hoy, verificado y confirmado.
  - Al cargar, huecos con la forma de lo que llega (`Esqueleto`), no una rueda.
  - **Lugares** (`componentes/lugar-app.tsx`): tocar la tarjeta abre la ficha y la flecha lleva hasta él. «Abierto», «Cerrado» o «24 horas» salen del horario escrito y la hora de Caracas; si no se entiende, no se dice nada. La distancia se calcula en el teléfono y solo tras tocar «Más cerca» o el GPS.
  - **Mapa:** abre en la ciudad de la persona. La ficha de un lugar lleva el mapa arriba, con volver y compartir encima.
  - **Citas:** Próximas y Pasadas. «Reprogramar» abre la ficha del profesional; la hora nueva sustituye a la anterior en un solo paso (`reemplaza` en `POST /citas`) y, si falla, se conserva la que tenía.
  - **Filtros:** nunca en una fila que se desliza ni cortados en el borde. Van en dos columnas iguales y siguen en otra fila; el filtro puesto lleva «×» para quitarlo. En el mapa, un solo botón «Filtrar» que dice lo elegido y abre los seis tipos en una lista grande: se toca uno y se cierra. «Lista» va abajo, a la izquierda.
  - **Una tarjeta cobalto por pantalla** (`Pase`): la acción o la cita principal.
  - **Se diseña para 360 px de ancho:** si algo no cabe, se apila; nunca se encoge la letra.
  - Un color por fondo: sobre un lavado, `tintaLavado`; los avisos, `colorAviso`; sobre el azul y sobre lo elegido, `sobreRelleno`; sobre `tinta`, `sobreTinta`.
  - Las piezas propias están en `componentes/cristal.tsx`, `barra-app.tsx` y `app.tsx`. Las pantallas sin versión `.web.tsx` las comparte la web: ahí todo cambio de estilo de la app va con `ES_APP`.
  - Gestos y transiciones del sistema (volver deslizando en iPhone, botón atrás en Android, que en los formularios por pasos retrocede un paso).
  - **Marcar un lugar** (`componentes/elegir-lugar.tsx`): mapa a pantalla completa con la marca quieta en el centro y el mapa moviéndose debajo; «Es aquí» solo vale de cerca (antes dice «Acercar más»). Se abre en la ciudad ya escrita. Nunca un mapa pequeño dentro de un formulario: pelea con el desplazamiento.
  - **Formularios largos, por pasos** (`componentes/paso.tsx`): registrar un negocio y pedir un traslado o un técnico. Días y horas se mueven con flechas y con «−» y «+» (`componentes/formularios.tsx`); al dejar el dedo, avanzan solos.

## Elevation & Depth

Profundidad suave y escasa: la jerarquía la dan el color de superficie y el espacio, no las sombras.
- **Tarjeta en reposo:** sombra muy suave y larga (`0 1px 2px` de tinta al 5 % más `0 14px 30px -20px` de tinta al 30 %).
- **Hoja inferior, diálogo o menú:** una sombra más marcada (`0 2px 6px` al 8 % más `0 30px 60px -24px` al 40 %).
- **Campos y chips:** sin sombra, con borde `linea`.
- En Android se traduce a `elevation` baja (1 a 3) para no ensuciar el fondo.

## Shapes

- `lg` (20 px): tarjetas y hojas inferiores. Es la forma característica de Clinic.
- `md` (14 px): botones, campos y la cabecera lavada de la tarjeta del médico.
- `sm` (10 px): chips y elementos pequeños.
- `full`: insignias de estado, avatares y botón de favorito.
- Foto del médico en círculo, con un borde blanco de 3 px sobre su lavado.

## Components

### Buttons
- **Primario** (`boton-primario`): fondo tinta, texto blanco, 48 px de alto. Una sola acción primaria por pantalla («Reservar», «Confirmar cita»).
- **Secundario** (`boton-secundario`): superficie con borde `linea`, texto tinta («Ver perfil», «Cómo llegar»).
- **Acento** (`boton-acento`): celeste con texto tinta, para acciones positivas de bajo riesgo dentro de una tarjeta.
- Acciones destructivas («Cancelar cita», «Rechazar»): botón secundario con texto `error` y confirmación previa.
- Estado de carga dentro del propio botón; nunca se deja pulsar dos veces (la API además es idempotente).

### Chips
- Filtros de especialidad con icono y texto. Activo: relleno `agua` y texto tinta. Fila con desplazamiento horizontal en móvil.

### Cards / Containers
**Tarjeta de médico** (componente característico):
- Cabecera con lavado pastel y la foto en círculo; si no hay foto, **iniciales** sobre el lavado (nunca una foto de archivo).
- Nombre (`encabezado`), especialidad y consultorio (`cuerpo-sm`, `tenue`) con icono de ubicación.
- Pie separado por una línea: «Próxima hora: mar. 24 nov., 10:30» y botón «Reservar».
- Sin estrellas ni número de valoraciones mientras las valoraciones no estén decididas; sin etiqueta de vídeo (fuera de alcance).

**Tarjeta de cita:** fecha y hora grandes, médico, consultorio, insignia de estado y la acción que toque en ese estado («Cómo llegar», «Responder propuesta», «Cancelar»).

**Aviso en la bandeja:** fondo `agua-suave` si no está leído, icono según el destino, texto y hora relativa; al tocarlo abre su destino.

### Inputs / Fields
- 52 px de alto, etiqueta visible encima (nunca solo el texto de ejemplo), ayuda debajo y error junto al campo en color `error` con icono.
- Buscador con icono de lupa y botón para borrar.
- Teclado adecuado a cada campo (teléfono, número de cédula, correo).

### Navigation
- Pestañas subrayadas dentro de una pantalla («Todos», «Guardados», «Consultorios»), con la pestaña activa subrayada en `agua` y texto tinta en peso 600.
- Barra inferior en móvil y barra lateral en web, como en Layout.

### Mapa
- MapLibre con un estilo de mapa claro y desaturado acorde al fondo; chinchetas en `tinta` con el consultorio seleccionado en `agua`.
- Hoja inferior con la tarjeta del consultorio y el botón «Cómo llegar».
- Atribución «© OpenStreetMap» siempre visible.

### Movimiento (app)

Las piezas están en `apps/app/src/tema/movimiento.ts`, `componentes/tocable.tsx`, `pildora.tsx`, `animado.tsx` y `hoja-arrastrable.tsx`.

- Todo lo que se toca se encoge un poco al apoyar el dedo (`Tocable`). Vibración corta en la acción principal y al elegir.
- Lo elegido se desliza (`Segmento`, barra de abajo). Los números ruedan al filtrar (`ConCuenta`).
- Mientras carga, huecos con brillo (`Esqueleto`), nunca una rueda sola en la pantalla.
- Curva `(0.23, 1, 0.32, 1)`, de 100 a 240 ms. Nada empieza desde tamaño cero.
- Con «quitar animaciones» en el teléfono, solo fundidos.
- Claro y oscuro cambian al momento. Los estilos de la app se crean con `crearEstilos(() => ({…}))`, no con `StyleSheet.create`: así siguen el cambio. Un color calculado fuera de un componente va dentro de `porTema`.

## Do's and Don'ts

### Do:
- Usar el fondo blanco azulado y las tarjetas claras redondeadas en todas las pantallas.
- Mantener una sola acción primaria en tinta por pantalla.
- Acompañar todo estado de cita con icono y palabra.
- Mostrar como pendiente lo que no tenemos: iniciales en vez de fotos, «Sin horas disponibles esta semana» en vez de huecos inventados.
- Respetar `prefers-reduced-motion` y la escala de texto del sistema. Animaciones cortas (150 a 250 ms) con una curva suave de salida, solo para dar continuidad (abrir una hoja, cambiar de pestaña).

### Don't:
- No copiar código, ilustraciones, fotos ni la composición exacta de la plantilla Curava; tampoco su barra lateral con muesca curva.
- No usar el celeste (`agua`) como color de texto sobre fondos claros.
- No usar texto por debajo de 13 px ni texto corrido por debajo de 16 px.
- No mostrar estrellas, valoraciones ni consulta por vídeo hasta que se decidan.
- No usar fotos de médicos de archivo ni datos de ejemplo que parezcan reales.
- No añadir más colores de acento ni degradados decorativos.
