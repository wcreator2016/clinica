import { colores, estadosCita, fuentes, fondosWeb, sombrasWeb } from '@/tema/tokens';
import { CSS_REGISTRO } from './registro-estilos';

/** Estilos de las páginas de solicitudes (`/servicios`): los de los formularios de registro y unos propios. */
export const CSS_SERVICIOS =
  CSS_REGISTRO +
  `
.sv { display: grid; gap: 18px; padding: 8px 0 48px; }
.sv-cabeza { display: grid; gap: 8px; justify-items: start; padding: 30px 32px; border-radius: 32px;
  background: ${fondosWeb.aurora}; border: 1px solid ${colores.linea}; box-shadow: ${sombrasWeb.tarjeta}; }
.sv-cabeza h1 { margin: 4px 0 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 40px; line-height: 1.1;
  letter-spacing: -0.5px; color: ${colores.tinta}; }
.sv-cabeza p { margin: 0; max-width: 640px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tenue}; }
.sv-sello { display: inline-flex; align-items: center; gap: 6px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.aguaTexto}; }
.sv-cabeza .sv-botones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
.sv-claro { display: inline-flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 20px; border-radius: 999px; border: none;
  cursor: pointer; background: ${colores.relleno}; color: ${colores.sobreAgua}; font-family: ${fuentes.semi}; font-size: 15px;
  box-shadow: ${sombrasWeb.brillo}; }
.sv-borde { display: inline-flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 20px; border-radius: 999px; cursor: pointer;
  border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie}; color: ${colores.tinta}; font-family: ${fuentes.semi}; font-size: 15px; }
.sv-claro:focus-visible, .sv-borde:focus-visible, .sv-fila:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.sv-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.sv-fila { width: 100%; display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 20px; cursor: pointer; text-align: left;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; }
.sv-fila:hover { border-color: ${colores.lineaFuerte}; }
.sv-fila-icono { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; background: ${colores.aguaSuave}; flex-shrink: 0; }
.sv-fila-texto { flex: 1; min-width: 0; display: grid; gap: 3px; }
.sv-fila-texto strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.sv-fila-texto span { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.sv-estado { flex-shrink: 0; padding: 5px 10px; border-radius: 999px; background: ${colores.fondo};
  font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta2}; }
.sv-estado-abierta { background: ${colores.aguaSuave}; color: ${colores.tinta}; }
.sv-estado-asignada { background: ${colores.relleno}; color: ${colores.sobreTinta}; }
.sv-estado-cumplida { background: ${estadosCita.confirmada.fondo}; color: ${estadosCita.confirmada.texto}; }
.sv-cierre { display: grid; gap: 12px; padding: 18px; border-radius: 22px; background: ${colores.superficie};
  border: 1px solid ${colores.linea}; }
.sv-cierre h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 18px; color: ${colores.tinta}; }
.sv-cierre p { margin: 0; font-family: ${fuentes.media}; font-size: 14.5px; line-height: 1.5; color: ${colores.tinta2}; }
.sv-vacio { padding: 22px; border-radius: 22px; border: 1px dashed ${colores.lineaFuerte};
  font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tinta2}; }
.sv-aviso { padding: 12px 14px; border-radius: 14px; background: ${colores.aguaSuave};
  font-family: ${fuentes.media}; font-size: 14px; line-height: 1.45; color: ${colores.tinta}; }
.sv-titulo { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 22px; color: ${colores.tinta}; }
.sv-area { padding: 12px 14px; border-radius: 14px; border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 16px; color: ${colores.tinta}; box-sizing: border-box; width: 100%; resize: vertical; }
.sv-area:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.sv-datos { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px 20px; }
.sv-datos dt { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.sv-datos dd { margin: 2px 0 0; font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; overflow-wrap: anywhere; }
.sv-presupuesto { display: grid; gap: 8px; padding: 16px 18px; border-radius: 20px; border: 1px solid ${colores.linea}; }
.sv-presupuesto-elegido { border-color: ${colores.aguaBorde}; background: ${colores.aguaSuave}; }
.sv-presupuesto-cabeza { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; flex-wrap: wrap; }
.sv-presupuesto-cabeza strong { font-family: ${fuentes.semi}; font-weight: normal; font-size: 17px; color: ${colores.tinta}; }
.sv-monto { font-family: ${fuentes.semi}; font-size: 22px; color: ${colores.tinta}; }
.sv-presupuesto p { margin: 0; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.45; color: ${colores.tinta2}; overflow-wrap: anywhere; }
.sv-enlace { text-decoration: none; }
`;
