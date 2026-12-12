# Propuesta v3: más servicios de salud, agrupados

> Estado: decidido en conversación el 11 de diciembre de 2026; la fase 1 está en marcha.
> Origen: los clientes piden fisioterapia, terapia ocupacional, enfermería, ingeniería biomédica, paramédicos, ambulancias para traslados y técnicos en radiología.
> Objetivo: incluirlos sin romper lo que ya funciona (citas, agenda, historial, directorio) y dejando la estructura lista para crecer.

## 1. La idea en una frase

Dejamos de ser una plataforma de **médicos** para ser una plataforma de **profesionales y servicios de salud**. Agrupamos los servicios según lo que el paciente necesita y los atendemos de tres formas distintas, según cómo se piden de verdad.

## 2. Tres formas de atención

No todos los servicios se piden igual. Meterlos todos en la agenda de citas daría una mala experiencia.

| Forma | Cómo funciona | Servicios |
|---|---|---|
| **A. Cita con agenda** (ya existe) | El profesional publica horas; el paciente reserva | Médicos, fisioterapia, terapia ocupacional, enfermería |
| **B. Solicitud con presupuesto** (nueva) | El cliente describe lo que necesita; el proveedor responde con precio y disponibilidad; el cliente acepta | Traslados en ambulancia, paramédicos para eventos, enfermería por turnos de 12 o 24 h, reparación de equipos médicos |
| **C. Directorio** (ya existe) | Ficha, mapa, horario y contacto | Farmacias, laboratorios, centros de imagen |

## 3. Áreas

### 3.1 Para pacientes

| # | Área | Quién | Forma |
|---|---|---|---|
| 1 | Consulta médica | Médicos y clínicas | A |
| 2 | Rehabilitación y terapias | Fisioterapeutas y terapeutas ocupacionales (más adelante psicología o fonoaudiología) | A |
| 3 | Enfermería y cuidados | Enfermeros: curas, inyecciones, sueros, cuidados por turnos | A y B |
| 4 | Diagnóstico | Laboratorios e **imagenología** (centros de rayos X o ecografía, técnicos radiólogos con equipo portátil) | C (y A para el técnico a domicilio) |
| 5 | Traslados y emergencias | Paramédicos y ambulancias | B |
| 6 | Farmacias | Farmacias | C |

### 3.2 Para profesionales

| # | Área | Quién | Forma |
|---|---|---|---|
| 7 | Ingeniería biomédica | Ingenieros y técnicos que reparan y mantienen equipos médicos | B |

El cliente de la ingeniería biomédica es el médico, la clínica o el laboratorio, nunca el paciente. Por eso no aparece en el buscador del paciente: aparece en el panel de las cuentas profesionales.

## 4. Profesional en vez de médico

- Toda persona que atiende es un **profesional** con una **profesión**: médico, fisioterapeuta, terapeuta ocupacional, enfermero, paramédico, técnico radiólogo o ingeniero biomédico.
- Cada profesión pertenece a un **área** (sección 3).
- Las especialidades pasan a ser un **catálogo de servicios por profesión**: Medicina → Cardiología, Pediatría…; Fisioterapia → deportiva, neurológica, respiratoria…; Enfermería → curas, inyecciones, sueros…
- La verificación depende de la profesión: cada una pide su número de colegio o registro (Colegio de Médicos, Colegio de Fisioterapeutas, Colegio de Profesionales de la Enfermería…). El administrador ve qué documento corresponde.
- El historial clínico sigue la misma regla: solo lo ve el profesional tratante. El fisioterapeuta y el enfermero también escriben notas de evolución.

## 5. A domicilio

La mayoría de los enfermeros y fisioterapeutas trabajan a domicilio; algunos fisioterapeutas tienen además consultorio, igual que un médico.

