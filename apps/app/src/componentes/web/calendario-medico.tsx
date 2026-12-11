import { router } from 'expo-router';
import { CalendarCheck, ChevronLeft, ChevronRight, Copy, Plus, RotateCcw, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  bloquesPlantilla,
  citaCubierta,
  type CitaDelDia,
  type ConsultorioHorario,
  CORTO_DIA,
  diaSemanaDe,
  DURACIONES,
  hhmmCaracas,
  horaLegible,
  hoyCaracas,
  minutosBloque,
  NOMBRE_DIA,
  SEMANA,
  sumarDias,
  type Tramo,
  useCalendario,
} from '@/datos/horarios';
import { colores, fuentes } from '@/tema/tokens';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const PLURAL_DIA = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

/** «Martes 15 de diciembre». */
function fechaLarga(fecha: string): string {
  const [, m, d] = fecha.split('-').map(Number);
  return `${NOMBRE_DIA[diaSemanaDe(fecha)]} ${d} de ${MESES[m - 1]}`;
}

/** Lunes de la semana de una fecha. */
const lunesDe = (fecha: string) => sumarDias(fecha, -((diaSemanaDe(fecha) + 6) % 7));

/** Días que se muestran para un mes: de lunes a domingo, completando las semanas. */
function diasDelMes(mes: string): string[] {
  const primero = `${mes}-01`;
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const desde = lunesDe(primero);
  const hasta = sumarDias(lunesDe(ultimo), 6);
  const dias: string[] = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) dias.push(d);
  return dias;
}

