import type { LucideIcon } from 'lucide-react-native';
import { colores, fuentes, tonoSombra } from '@/tema/tokens';
import { formatoHora } from '@/util/fechas';

/**
 * Piezas comunes de las páginas web de citas (Mis citas del paciente y Solicitudes del médico):
 * la ficha de la fecha, los contadores de la cabecera y los estilos `mc-`.
 */
const ZONA = 'America/Caracas';
const fmtDiaSemana = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, weekday: 'short' });
const fmtDia = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, day: 'numeric' });
const fmtMes = new Intl.DateTimeFormat('es-VE', { timeZone: ZONA, month: 'short' });

/** Color de la ficha de la fecha según el estado de la cita. */
export const tonoFecha: Record<string, { fondo: string; texto: string }> = {
  confirmada: { fondo: 'linear-gradient(160deg, #FFFFFF -20%, #8EC5FF 130%)', texto: colores.tinta },
  pendiente: { fondo: 'linear-gradient(160deg, #FFFFFF -20%, #FFB86B 130%)', texto: colores.tinta },
  cambio_propuesto: { fondo: 'linear-gradient(160deg, #FFFFFF -20%, #B9A2FF 130%)', texto: colores.tinta },
};

export function Cifra({
  icono: Icono,
  valor,
  texto,
  resaltar,
  onPress,
  pulsada,
}: {
  icono: LucideIcon;
  valor: number;
  texto: string;
  resaltar?: boolean;
  /** Si se da, la cifra es un botón (por ejemplo, para ver esas citas). */
  onPress?: () => void;
  pulsada?: boolean;
}) {
  const clase = `${resaltar ? 'mc-cifra mc-cifra-alerta' : 'mc-cifra'}${onPress ? ' mc-cifra-boton' : ''}`;
  const contenido = (
    <>
      <Icono size={16} color={resaltar ? '#FFB86B' : colores.agua} strokeWidth={2.2} />
      <strong>{valor}</strong>
      <span>{texto}</span>
    </>
  );
  return onPress ? (
    <button type="button" className={clase} aria-pressed={pulsada} onClick={onPress}>
      {contenido}
    </button>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}

/** Ficha de la fecha: día de la semana, número grande, mes y hora. */
export function FichaFecha({ iso, estado, apagada, compacta }: { iso: string; estado: string; apagada?: boolean; compacta?: boolean }) {
  const tono = tonoFecha[estado];
  return (
    <div
      className={`mc-fecha${apagada ? ' mc-fecha-apagada' : ''}${compacta ? ' mc-fecha-compacta' : ''}`}
      style={!apagada && tono ? { background: tono.fondo, color: tono.texto } : undefined}
      aria-hidden>
      <span className="mc-fecha-semana">{fmtDiaSemana.format(new Date(iso)).replace('.', '')}</span>
      <span className="mc-fecha-dia">{fmtDia.format(new Date(iso))}</span>
      <span className="mc-fecha-mes">{fmtMes.format(new Date(iso)).replace('.', '')}</span>
      {!apagada ? <span className="mc-fecha-hora">{formatoHora(iso)}</span> : null}
    </div>
  );
}

export const CSS_CITAS = `
.mc-cabeza {
  position: relative; overflow: hidden; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 24px;
  background:
    radial-gradient(70% 120% at 100% 0%, color-mix(in srgb, ${colores.agua} 35%, transparent) 0%, transparent 60%),
    linear-gradient(135deg, ${colores.tinta} 0%, ${colores.tintaHover} 100%);
  box-shadow: 0 30px 60px -36px rgba(${tonoSombra}, 0.7);
}
.mc-cabeza-texto { display: flex; flex-direction: column; gap: 10px; }
.mc-cabeza-lado { display: flex; flex-direction: column; align-items: flex-end; gap: 16px; }
.mc-etiqueta {
  align-self: flex-start; display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px;
  background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.14);
  color: ${colores.sobreTinta}; font-family: ${fuentes.semi}; font-size: 13px;
}
.mc-titulo { margin: 0; font-family: ${fuentes.negrita}; font-weight: normal; line-height: 1.04; letter-spacing: -1px; color: ${colores.sobreTinta}; }
.mc-cupo { display: inline-flex; align-items: center; gap: 10px; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.sobreTintaSuave}; }
.mc-cupo-puntos { display: inline-flex; gap: 5px; }
.mc-cupo-puntos i { width: 22px; height: 7px; border-radius: 4px; background: rgba(255,255,255,0.18); }
.mc-cupo-puntos i.mc-lleno { background: ${colores.agua}; box-shadow: 0 0 12px -2px ${colores.agua}; }
.mc-cifras { display: flex; flex-wrap: wrap; gap: 10px; }
.mc-cifra {
  display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 16px;
  background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.14);
  font-family: ${fuentes.media}; font-size: 13px; color: ${colores.sobreTintaSuave};
}
.mc-cifra strong { font-family: ${fuentes.negrita}; font-weight: normal; font-size: 20px; color: ${colores.sobreTinta}; }
.mc-cifra-alerta { border-color: rgba(255,184,107,0.55); background: rgba(255,184,107,0.12); }
.mc-cifra-boton { cursor: pointer; transition: background-color 160ms ease, border-color 160ms ease; }
.mc-cifra-boton:hover { border-color: rgba(255,255,255,0.45); }
.mc-cifra-boton[aria-pressed="true"] { border-color: ${colores.agua}; background: rgba(255,255,255,0.14); }
.mc-cifra-boton:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .mc-cifra-boton { transition: none; } }

.mc-seccion { display: flex; flex-direction: column; gap: 14px; }
.mc-subtitulo { margin: 4px 0 0; font-family: ${fuentes.negrita}; font-weight: normal; font-size: 24px; color: ${colores.tinta}; letter-spacing: -0.4px; }
.mc-rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr)); gap: 18px; align-items: start; }

.mc-tarjeta {
  display: flex; flex-direction: column; gap: 14px; padding: 14px 14px 16px; border-radius: 28px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea};
  box-shadow: 0 18px 40px -30px rgba(${tonoSombra}, 0.45);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 220ms ease;
}
.mc-tarjeta:hover { transform: translateY(-3px); border-color: ${colores.aguaBorde}; box-shadow: 0 26px 50px -30px rgba(${tonoSombra}, 0.55); }
.mc-tarjeta-cuerpo { display: flex; gap: 16px; }

.mc-fecha {
  flex-shrink: 0; width: 96px; min-height: 120px; padding: 12px 8px; box-sizing: border-box; border-radius: 22px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0;
  box-shadow: inset 0 -3px 0 rgba(${tonoSombra}, 0.08);
  font-family: ${fuentes.semi};
}
.mc-fecha-semana { font-size: 13px; opacity: 0.8; text-transform: capitalize; }
.mc-fecha-dia { font-family: ${fuentes.negrita}; font-size: 38px; line-height: 1.05; letter-spacing: -1px; }
.mc-fecha-mes { font-size: 14px; text-transform: capitalize; }
.mc-fecha-hora { margin-top: 8px; padding: 4px 9px; border-radius: 999px; background: rgba(255,255,255,0.85); font-size: 12px; white-space: nowrap; }
.mc-fecha-compacta { width: 70px; min-height: 96px; border-radius: 18px; padding: 8px 4px; }
.mc-fecha-compacta .mc-fecha-dia { font-size: 28px; }
.mc-fecha-compacta .mc-fecha-hora { font-size: 11px; padding: 3px 6px; margin-top: 6px; }
.mc-fecha-apagada { width: 72px; min-height: 84px; background: ${colores.superficie2}; color: ${colores.tinta2}; border-radius: 18px; }
.mc-fecha-apagada .mc-fecha-dia { font-size: 28px; }

.mc-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; padding-top: 4px; }
.mc-info-arriba { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.mc-cuando { font-family: ${fuentes.negrita}; font-size: 20px; color: ${colores.tinta}; letter-spacing: -0.3px; }
.mc-medico { display: flex; align-items: center; gap: 10px; font-family: ${fuentes.semi}; font-size: 16px; color: ${colores.tinta}; }
.mc-medico-icono {
  width: 32px; height: 32px; flex-shrink: 0; border-radius: 11px; display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(145deg, #FFFFFF, #8EC5FF); box-shadow: 0 8px 18px -10px #8EC5FF;
}
.mc-lugar { display: flex; gap: 8px; font-family: ${fuentes.media}; font-size: 14px; line-height: 1.45; color: ${colores.tenue}; }
.mc-lugar b { font-family: ${fuentes.semi}; font-weight: normal; color: ${colores.tinta2}; }

.mc-nota { margin: 0; display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 16px; font-family: ${fuentes.media}; font-size: 14px; }
.mc-nota-ambar { background: #FFF4E0; color: #7A4F00; }

.mc-cambio {
  display: flex; flex-direction: column; gap: 10px; padding: 16px; border-radius: 22px;
  background: linear-gradient(160deg, #F2EEFF, #E6EEFC); border: 1px solid #D9D0FA;
}
.mc-cambio-titulo { font-family: ${fuentes.semi}; font-size: 13px; color: #5B3FC4; text-transform: uppercase; letter-spacing: 0.6px; }
.mc-cambio-horas { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.mc-hora-vieja { font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tenue}; text-decoration: line-through; }
.mc-hora-actual { font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta2}; }
.mc-hora-nueva { font-family: ${fuentes.negrita}; font-size: 19px; color: ${colores.tinta}; padding: 4px 12px; border-radius: 12px; background: #FFFFFF; box-shadow: 0 8px 20px -14px #5B3FC4; }
.mc-cambio-texto { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.mc-cita-textual { font-family: ${fuentes.media}; font-size: 14px; font-style: italic; color: ${colores.tinta2}; quotes: '«' '»'; }
.mc-plazo { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: #FFF4E0; color: #7A4F00; font-family: ${fuentes.media}; font-size: 13px; }

.mc-acciones { display: flex; align-items: center; gap: 10px; }
.mc-pie { padding-top: 2px; }
.mc-boton-suave, .mc-boton-peligro {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 46px; padding: 0 18px; border-radius: 999px;
  font-family: ${fuentes.semi}; font-size: 15px; cursor: pointer; white-space: nowrap;
  transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease;
}
.mc-boton-suave { background: ${colores.superficie}; color: ${colores.tinta}; border: 1px solid ${colores.linea}; }
.mc-boton-suave:hover { background: ${colores.superficie2}; transform: translateY(-1px); }
.mc-cancelar { color: ${colores.error}; }
.mc-cancelar:hover { border-color: color-mix(in srgb, ${colores.error} 40%, transparent); background: color-mix(in srgb, ${colores.error} 7%, white); }
.mc-boton-oscuro {
  display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 20px; border-radius: 999px; cursor: pointer;
  background: linear-gradient(145deg, ${colores.tintaHover}, ${colores.tinta}); color: ${colores.sobreTinta}; border: 0;
  font-family: ${fuentes.semi}; font-size: 15px;
}
.mc-boton-oscuro:disabled { opacity: 0.5; cursor: default; }
.mc-boton-oscuro:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.mc-boton-peligro { background: ${colores.error}; color: #FFFFFF; border: 1px solid ${colores.error}; }
.mc-boton-peligro:hover { transform: translateY(-1px); filter: brightness(1.06); }
.mc-boton-peligro:disabled { opacity: 0.7; cursor: progress; }
.mc-lleno { flex: 1; }
.mc-boton-suave:focus-visible, .mc-boton-peligro:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.mc-confirmar { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 18px; background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; }
.mc-error { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.error}; }
.mc-pista { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; padding: 0 4px; }

.mc-lista { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr)); gap: 12px; }
.mc-fila {
  display: flex; align-items: center; gap: 14px; padding: 10px 16px 10px 10px; border-radius: 24px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea};
}
.mc-fila-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.mc-fila-medico { font-family: ${fuentes.semi}; font-size: 16px; color: ${colores.tinta}; }
.mc-fila-texto { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.mc-fila-motivo { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tinta2}; font-style: italic; }

@media (prefers-reduced-motion: reduce) {
  .mc-tarjeta, .mc-boton-suave, .mc-boton-peligro { transition: none; }
  .mc-tarjeta:hover, .mc-boton-suave:hover, .mc-boton-peligro:hover { transform: none; }
}
`;
