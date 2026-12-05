import { Fragment } from 'react';
import { colores, fuentes } from '@/tema/tokens';

/**
 * Titular de la página de cada área (solo web), con «Mask Rise»: cada palabra sube desde detrás
 * de su propia máscara, una tras otra. Es la única animación de texto de la página. Con
 * movimiento reducido, el titular aparece quieto. Los lectores de pantalla leen la frase entera.
 */
export function TitularMascara({ texto, destacado, tamano }: { texto: string; destacado: string; tamano: number }) {
  const inicioDestacado = texto.lastIndexOf(destacado);
  // Cada palabra con su posición en la frase, para saber si cae dentro de la parte destacada.
  const palabras = texto.split(' ').reduce<{ palabra: string; destacada: boolean; fin: number }[]>((lista, palabra) => {
    const inicio = lista.length ? lista[lista.length - 1].fin + 1 : 0;
    return [...lista, { palabra, destacada: inicioDestacado >= 0 && inicio >= inicioDestacado, fin: inicio + palabra.length }];
  }, []);

  return (
    <h1
      aria-label={texto}
      className="tm"
      style={{
        margin: 0,
        fontFamily: fuentes.negrita,
        fontWeight: 700,
        fontSize: tamano,
        lineHeight: 1.08,
        letterSpacing: tamano > 40 ? -1.2 : -0.6,
        color: colores.tinta,
      }}>
      <style>{CSS_TITULAR}</style>
      {palabras.map(({ palabra, destacada }, i) => (
        <Fragment key={i}>
          <span aria-hidden className="tm-palabra">
            <span
              className="tm-interior"
              style={{ animationDelay: `${120 + i * 70}ms`, color: destacada ? colores.aguaTexto : undefined }}>
              {palabra}
            </span>
          </span>
          {i < palabras.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </h1>
  );
}

const CSS_TITULAR = `
.tm-palabra { display: inline-block; overflow: hidden; vertical-align: top; padding-bottom: 0.1em; margin-bottom: -0.1em; }
.tm-interior {
  display: inline-block; transform: translateY(110%);
  animation: tm-sube 760ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
@keyframes tm-sube { to { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) {
  .tm-interior { transform: none; animation: none; }
}
`;
