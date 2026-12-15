import { MarcaSanu } from '@/componentes/marca-sanu';
import { colores, fuentes, tonoSombra, sombrasWeb } from '@/tema/tokens';

/**
 * Piezas comunes de las páginas internas de la web (áreas profesionales y planes): estilos base
 * (prefijo `ap-`), el encabezado de sección y el pie.
 */

export function PiePagina() {
  return (
    <footer className="ap-columna ap-pie">
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <MarcaSanu tamano={30} />
        <span className="ap-h3" style={{ fontSize: 17 }}>
          sanu
        </span>
      </span>
      <span className="ap-texto" style={{ fontSize: 14, color: colores.tenue }}>
        © {new Date().getFullYear()} Sanu · Venezuela
      </span>
    </footer>
  );
}

export function Encabezado({ id, titulo, texto, oscuro }: { id: string; titulo: string; texto: string; oscuro?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 640 }}>
      <h2 id={id} className="ap-h2" style={{ color: oscuro ? colores.sobreTinta : colores.tinta }}>
        {titulo}
      </h2>
      <p className="ap-texto" style={{ fontSize: 17, color: oscuro ? colores.sobreTintaSuave : colores.tinta2 }}>
        {texto}
      </p>
    </div>
  );
}

export const CSS_PAGINA = `
.ap { display: block; box-sizing: border-box; font-family: ${fuentes.media}; color: ${colores.tinta}; }
.ap *, .ap *::before, .ap *::after { box-sizing: border-box; }
.ap-columna { width: 100%; max-width: 1200px; margin: 0 auto; }
.ap-seccion { margin-top: 96px; display: flex; flex-direction: column; gap: 32px; }
.ap-ruta-fila { padding-top: 24px; }
.ap-ruta {
  list-style: none; margin: 0; padding: 5px 16px 5px 5px; display: inline-flex; align-items: center; gap: 6px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 999px;
  box-shadow: 0 10px 24px -18px rgba(${tonoSombra},0.45); font-size: 14px;
  animation: ap-ruta-entra 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes ap-ruta-entra { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: none; } }
.ap-ruta > li { display: inline-flex; align-items: center; }
.ap-ruta-volver {
  width: 38px; height: 38px; margin: 0; padding: 0; border: 0; border-radius: 50%; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; background: ${colores.superficie2};
  transition: background-color 180ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ap-ruta-volver:hover { background: ${colores.aguaSuave}; transform: translateX(-2px); }
.ap-ruta-enlace {
  margin: 0; padding: 10px 4px 10px 6px; border: 0; background: none; cursor: pointer;
  font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; transition: color 160ms ease;
}
.ap-ruta-enlace:hover { color: ${colores.tinta}; }
.ap-ruta-separador { margin: 0 2px; }
.ap-ruta-actual { gap: 8px; font-family: ${fuentes.semi}; color: ${colores.tinta}; }
.ap-pronto {
  margin-left: 2px; padding: 3px 9px; border-radius: 999px; background: ${colores.superficie2};
  font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta2};
}
.ap-ruta-volver:focus-visible, .ap-ruta-enlace:focus-visible, .ap-boton:focus-visible {
  outline: 3px solid ${colores.aguaTexto}; outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) { .ap-ruta { animation: none; } .ap-ruta-volver { transition: none; } }
.ap-icono-mini {
  width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
}
.ap-centrado { display: flex; flex-direction: column; align-items: center; gap: 22px; text-align: center; }
.ap-entradilla { margin: 0; max-width: 560px; font-size: 19px; line-height: 30px; color: ${colores.tinta2}; }
.ap-boton {
  display: inline-flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 24px; border-radius: 999px; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 16px;
  transition: background-color 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ap-boton:active { transform: scale(0.98); }
.ap-primario { background: ${colores.relleno}; color: ${colores.sobreTinta}; border: 1px solid ${colores.relleno}; box-shadow: ${sombrasWeb.brillo}; }
.ap-primario:hover { background: ${colores.rellenoHover}; }
.ap-secundario { background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.lineaFuerte}; }
.ap-secundario:hover { background: ${colores.superficie2}; }
.ap-h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 34px; line-height: 40px; letter-spacing: -0.4px; }
.ap-h3 { margin: 0; font-family: ${fuentes.semi}; font-weight: 600; font-size: 18px; line-height: 24px; color: ${colores.tinta}; }
.ap-texto { margin: 0; font-size: 16px; line-height: 24px; color: ${colores.tinta2}; }
.ap-tarjeta {
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; border-radius: 20px; padding: 24px;
  display: flex; flex-direction: column; gap: 10px;
}
.ap-oscuro {
  border-radius: 26px; background:
    radial-gradient(520px 320px at 92% 0%, rgba(142,197,255,0.2), transparent 70%),
    radial-gradient(480px 300px at 0% 100%, rgba(186,164,240,0.16), transparent 70%),
    ${colores.tinta};
}
.ap-pie {
  display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;
  margin-top: 96px; padding: 24px 0 48px; border-top: 1px solid ${colores.linea};
}
.ap-logo {
  width: 32px; height: 32px; border-radius: 50%; background: ${colores.relleno}; display: inline-flex; align-items: center; justify-content: center;
}
@media (max-width: 767px) {
  .ap-seccion { margin-top: 64px; }
  .ap-h2 { font-size: 28px; line-height: 34px; }
  .ap-entradilla { font-size: 17px; line-height: 27px; }
}
@media (prefers-reduced-motion: reduce) {
  .ap-boton { transition: none; }
}
`;