const mesDe = (fecha: string) => fecha.slice(0, 7);
function moverMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1 + n, 1));
  return f.toISOString().slice(0, 7);
}
const nombreMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1][0].toUpperCase()}${MESES[m - 1].slice(1)} ${a}`;
};

/** «8», «14:30»: lo justo para que quepa en la celda. */
const corta = (hhmm: string) => `${Number(hhmm.slice(0, 2))}${hhmm.slice(3) === '00' ? '' : `:${hhmm.slice(3)}`}`;

const iguales = (a: Tramo[], b: Tramo[]) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Calendario del médico: cada día sigue su plantilla semanal salvo que lo ajuste a mano.
 * Al pulsar un día se editan sus horas, solo para ese día o para todos los de esa semana.
 */
export function CalendarioMedico({
  token,
  consultorios,
  recargarPlantilla,
  estrecho,
}: {
  token: string;
  consultorios: ConsultorioHorario[];
  recargarPlantilla: () => Promise<void>;
  estrecho: boolean;
}) {
  const hoy = hoyCaracas();
  const [mes, setMes] = useState(mesDe(hoy));
  const [elegido, setElegido] = useState(hoy);
  const [aviso, setAviso] = useState<string | null>(null);
  const dias = diasDelMes(mes);
  const cal = useCalendario(token, dias[0], dias[dias.length - 1]);
  const activos = consultorios.filter((c) => c.activo);
  const nombreConsultorio = new Map(consultorios.map((c) => [c.medicoConsultorioId, c.nombre]));

  const efectivo = (fecha: string): { ajustado: boolean; bloques: Tramo[] } => {
    const ajuste = cal.datos?.ajustes.get(fecha);
    if (ajuste) return { ajustado: true, bloques: ajuste };
    return { ajustado: false, bloques: bloquesPlantilla(consultorios, diaSemanaDe(fecha)) };
  };
  const citasDe = (fecha: string): CitaDelDia[] => cal.datos?.citas.filter((c) => hhmmFecha(c.inicio) === fecha) ?? [];

  const irAMes = (nuevo: string) => {
    setMes(nuevo);
    setElegido(nuevo === mesDe(hoy) ? hoy : `${nuevo}-01` < hoy ? hoy : `${nuevo}-01`);
    setAviso(null);
  };

  const copiarSemana = async () => {
    const lunes = lunesDe(elegido);
    let fallo: string | null = null;
    let copiados = 0;
    for (let i = 0; i < 7 && !fallo; i++) {
      const origen = sumarDias(lunes, i);
      const destino = sumarDias(origen, 7);
      if (destino < hoy) continue;
      const a = efectivo(origen);
      const b = efectivo(destino);
      // Si los dos siguen la plantilla ya son iguales: no hace falta ajustar nada.
      if (!a.ajustado && !b.ajustado) continue;
      if (iguales(a.bloques, b.bloques)) continue;
      fallo = await cal.ajustarDia(destino, a.bloques);
      copiados++;
    }
    setAviso(
      fallo ??
        (copiados === 0
          ? 'La semana siguiente ya es igual a esta.'
          : `Listo: la semana del ${Number(sumarDias(lunes, 7).slice(8))} ya tiene las mismas horas que esta.`),
    );
  };

  const elegidoEnVista = dias.includes(elegido) && elegido >= hoy;
  const ef = efectivo(elegido);

  return (
    <div className={`cal-envoltura${estrecho ? ' cal-estrecho' : ''}`} style={{ gridTemplateColumns: estrecho ? '1fr' : 'minmax(0, 1.55fr) minmax(320px, 1fr)' }}>
      <div className="cal-tarjeta">
        <div className="cal-barra">
          <button type="button" className="cal-flecha" aria-label="Mes anterior" disabled={mes <= mesDe(hoy)} onClick={() => irAMes(moverMes(mes, -1))}>
            <ChevronLeft size={18} color={colores.tinta} strokeWidth={2.2} />
          </button>
          <strong className="cal-mes" aria-live="polite">
            {nombreMes(mes)}
          </strong>
          <button type="button" className="cal-flecha" aria-label="Mes siguiente" disabled={mes >= moverMes(mesDe(hoy), 12)} onClick={() => irAMes(moverMes(mes, 1))}>
            <ChevronRight size={18} color={colores.tinta} strokeWidth={2.2} />
          </button>
          {mes !== mesDe(hoy) ? (
            <button type="button" className="cal-hoy" onClick={() => irAMes(mesDe(hoy))}>
              Hoy
            </button>
          ) : null}
        </div>

        <div className="cal-rejilla" role="grid" aria-label={`Calendario de ${nombreMes(mes)}`} aria-busy={!cal.datos}>
          {SEMANA.map((d) => (
            <span key={d} className="cal-cabecera" role="columnheader">
              {estrecho ? CORTO_DIA[d][0] : CORTO_DIA[d]}
            </span>
          ))}
          {dias.map((fecha) => {
            const pasado = fecha < hoy;
            const fuera = mesDe(fecha) !== mes;
            const { ajustado, bloques } = efectivo(fecha);
            const citas = citasDe(fecha).length;
            const cerrado = bloques.length === 0;
            const tipos = new Set(bloques.map((b) => b.tipo));
            return (
              <button
                key={fecha}
                type="button"
                role="gridcell"
                className="cal-dia"
                data-pasado={pasado || undefined}
                data-fuera={fuera || undefined}
                data-cerrado={(cerrado && cal.datos) || undefined}
                data-hoy={fecha === hoy || undefined}
                aria-selected={fecha === elegido}
                disabled={pasado}
                aria-label={`${fechaLarga(fecha)}: ${cerrado ? 'no atiendes' : bloques.map((b) => `${b.inicio} a ${b.fin}`).join(', ')}${ajustado ? ', ajustado a mano' : ''}${citas ? `, ${citas} ${citas === 1 ? 'cita' : 'citas'}` : ''}`}
                onClick={() => {
                  setElegido(fecha);
                  setAviso(null);
                  // En el móvil el editor queda debajo del calendario.
                  if (estrecho) requestAnimationFrame(() => document.getElementById('cal-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                }}>
                <span className="cal-num">
                  {Number(fecha.slice(8))}
                  {ajustado ? <i className="cal-ajustado" title="Ajustado solo este día" /> : null}
                </span>
                {!cal.datos ? null : estrecho ? (
                  <span className="cal-puntos">
                    {[...tipos].map((t) => (
                      <i key={t} className={`cal-punto cal-${t}`} />
                    ))}
                  </span>
                ) : cerrado ? (
                  <span className="cal-libre">{pasado ? '' : 'No atiendes'}</span>
                ) : (
                  <>
                    {bloques.slice(0, 2).map((b, i) => (
                      <span key={i} className={`cal-tramo cal-${b.tipo}`}>
                        {corta(b.inicio)}–{corta(b.fin)}
                      </span>
                    ))}
                    {bloques.length > 2 ? <span className="cal-mas">+{bloques.length - 2} más</span> : null}
                  </>
                )}
                {citas > 0 ? <span className="cal-citas">{estrecho ? citas : `${citas} ${citas === 1 ? 'cita' : 'citas'}`}</span> : null}
              </button>
            );
          })}
        </div>

        <div className="cal-pie">
          <span className="cal-leyenda">
            <i className="cal-punto cal-automatica" /> Automática
            <i className="cal-punto cal-flexible" /> Flexible
            <i className="cal-ajustado cal-ajustado-leyenda" /> Ajustado solo ese día
          </span>
          <button type="button" className="mc-boton-suave cal-copiar" disabled={!cal.datos} onClick={() => void copiarSemana()}>
            <Copy size={15} color={colores.tinta} strokeWidth={2.2} />
            Copiar esta semana a la siguiente
          </button>
        </div>
        {aviso ? (
          <p className="cal-aviso" role="status">
            {aviso}
          </p>
        ) : null}
        {cal.error ? (
          <p className="mc-error" role="alert">
            {cal.error}
          </p>
        ) : null}
      </div>

      {elegidoEnVista && cal.datos ? (
        <EditorDia
          key={`${elegido}-${JSON.stringify(ef)}`}
          fecha={elegido}
          ajustado={ef.ajustado}
          inicial={ef.bloques}
          citas={citasDe(elegido)}
          consultorios={activos}
          nombreConsultorio={nombreConsultorio}
          cal={cal}
          recargarPlantilla={recargarPlantilla}
        />
      ) : (
        <div className="cal-tarjeta cal-vacio">Elige un día del calendario para ver y cambiar sus horas.</div>
      )}
    </div>
  );
}

/** AAAA-MM-DD en Caracas de un instante ISO. */
function hhmmFecha(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date(iso));
}

function EditorDia({
  fecha,
  ajustado,
  inicial,
  citas,
  consultorios,
  nombreConsultorio,
  cal,
  recargarPlantilla,
}: {
  fecha: string;
  ajustado: boolean;
  inicial: Tramo[];
  citas: CitaDelDia[];
  consultorios: ConsultorioHorario[];
  nombreConsultorio: Map<string, string>;
  cal: ReturnType<typeof useCalendario>;
  recargarPlantilla: () => Promise<void>;
}) {
  const [bloques, setBloques] = useState<Tramo[]>(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const dow = diaSemanaDe(fecha);
  const cambiado = !iguales(bloques, inicial);
  const invalido = bloques.some((b) => minutosBloque(b) < b.duracionMinutos);
  const fuera = citas.filter((c) => !citaCubierta(c, bloques));
  const totalCitas = bloques.reduce((t, b) => t + Math.max(0, Math.floor(minutosBloque(b) / b.duracionMinutos)), 0);

  const cambiar = (i: number, c: Partial<Tramo>) => setBloques((bs) => bs.map((b, j) => (j === i ? { ...b, ...c } : b)));
  const anadir = () => {
    const ultimo = bloques[bloques.length - 1];
    const inicio = ultimo && ultimo.fin < '20:00' ? ultimo.fin : '08:00';
    const fin = `${String(Math.min(23, Number(inicio.slice(0, 2)) + 4)).padStart(2, '0')}:${inicio.slice(3)}`;
    setBloques((bs) => [
      ...bs,
      { medicoConsultorioId: ultimo?.medicoConsultorioId ?? consultorios[0].medicoConsultorioId, inicio, fin, duracionMinutos: ultimo?.duracionMinutos ?? 30, tipo: ultimo?.tipo ?? 'automatica' },
    ]);
  };

  const hacer = async (accion: () => Promise<string | null>, listo: string) => {
    setOcupado(true);
    setError(null);
    setHecho(null);
    const fallo = await accion();
    setOcupado(false);
    if (fallo) setError(fallo);
    else setHecho(listo);
  };
  const ordenados = () => [...bloques].sort((a, b) => a.inicio.localeCompare(b.inicio));

  return (
    <div className="cal-tarjeta cal-editor" id="cal-editor">
      <div className="cal-editor-cabeza">
        <strong>{fechaLarga(fecha)}</strong>
        <span className={`cal-estado ${ajustado ? 'cal-estado-ajustado' : ''}`}>
          {ajustado ? (inicial.length === 0 ? 'Cerrado solo este día' : 'Ajustado solo este día') : `Según tu plantilla de los ${PLURAL_DIA[dow]}`}
        </span>
      </div>

      {bloques.length === 0 ? (
        <p className="cal-cerrado-texto">Este día no atiendes: nadie puede reservarte.</p>
      ) : (
        <ul className="cal-bloques">
          {bloques.map((b, i) => (
            <li key={i} className={`cal-bloque cal-bloque-${b.tipo}`}>
              <div className="cal-bloque-fila">
                <input type="time" step={300} aria-label="Desde" value={b.inicio} onChange={(e) => cambiar(i, { inicio: e.target.value })} />
                <span aria-hidden>–</span>
                <input type="time" step={300} aria-label="Hasta" value={b.fin} onChange={(e) => cambiar(i, { fin: e.target.value })} />
                <button type="button" className="cal-quitar" aria-label={`Quitar el bloque de ${b.inicio} a ${b.fin}`} onClick={() => setBloques((bs) => bs.filter((_, j) => j !== i))}>
                  <X size={16} color={colores.tenue} strokeWidth={2.2} />
                </button>
              </div>
              <div className="cal-bloque-fila">
                <select aria-label="Duración de cada cita" value={b.duracionMinutos} onChange={(e) => cambiar(i, { duracionMinutos: Number(e.target.value) })}>
                  {DURACIONES.map((d) => (
                    <option key={d} value={d}>
                      Citas de {d} min
                    </option>
                  ))}
                </select>
                <div className="cal-tipo" role="group" aria-label="Cómo se confirman">
                  {(['automatica', 'flexible'] as const).map((t) => (
                    <button key={t} type="button" aria-pressed={b.tipo === t} onClick={() => cambiar(i, { tipo: t })}>
                      {t === 'automatica' ? 'Automática' : 'Flexible'}
                    </button>
                  ))}
                </div>
              </div>
              {consultorios.length > 1 ? (
                <select aria-label="Consultorio" value={b.medicoConsultorioId} onChange={(e) => cambiar(i, { medicoConsultorioId: e.target.value })}>
                  {consultorios.map((c) => (
                    <option key={c.medicoConsultorioId} value={c.medicoConsultorioId}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              ) : null}
              {minutosBloque(b) < b.duracionMinutos ? <span className="mc-pista">Revisa las horas: no cabe ni una cita.</span> : null}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="cal-anadir" onClick={anadir}>
        <Plus size={15} color="currentColor" strokeWidth={2.4} />
        Añadir horas
      </button>

      {bloques.length > 0 && !invalido ? (
        <p className="cal-resumen">
          {totalCitas} {totalCitas === 1 ? 'cita posible' : 'citas posibles'} · {bloques.map((b) => `${horaLegible(b.inicio)} a ${horaLegible(b.fin)}`).join(', ')}
        </p>
      ) : null}

      {citas.length > 0 ? (
        <div className="cal-citas-dia">
          <strong>
            {citas.length} {citas.length === 1 ? 'cita reservada' : 'citas reservadas'}
          </strong>
          <ul>
            {citas.map((c) => (
              <li key={c.id} data-fuera={!citaCubierta(c, bloques) || undefined}>
                <b>{horaLegible(hhmmCaracas(c.inicio))}</b> · {c.pacienteNombre}
                {nombreConsultorio.size > 1 ? ` · ${nombreConsultorio.get(c.medicoConsultorioId)}` : ''}
              </li>
            ))}
          </ul>
          {fuera.length > 0 ? (
            <div className="cal-fuera">
              {fuera.length === 1 ? 'Una cita queda fuera de estas horas.' : `${fuera.length} citas quedan fuera de estas horas.`} Se mantiene
              {fuera.length === 1 ? '' : 'n'}: muéve{fuera.length === 1 ? 'la' : 'las'} o cancéla{fuera.length === 1 ? 'la' : 'las'} en Solicitudes.
              <button type="button" className="mc-boton-suave" onClick={() => router.push('/solicitudes')}>
                Ir a Solicitudes
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="mc-error" role="alert">
          {error}
        </p>
      ) : hecho ? (
        <p className="cal-hecho" role="status">
          {hecho}
        </p>
      ) : null}

      <div className="cal-acciones">
        <button
          type="button"
          className="mc-boton-oscuro"
          disabled={ocupado || invalido || !cambiado}
          onClick={() => void hacer(() => cal.ajustarDia(fecha, ordenados()), bloques.length ? 'Guardado solo para este día.' : 'Listo: este día no atiendes.')}>
          <CalendarCheck size={16} color={colores.sobreTinta} strokeWidth={2.2} />
          {bloques.length ? 'Guardar solo este día' : 'Cerrar solo este día'}
        </button>
        <button
          type="button"
          className="mc-boton-suave"
          disabled={ocupado || invalido || (!cambiado && !ajustado)}
          onClick={() =>
            void hacer(async () => {
              const fallo = await cal.cambiarPlantilla(dow, ordenados());
              if (fallo) return fallo;
              await recargarPlantilla();
              return ajustado ? cal.restaurarDia(fecha) : null;
            }, `Guardado para todos los ${PLURAL_DIA[dow]}. Los días que ajustaste a mano no cambian.`)
          }>
          Guardar para todos los {PLURAL_DIA[dow]}
        </button>
        {bloques.length > 0 && !(ajustado && inicial.length === 0) ? (
          <button type="button" className="mc-boton-suave mc-cancelar" disabled={ocupado} onClick={() => void hacer(() => cal.ajustarDia(fecha, []), 'Listo: este día no atiendes.')}>
            No atiendo este día
          </button>
        ) : null}
        {ajustado ? (
          <button type="button" className="mc-boton-suave" disabled={ocupado} onClick={() => void hacer(() => cal.restaurarDia(fecha), 'Este día vuelve a seguir tu plantilla.')}>
            <RotateCcw size={15} color={colores.tinta} strokeWidth={2.2} />
            Volver a la plantilla
          </button>
        ) : null}
      </div>
    </div>
  );
}

export const CSS_CALENDARIO = `
.cal-envoltura { display: grid; gap: 16px; align-items: start; }
.cal-tarjeta {
  display: flex; flex-direction: column; gap: 14px; min-width: 0; padding: 18px; border-radius: 26px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 18px 40px -30px rgba(14, 42, 71, 0.45);
}
.cal-vacio { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; border-style: dashed; box-shadow: none; }
.cal-barra { display: flex; align-items: center; gap: 8px; }
.cal-mes { flex: 1; text-align: center; font-family: ${fuentes.negrita}; font-weight: normal; font-size: 20px; color: ${colores.tinta}; }
.cal-flecha, .cal-hoy {
  min-width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; cursor: pointer;
  background: ${colores.superficie2}; border: 1px solid ${colores.linea}; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta};
}
.cal-hoy { padding: 0 12px; order: -1; }
.cal-flecha:disabled { opacity: 0.35; cursor: default; }
.cal-rejilla { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.cal-cabecera { text-align: center; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tenue}; padding-bottom: 2px; }
.cal-dia {
  position: relative; display: flex; flex-direction: column; align-items: stretch; gap: 3px; min-width: 0; min-height: 92px;
  padding: 7px 6px; border-radius: 14px; cursor: pointer; text-align: left;
  background: ${colores.superficie}; border: 1px solid ${colores.linea};
  transition: border-color 160ms ease, box-shadow 160ms ease;
}
.cal-dia:hover:not(:disabled) { border-color: ${colores.aguaBorde}; }
.cal-dia[aria-selected="true"] { border-color: ${colores.tinta}; box-shadow: 0 0 0 1.5px ${colores.tinta}; }
.cal-dia[data-fuera] { background: ${colores.superficie2}; }
.cal-dia[data-pasado] { opacity: 0.4; cursor: default; }
.cal-dia[data-cerrado]:not([data-pasado]) {
  background: repeating-linear-gradient(135deg, ${colores.superficie2}, ${colores.superficie2} 6px, ${colores.superficie} 6px, ${colores.superficie} 12px);
}
.cal-dia:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.cal-num { display: flex; align-items: center; gap: 5px; font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; padding: 0 2px; }
.cal-dia[data-hoy] .cal-num { color: ${colores.tinta}; }
.cal-dia[data-hoy] .cal-num::after { content: 'Hoy'; margin-left: auto; font-size: 10px; padding: 1px 6px; border-radius: 999px; background: ${colores.tinta}; color: ${colores.sobreTinta}; }
.cal-ajustado { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #F2A33A; box-shadow: 0 0 0 2px #FFE7C4; }
.cal-ajustado-leyenda { margin-left: 10px; }
.cal-tramo {
  display: block; padding: 3px 6px; border-radius: 7px; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta};
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.cal-tramo.cal-automatica { background: #DCEBFF; }
.cal-tramo.cal-flexible { background: #E9E1FF; }
.cal-mas, .cal-libre { font-family: ${fuentes.media}; font-size: 11px; color: ${colores.tenue}; padding: 0 2px; }
.cal-citas {
  margin-top: auto; align-self: flex-start; padding: 2px 7px; border-radius: 999px; background: #FFF1DC; color: #7A4F00;
  font-family: ${fuentes.semi}; font-size: 10.5px;
}
.cal-puntos { display: flex; gap: 3px; padding: 0 2px; }
.cal-punto { display: inline-block; width: 8px; height: 8px; border-radius: 3px; }
.cal-punto.cal-automatica { background: #8EC5FF; }
.cal-punto.cal-flexible { background: #B9A2FF; }
.cal-pie { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
.cal-leyenda { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; font-family: ${fuentes.media}; font-size: 12.5px; color: ${colores.tinta2}; }
.cal-leyenda .cal-punto { margin-left: 8px; }
.cal-leyenda .cal-punto:first-child { margin-left: 0; }
.cal-copiar { gap: 8px; }
.cal-aviso, .cal-hecho { margin: 0; padding: 10px 14px; border-radius: 14px; background: #D4EEDB; color: #1D6B3A; font-family: ${fuentes.semi}; font-size: 14px; }

.cal-editor { gap: 14px; }
.cal-editor-cabeza { display: flex; flex-direction: column; gap: 6px; }
.cal-editor-cabeza strong { font-family: ${fuentes.negrita}; font-weight: normal; font-size: 20px; color: ${colores.tinta}; }
.cal-estado { align-self: flex-start; padding: 4px 10px; border-radius: 999px; background: ${colores.superficie2}; font-family: ${fuentes.semi}; font-size: 12px; color: ${colores.tinta2}; }
.cal-estado-ajustado { background: #FFF1DC; color: #7A4F00; }
.cal-cerrado-texto { margin: 0; padding: 14px; border-radius: 16px; background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta2}; }
.cal-bloques { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.cal-bloque { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 18px; border: 1px solid transparent; }
.cal-bloque-automatica { background: #F1F7FF; border-color: #CFE3FF; }
.cal-bloque-flexible { background: #F6F2FF; border-color: #E0D6FF; }
.cal-bloque-fila { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-family: ${fuentes.semi}; color: ${colores.tenue}; }
.cal-bloque input[type="time"], .cal-bloque select {
  min-height: 40px; box-sizing: border-box; padding: 0 10px; border-radius: 12px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta}; outline: none;
}
.cal-bloque input[type="time"] { flex: 1; min-width: 104px; }
.cal-bloque select { flex: 1; min-width: 140px; }
.cal-bloque input:focus, .cal-bloque select:focus { border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 3px ${colores.aguaSuave}; }
.cal-quitar { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; background: none; border: 0; }
.cal-quitar:hover { background: ${colores.superficie}; }
.cal-tipo { display: inline-flex; padding: 3px; border-radius: 12px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; }
.cal-tipo button {
  min-height: 32px; padding: 0 10px; border-radius: 9px; border: 0; background: none; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 12.5px; color: ${colores.tenue};
}
.cal-tipo button[aria-pressed="true"] { background: ${colores.tinta}; color: ${colores.sobreTinta}; }
.cal-anadir {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; border-radius: 14px; cursor: pointer;
  background: none; border: 1px dashed ${colores.aguaBorde}; color: ${colores.tinta2}; font-family: ${fuentes.semi}; font-size: 14px;
}
.cal-anadir:hover { background: ${colores.aguaSuave}; }
.cal-resumen { margin: 0; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.cal-citas-dia { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: 16px; background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 13.5px; color: ${colores.tinta2}; }
.cal-citas-dia strong { font-family: ${fuentes.semi}; font-weight: normal; color: ${colores.tinta}; }
.cal-citas-dia ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 3px; }
.cal-citas-dia b { font-family: ${fuentes.semi}; font-weight: normal; color: ${colores.tinta}; }
.cal-citas-dia li[data-fuera] { color: #9A5B00; }
.cal-citas-dia li[data-fuera]::marker { color: #F2A33A; }
.cal-fuera { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 12px; background: #FFF1DC; color: #7A4F00; }
.cal-acciones { display: flex; flex-wrap: wrap; gap: 8px; }
.cal-acciones .mc-boton-oscuro, .cal-acciones .mc-boton-suave { gap: 8px; }
.cal-acciones .mc-boton-oscuro { flex: 1 1 100%; }
.cal-acciones .mc-boton-suave:disabled { opacity: 0.5; cursor: default; }
.cal-tipo button:focus-visible, .cal-anadir:focus-visible, .cal-quitar:focus-visible, .cal-flecha:focus-visible, .cal-hoy:focus-visible {
  outline: 3px solid ${colores.agua}; outline-offset: 2px;
}
.cal-estrecho .cal-tarjeta { padding: 14px 10px; }
.cal-estrecho .cal-rejilla { gap: 4px; }
.cal-estrecho .cal-dia { min-height: 54px; padding: 5px 4px; border-radius: 11px; }
.cal-estrecho .cal-dia[data-hoy] .cal-num::after { content: none; }
.cal-estrecho .cal-dia[data-hoy] .cal-num { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 2px; }
.cal-estrecho .cal-citas { padding: 1px 5px; }
.cal-estrecho .cal-bloque { padding: 10px 8px; }
.cal-estrecho .cal-bloque-fila { gap: 4px; }
.cal-estrecho .cal-bloque input[type="time"] { min-width: 0; padding: 0 6px; font-size: 13px; }
.cal-estrecho .cal-copiar { width: 100%; justify-content: center; }
@media (prefers-reduced-motion: reduce) { .cal-dia { transition: none; } }
`;
