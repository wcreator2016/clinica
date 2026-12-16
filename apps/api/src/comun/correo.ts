import { Injectable, Logger } from '@nestjs/common';

export interface MensajeCorreo {
  para: string;
  asunto: string;
  /** Texto plano; el HTML se arma a partir de él (párrafos y, si hay, un botón con el enlace). */
  parrafos: string[];
  boton?: { texto: string; url: string };
  /** Texto pequeño al final (por qué recibe el correo y cómo dejar de recibirlo). */
  pie?: string;
  /** Clave de idempotencia para el proveedor: un reintento con la misma clave no envía dos veces. */
  idempotencia?: string;
}

/**
 * Direcciones a las que nunca se envía: las cuentas de demostración (`db/demo.ts`, @demo.clinic, y las
 * de ejemplo @ejemplo.clinic) y los dominios reservados para pruebas. `.clinic` es un dominio real:
 * un correo a una cuenta de demostración podría llegarle a un desconocido, y los rebotes dañan la
 * reputación del remitente.
 */
const DOMINIOS_SIN_ENVIO = ['demo.clinic', 'ejemplo.clinic', 'example.com', 'example.org', 'example.net'];
const SUFIJOS_SIN_ENVIO = ['.local', '.test', '.example', '.invalid', '.localhost'];
export function esDireccionDePrueba(correo: string): boolean {
  const dominio = correo.trim().toLowerCase().split('@').pop() ?? '';
  return DOMINIOS_SIN_ENVIO.includes(dominio) || SUFIJOS_SIN_ENVIO.some((s) => dominio.endsWith(s));
}

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** HTML sencillo y legible en cualquier cliente de correo (tablas e estilos en línea). */
export function htmlDe(m: MensajeCorreo): string {
  const parrafos = m.parrafos.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:#15302E">${escapar(p)}</p>`).join('');
  const boton = m.boton
    ? `<p style="margin:24px 0"><a href="${escapar(m.boton.url)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#0E2B2A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:16px">${escapar(m.boton.texto)}</a></p>
       <p style="margin:0 0 16px;font-size:13px;line-height:20px;color:#5B6E6C">Si el botón no funciona, copia este enlace en tu navegador:<br>${escapar(m.boton.url)}</p>`
    : '';
  return `<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#F4F7F6;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#FFFFFF;border-radius:20px;padding:32px" cellpadding="0" cellspacing="0"><tr><td>
<p style="margin:0 0 24px;font-size:22px;font-weight:700;color:#0E2B2A">sanu</p>${parrafos}${boton}${
    m.pie ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #E3EAE8;font-size:12px;line-height:18px;color:#5B6E6C">${escapar(m.pie)}</p>` : ''
  }
</td></tr></table></td></tr></table></body></html>`;
}

/**
 * Envío de correos por la API HTTP de Resend (sin dependencias). Se activa con `RESEND_API_KEY` y
 * `CORREO_REMITENTE` («Sanu <no-responder@dominio>», de un dominio verificado en Resend).
 *
 * Sin configurar: fuera de producción el mensaje se guarda en memoria y su enlace sale en el registro
 * (para probar en local); en producción solo se registra que no se pudo enviar.
 */
@Injectable()
export class Correo {
  private readonly registro = new Logger('Correo');
  /** Últimos mensajes no enviados por falta de configuración (solo fuera de producción). */
  readonly pendientes: MensajeCorreo[] = [];

  get configurado(): boolean {
    return Boolean(process.env.RESEND_API_KEY && process.env.CORREO_REMITENTE);
  }

  /** Devuelve si el proveedor aceptó el mensaje. Nunca lanza: un correo fallido no rompe la operación. */
  async enviar(m: MensajeCorreo): Promise<boolean> {
    if (this.configurado && esDireccionDePrueba(m.para)) {
      this.registro.log(`No se envía «${m.asunto}»: es una dirección de demostración o de prueba.`);
      return false;
    }
    if (!this.configurado) {
      if (process.env.NODE_ENV === 'production') {
        this.registro.warn(`Correo sin configurar: no se envió «${m.asunto}».`);
        return false;
      }
      this.pendientes.push(m);
      if (this.pendientes.length > 50) this.pendientes.shift();
      if (process.env.NODE_ENV !== 'test') {
        this.registro.log(`(sin enviar) ${m.asunto} → ${m.para}${m.boton ? `\n  ${m.boton.url}` : ''}`);
      }
      return false;
    }
    try {
      const r = await fetch(process.env.RESEND_API_URL ?? 'https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'content-type': 'application/json',
          ...(m.idempotencia ? { 'idempotency-key': m.idempotencia } : {}),
        },
        body: JSON.stringify({
          from: process.env.CORREO_REMITENTE,
          to: [m.para],
          subject: m.asunto,
          html: htmlDe(m),
          text: [...m.parrafos, ...(m.boton ? [`${m.boton.texto}: ${m.boton.url}`] : []), ...(m.pie ? ['—', m.pie] : [])].join('\n\n'),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) this.registro.warn(`El proveedor rechazó «${m.asunto}»: ${r.status} ${(await r.text()).slice(0, 200)}`);
      return r.ok;
    } catch (error) {
      this.registro.warn(`No se pudo enviar «${m.asunto}»: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }
}