- Cada profesional elige sus **modalidades**: *a domicilio*, *en consultorio* o ambas. «A domicilio» es un filtro y una modalidad, no un área.
- **Zona de cobertura** en lugar de consultorio: un punto en el mapa y un radio (3, 5, 10, 15, 20, 30 o 50 km). El buscador pasa de «quién está cerca de mí» a **«quién llega hasta mi casa»**. *(Hecho en la fase 2: se eligió el radio por ser exacto y no depender de una lista de municipios.)*
- **Direcciones del paciente**: con chincheta en el mapa y un campo obligatorio de **punto de referencia**. Puede guardar varias (la suya, la de un familiar).
- **Privacidad**: el profesional solo ve la dirección exacta cuando la cita está confirmada.
- **Margen entre visitas**: cada profesional fija el tiempo de traslado (0 a 90 minutos) y la agenda lo bloquea **después de cada visita a domicilio**. Limitación conocida: no se reserva tiempo de traslado antes de una visita que sigue a una cita en consultorio.
- **Precio**: un precio por visita a domicilio (el recargo por zona queda para más adelante).
- **Confirmación**: automática, como el resto de las citas, si la dirección está dentro de la zona y hay hueco con su margen. Fuera de la zona no se puede reservar.
- «Cómo llegar» se invierte: el botón lo usa el profesional para ir a casa del paciente.

## 6. Traslados en ambulancia

- **Las emergencias nunca pasan por un flujo de reserva.** Quien busca una ambulancia ve un botón grande de «Llamar» con el teléfono del proveedor y un aviso claro de que la plataforma no gestiona emergencias.
- Los **traslados programados** (alta hospitalaria, diálisis, ir a un estudio) van por la forma B: origen, destino, fecha y hora, ida o ida y vuelta, estado del paciente (camina, silla de ruedas, camilla, necesita oxígeno) y tipo de unidad.
- **Titular y unidad por separado.** El titular es quien ofrece el servicio: hoy casi siempre un **profesional independiente**; mañana también una **organización**. La unidad es la ambulancia: tipo (traslado simple o soporte vital avanzado), placa, equipamiento y documentos que verifica el administrador. Un independiente tiene una unidad; una empresa, varias.
- El paciente ve lo mismo en los dos casos: pide el traslado y le responde quien lo vaya a hacer.

## 7. Organizaciones

La clínica ya es una organización con sedes y profesionales. Se generaliza con un tipo: *clínica*, *empresa de ambulancias*, *empresa biomédica*. Los profesionales de una empresa son sus miembros, como los médicos de una clínica.

## 8. Ingeniería biomédica

- Solicitud con presupuesto (forma B) desde el panel del médico, la clínica o el laboratorio.
- La solicitud lleva: tipo de equipo, marca y modelo, falla con fotos, dónde está (consultorio o sede, que ya tienen ubicación) y urgencia (equipo parado o mantenimiento programado).
- Perfil del ingeniero o la empresa: tipos de equipo y marcas que atiende, zona de cobertura, mantenimiento preventivo; certificación del fabricante como dato opcional verificado.
- Más adelante: contratos de mantenimiento preventivo con visitas periódicas e historial de reparaciones de cada equipo.

## 9. Fases

| Fase | Qué | Por qué en este orden |
|---|---|---|
| 1 | **Profesiones y áreas**: profesional con profesión, catálogo área → profesión → servicio; buscador y registro por profesión | Casi todo se reutiliza; desbloquea fisioterapia, terapia ocupacional y enfermería en consultorio |
| 2 | **A domicilio** *(hecha)*: modalidades, zona de cobertura, direcciones del paciente, margen entre visitas | Es lo que más piden los clientes |
| 3 | **Imagenología** *(hecha)*: centros de imagen en el directorio y el mapa (pestaña «Diagnóstico» con los laboratorios) y técnicos radiólogos, también a domicilio | Barato: funciona como un laboratorio |
| 4 | **Solicitud con presupuesto**, estrenada por los traslados (titular independiente y unidades) | Es la pieza realmente nueva |
| 5 | **Organizaciones generalizadas**: empresas de ambulancias e ingeniería biomédica | Cuando aparezcan las primeras empresas |

Para más adelante: paquetes de sesiones de fisioterapia y turnos de enfermería de 12 o 24 horas.

## 10. Decisiones abiertas

| # | Tema | Propuesta por defecto |
|---|---|---|
| 1 | Precio de suscripción por profesión | El mismo plan que el médico hasta tener datos |
| 2 | Comisión o suscripción en traslados y biomédica | Suscripción, como el resto; sin comisión por servicio |
| 3 | Zona de cobertura | ~~Municipios de una lista~~ **Decidido**: radio en km desde un punto del mapa |
