import { colores, fondosWeb, fuentes, sombrasWeb, tonoSombra } from '@/tema/tokens';

/** Estilos de las páginas de registro (Sanu Pro y negocios): panel oscuro a un lado, formulario al otro. */
export const CSS_REGISTRO = `
.rp { display: flex; min-height: 100vh; flex-shrink: 0; background: ${colores.fondo}; }
.rp-panel {
  width: 42%; max-width: 540px; margin: 16px; padding: 44px; border-radius: 26px;
  background: ${fondosWeb.vivo}; box-shadow: 0 30px 60px -30px rgba(${tonoSombra}, 0.55);
  display: flex; flex-direction: column; justify-content: space-between; gap: 32px; position: sticky; top: 16px;
  height: calc(100vh - 32px); box-sizing: border-box; overflow: hidden;
}
.rp-marca { display: inline-flex; align-items: center; gap: 12px; text-decoration: none; align-self: flex-start;
  font-family: ${fuentes.semi}; font-size: 24px; color: ${colores.sobreAgua}; }
.rp-panel-texto h1 { margin: 12px 0 10px; font-family: ${fuentes.semi}; font-weight: normal; font-size: 40px; line-height: 1.12;
  letter-spacing: -0.5px; color: ${colores.sobreAgua}; }
.rp-panel-texto p { margin: 0; font-family: ${fuentes.media}; font-size: 16px; line-height: 1.5; color: #E6ECFF; }
.rp-sello { display: inline-block; padding: 6px 12px; border-radius: 999px; background: #FFFFFF;
  font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.aguaTexto}; }
.rp-pasos { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.rp-pasos li { display: flex; align-items: center; gap: 12px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.4;
  color: #E6ECFF; }
.rp-pasos li.rp-paso-hecho { color: ${colores.sobreAgua}; }
.rp-paso-icono { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0;
  background: rgba(255,255,255,0.18); }
.rp-paso-hecho .rp-paso-icono { background: #FFFFFF; }
.rp-lado { flex: 1; display: flex; justify-content: center; padding: 32px 20px 56px; }
.rp-columna { width: 100%; max-width: 560px; display: grid; gap: 18px; align-content: start; }
.rp-marca-movil { display: flex; align-items: center; gap: 10px; font-family: ${fuentes.semi}; font-size: 22px; color: ${colores.tinta}; }
.rp-volver { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; justify-self: start; text-decoration: none;
  font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.rp-tarjeta { display: grid; gap: 16px; padding: 28px; border-radius: 26px; background: ${colores.superficie};
  border: 1px solid ${colores.linea}; margin: 0; }
.rp-tarjeta h2 { margin: 0; font-family: ${fuentes.semi}; font-weight: normal; font-size: 28px; line-height: 1.15; color: ${colores.tinta}; }
.rp-etiqueta { font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.aguaTexto}; }
.rp-texto { margin: 0; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.tinta2}; }
.rp-texto a, .rp-enlace { color: ${colores.tinta}; font-family: ${fuentes.semi}; text-decoration: underline; background: none; border: none;
  padding: 0; cursor: pointer; font-size: inherit; }
.rp-grupo { border: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.rp-grupo legend { padding: 0; margin-bottom: 4px; font-family: ${fuentes.semi}; font-size: 16px; color: ${colores.tinta}; }
.rp-fila { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
.rp-campo { display: grid; gap: 6px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; }
.rp-campo small { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.rp-campo input, .rp-campo select {
  min-height: 48px; padding: 0 14px; border-radius: 14px; border: 1px solid ${colores.lineaFuerte}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 16px; color: ${colores.tinta}; box-sizing: border-box; width: 100%;
}
.rp-campo input:focus, .rp-campo select:focus { outline: none; border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 4px ${colores.aguaSuave}; }
.rp-clave { position: relative; display: block; }
.rp-campo .rp-clave input { padding-right: 52px; }
.rp-clave button { position: absolute; right: 2px; top: 2px; width: 44px; height: 44px; border: 0; border-radius: 12px; background: none; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; }
.rp-clave button:hover { background: ${colores.aguaSuave}; }
.rp-clave button:focus-visible { outline: 3px solid ${colores.aguaTexto}; outline-offset: 0; }
.rp-fichas { display: flex; flex-wrap: wrap; gap: 8px; }
.rp-ficha { min-height: 42px; padding: 0 16px; border-radius: 999px; border: 1.5px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.semi}; font-size: 15px; color: ${colores.tinta}; cursor: pointer; }
.rp-ficha[aria-checked="true"] { background: ${colores.relleno}; border-color: ${colores.relleno}; color: ${colores.sobreTinta}; }
.rp-acepta { display: flex; gap: 10px; align-items: flex-start; font-family: ${fuentes.media}; font-size: 14px; line-height: 1.45;
  color: ${colores.tinta2}; cursor: pointer; }
.rp-acepta a { color: ${colores.tinta}; font-family: ${fuentes.semi}; text-underline-offset: 3px; }
.rp-acepta input { width: 20px; height: 20px; margin: 1px 0 0; accent-color: ${colores.tinta}; flex-shrink: 0; }
.rp-acciones { display: flex; flex-wrap: wrap; gap: 10px; }
.rp-primario, .rp-secundario {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 50px; padding: 0 22px;
  border-radius: 999px; cursor: pointer; font-family: ${fuentes.semi}; font-size: 16px;
}
.rp-primario { border: none; background: ${colores.relleno}; color: ${colores.sobreTinta}; box-shadow: ${sombrasWeb.brillo}; }
.rp-primario:hover:not(:disabled) { background: ${colores.rellenoHover}; }
.rp-primario:disabled { opacity: 0.55; cursor: default; }
.rp-secundario { border: 1px solid ${colores.linea}; background: ${colores.superficie}; color: ${colores.tinta}; }
.rp-ancho { width: 100%; }
.rp-primario:focus-visible, .rp-secundario:focus-visible, .rp-ficha:focus-visible, .rp-volver:focus-visible {
  outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
.rp-error { margin: 0; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
.rp-listo-icono { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; background: ${colores.aguaSuave}; }
`;
