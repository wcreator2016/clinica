/** Enlace de WhatsApp con el número tal como lo publica el lugar (solo dígitos). */
export const enlaceWhatsapp = (numero: string) => `https://wa.me/${numero.replace(/\D/g, '')}`;
