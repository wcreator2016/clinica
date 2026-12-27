import { DIAS_PRUEBA } from './registro-profesional';

/** Textos legales de Sanu, comunes a la web y a la app. Al cambiarlos, actualiza `ACTUALIZADO`. */
export const ACTUALIZADO = '26 de diciembre de 2026';

export interface SeccionLegal {
  titulo: string;
  parrafos: string[];
  lista?: string[];
}
export interface DocumentoLegal {
  titulo: string;
  entradilla: string;
  secciones: SeccionLegal[];
}

export const TERMINOS: DocumentoLegal = {
  titulo: 'Términos y condiciones',
  entradilla: 'Las reglas para usar Sanu, en palabras sencillas. Al crear una cuenta o usar el servicio, las aceptas.',
  secciones: [
    {
      titulo: 'Qué es Sanu',
      parrafos: [
        'Sanu es un directorio de profesionales y lugares de salud en Venezuela. Sirve para encontrarlos, ver dónde atienden, pedir citas y escribirles, y para pedir traslados programados y servicio técnico de equipos médicos.',
        'Sanu no presta atención médica ni es parte de la relación entre el paciente y quien lo atiende. Cada profesional o establecimiento responde por su servicio, sus precios y su información.',
      ],
    },
    {
      titulo: 'Sanu no es para emergencias',
      parrafos: ['Si es una emergencia, llama a los servicios de emergencia o ve al centro de salud más cercano. No esperes una respuesta por Sanu.'],
    },
    {
      titulo: 'Tu cuenta',
      parrafos: ['Puedes buscar sin cuenta. Para pedir una cita necesitas una, y te comprometes a:'],
      lista: [
        'Dar datos ciertos y mantenerlos al día.',
        'Cuidar tu contraseña y no compartir tu cuenta.',
        'Pedir citas para otra persona solo si eres su representante o tienes su permiso.',
        'Ser mayor de edad. Las citas de un menor las pide su madre, su padre o su representante.',
      ],
    },
    {
      titulo: 'Las citas',
      parrafos: [
        'La mayoría de las horas se confirman al momento; otras las tiene que confirmar el profesional, y te lo decimos antes de pedirlas.',
        'Si no puedes ir, cancela o cambia la cita cuanto antes para que otra persona aproveche la hora. El profesional también puede proponerte otra hora o cancelar, y te avisamos.',
      ],
    },
    {
      titulo: 'Precios y pagos',
      parrafos: [
        'El precio de la consulta lo pone cada profesional, en dólares. Si mostramos su equivalente en bolívares, es una referencia calculada con la tasa oficial del BCV disponible ese momento.',
        'La consulta, el traslado o el servicio técnico se pagan directamente a quien los presta. Sanu no cobra esos pagos ni comisión por ellos.',
      ],
    },
    {
      titulo: 'Profesionales y negocios',
      parrafos: [
        'Quien se registra como profesional o negocio declara que sus datos, su registro profesional y su RIF son ciertos, y que está autorizado para ejercer o para representar al negocio.',
        `Revisamos los documentos antes de publicar una ficha, pero esa revisión no garantiza la calidad del servicio. La cuenta empieza con ${DIAS_PRUEBA} días gratis desde que la aprobamos; después, para seguir publicada, hace falta una suscripción, cuyo precio avisamos antes de cobrar.`,
      ],
    },
    {
      titulo: 'Uso correcto',
      parrafos: ['No se permite:'],
      lista: [
        'Hacerse pasar por otra persona o publicar información falsa.',
        'Pedir citas que no se piensan usar.',
        'Insultar, acosar o enviar publicidad por los mensajes.',
        'Copiar el directorio de forma masiva o intentar dañar el servicio.',
      ],
    },
    {
      titulo: 'Si algo falla',
      parrafos: [
        'Trabajamos para que Sanu esté siempre disponible y al día, pero puede haber interrupciones o errores. Si ves un dato equivocado, avísanos y lo revisamos.',
        'Podemos suspender una cuenta que incumpla estas reglas. Nada de lo que dice aquí limita los derechos que te da la ley venezolana.',
      ],
    },
    {
      titulo: 'Cambios',
      parrafos: ['Si cambiamos estos términos, publicaremos aquí la versión nueva con su fecha. Si el cambio es importante, te avisaremos antes. Se aplica la ley de la República Bolivariana de Venezuela.'],
    },
  ],
};

