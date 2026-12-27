# Plan para avanzar sin supervisión (26-12-2026)

Encargo completo, en un solo texto, para avanzar mientras el dueño no está. Al terminar, el resultado se anota al final.

## Encargo

Termina el rediseño de la app de Sanu para Android siguiendo la especificación de 12 pantallas y las reglas de `DESIGN.md`. No esperes revisión entre fases: comprueba cada parte en el emulador, en claro y en oscuro, a 360 px de ancho, y guarda cada una en GitHub cuando funcione. Si algo necesita una decisión del dueño, déjalo anotado y sigue con lo demás.

### Límites

- No publicar en sanuapp.com ni ofrecer la APK para descarga.
- No borrar ni reiniciar datos, ni en local ni en el servidor. No ocultar los datos de prueba.
- No crear cuentas, claves ni identificadores a nombre del dueño. No enviar correos ni mensajes reales.
- No cambiar el aspecto de la web.
- Textos cortos y en español. Letra y botones grandes: la mayoría de quienes la usan son personas mayores.
- Los filtros van en cuadrícula, a la vista; nunca en una fila que se corta en el borde.

### Fase 1 · Base

- [x] Claro y oscuro al instante, sin reabrir la app y sin perder lo escrito.
- [x] Todo lo que se toca responde al dedo, con vibración corta en lo principal.
- [x] Píldora que se desliza en la barra de abajo y en los selectores.
- [x] Registro: borde azul al escribir, marca verde, sacudida si falta algo, cifras reales sobre el mapa.
- [x] Bienvenida de un paso.

### Fase 2 · Pedir cita

- [x] Filtros que se marcan con ✓ y contador que rueda al cambiar.
- [x] Carga con brillo en lugar de ruedas sueltas.
- [x] Horarios con respuesta al toque y resumen de abajo que cambia con suavidad.
- [x] Cita confirmada: la marca se dibuja y las filas entran una tras otra.
- [x] «Atrás» en la cita confirmada lleva a Inicio, nunca al selector de horas.
- [x] Precio: `USD` y `Bs. BCV`; sin tasa, solo `USD`; sin tarifa, «A consultar».

### Fase 3 · Mapa, mensajes y seguridad

- [x] Tarjeta del mapa que se arrastra y se descarta con el dedo.
- [ ] «Escribiendo…» que se convierte en la respuesta, en la ayuda. Falta el asistente: depende del proveedor de IA.
- [x] Mapa claro u oscuro según el tema.
- [x] Android: sin copias de seguridad automáticas, sin permisos de sobra, sin reinicios al volver de Google o Facebook.
- [x] Filtros sin resultados: ocultos.

### Además

- [x] Copiar una semana de horarios a la siguiente desde la app (hoy solo en la web).
- [x] Recorrido completo por las pantallas de paciente, médico y clínica.
- [x] APK de prueba compilada, instalada y probada en el emulador.

## Espera al dueño

- Identificadores de Google y Facebook (`docs/acceso-google-facebook.md`).
- Textos legales y su revisión por un abogado.
- Proveedor y clave de IA del asistente.
- Precio de Traslados y de los técnicos.
- Orden de publicar en sanuapp.com y de ofrecer la APK.

## Resultado

Guardado en GitHub (`e9edd20`, `c153594`, `a1f8731`). Sin publicar en sanuapp.com.

**Corregido al probar**

- En Horarios, la pestaña Agenda quedaba negra y sin letras.
- En el chat, «Próxima cita» llegaba hasta los bordes.
- «Menor precio» salía aunque no hubiera nada que ordenar.

**Distinto de la especificación, a propósito**

- Filtros en cuadrícula, no en una fila que se desliza.
- Letra algo mayor y botón de volver de 48 px.
- Los datos de prueba siguen visibles.
- Google y Facebook no salen en la APK hasta tener sus identificadores.
- No hay código por mensaje (OTP): Sanu no lo usa.

**APK de prueba** (compilación `809013d0`, usa la API del computador)

- Instalada en Android 11: arranque, acceso con contraseña, claro y oscuro, mapa y mensajes.
- Sin copias automáticas ni permiso para superponerse a otras apps.
- No se reinicia al cambiar el tema del sistema ni al volver del navegador. Sí al cambiar el tamaño de letra del teléfono, para dibujarse bien.

**Sin comprobar: hace falta un teléfono de verdad**

- Vibración, cámara y «Más cerca» con GPS.
- Volver desde Google o Facebook: faltan los identificadores.