export const PRIVACIDAD: DocumentoLegal = {
  titulo: 'Política de privacidad',
  entradilla: 'Qué datos te pedimos, para qué los usamos y quién los ve. No vendemos tus datos ni los usamos para publicidad.',
  secciones: [
    {
      titulo: 'Qué datos guardamos',
      parrafos: ['Solo los que hacen falta para que el servicio funcione:'],
      lista: [
        'De tu cuenta: nombre y correo y, si los das, teléfono, cédula y foto.',
        'De tus citas: con quién, cuándo y dónde, el motivo de la consulta si lo escribes y, a domicilio, la dirección.',
        'De otras personas: los datos del familiar para quien pides la cita.',
        'De tus mensajes: lo que escribes a los profesionales y a nuestro equipo.',
        'De profesionales y negocios: además, su número de registro, su RIF y las fotos de los documentos que los verifican.',
      ],
    },
    {
      titulo: 'Tus datos de salud',
      parrafos: [
        'El motivo de la consulta y tus mensajes pueden decir algo sobre tu salud. Escribirlos es voluntario: hazlo solo si quieres que el profesional lo sepa antes de verte.',
        'Los usamos únicamente para tu atención. No los mostramos en el directorio ni los damos a otros pacientes o empresas.',
      ],
    },
    {
      titulo: 'Para qué los usamos',
      parrafos: [],
      lista: [
        'Gestionar tus citas y avisarte de cambios y recordatorios.',
        'Que el profesional sepa a quién va a atender y cómo contactarte.',
        'Verificar que los profesionales y negocios son quienes dicen ser.',
        'Responder tus preguntas y mantener el servicio seguro.',
      ],
    },
    {
      titulo: 'Quién los ve',
      parrafos: ['El profesional o el proveedor con quien pides la cita o el servicio ve los datos necesarios para atenderte. Nuestro equipo accede cuando hace falta para ayudarte o verificar una cuenta.'],
      lista: [
        'Usamos empresas que nos prestan el alojamiento, el envío de correos, las notificaciones y los mapas. Reciben solo lo necesario para eso.',
        'Si abres la ruta en otra app de mapas, o entras con Google o Facebook, se aplican también sus condiciones.',
        'Podemos entregar datos a una autoridad cuando la ley nos obligue.',
      ],
    },
    {
      titulo: 'Tu ubicación',
      parrafos: ['Si das permiso, la usamos para mostrarte lo que tienes cerca. Puedes negarlo y elegir tu ciudad a mano.'],
    },
    {
      titulo: 'Cómo los protegemos',
      parrafos: [
        'La conexión va cifrada, los mensajes se guardan cifrados y tu contraseña se guarda de forma que nadie, tampoco nosotros, puede leerla. Aun así, ningún sistema es infalible: usa una contraseña que no uses en otro sitio.',
      ],
    },
    {
      titulo: 'En tu navegador',
      parrafos: ['Guardamos en tu dispositivo tu sesión y tus preferencias, como la ciudad. No usamos cookies de publicidad ni de seguimiento.'],
    },
    {
      titulo: 'Tus derechos',
      parrafos: [
        'Puedes pedirnos ver tus datos, corregirlos o borrar tu cuenta, y dejar de recibir los correos de recordatorio desde tu Perfil. Escríbenos desde la página de Contacto con el correo de tu cuenta.',
        'Guardamos los datos mientras tengas la cuenta. Después solo conservamos lo que la ley nos exija.',
      ],
    },
    {
      titulo: 'Cambios',
      parrafos: ['Si cambiamos esta política, publicaremos aquí la versión nueva con su fecha y, si el cambio es importante, te avisaremos antes.'],
    },
  ],
};
