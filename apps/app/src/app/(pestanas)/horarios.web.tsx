import {
  Clock,
  Hospital,
  Plus,
  Sparkles,
  Stethoscope,
  Trash2,
  WifiOff,
  Zap,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { Cifra, CSS_CITAS } from '@/componentes/web/citas-web';
import { CalendarioMedico, CSS_CALENDARIO } from '@/componentes/web/calendario-medico';
import { PaginaWeb } from '@/componentes/web/marco';
import {
  CORTO_DIA,
  type ConsultorioHorario,
  type DatosBloque,
  DURACIONES,
  horaLegible,
  minutosBloque,
  NOMBRE_DIA,
  SEMANA,
  type TipoHora,
  useHorarios,
} from '@/datos/horarios';
import { colores, fuentes } from '@/tema/tokens';

const horasSemana = (cs: ConsultorioHorario[]) =>
  cs.filter((c) => c.activo).reduce((t, c) => t + c.bloques.reduce((s, b) => s + minutosBloque(b), 0), 0) / 60;

export default function HorariosWeb() {
  return (
    <RequiereSesion titulo="Horarios">
      {(token) => (
        <SoloMedicos titulo="Horarios">
          <PaginaHorarios token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

function PaginaHorarios({ token }: { token: string }) {
  const datos = useHorarios(token);
  const { consultorios, error, cargar } = datos;
  const estrecho = useWindowDimensions().width < 760;
  const [vista, setVista] = useState<'calendario' | 'plantilla'>('calendario');
  return (
    <PaginaWeb ancho={1180}>
      <style>{CSS_CITAS + CSS + CSS_CALENDARIO}</style>
      <header
        className="mc-cabeza"
        style={{ padding: estrecho ? '26px 20px 22px' : '36px 36px 30px', borderRadius: estrecho ? 24 : 32 }}>
        <div className="mc-cabeza-texto">
          <span className="mc-etiqueta">
            <Clock size={14} color={colores.agua} strokeWidth={2.4} />
            Tu disponibilidad
          </span>
          <h1 className="mc-titulo" style={{ fontSize: estrecho ? 34 : 46 }}>
            Horarios
          </h1>
          <p className="hr-resumen">Elige los días y las horas en que atiendes. Fuera de ellos nadie podrá reservarte.</p>
        </div>
        <div className="mc-cabeza-lado">
          {consultorios ? (
            <div className="mc-cifras">
              <Cifra icono={Clock} valor={Math.round(horasSemana(consultorios))} texto="Horas a la semana" />
              <Cifra icono={Hospital} valor={consultorios.filter((c) => c.activo).length} texto="Consultorios" />
            </div>
          ) : null}
        </div>
      </header>

      {error && !consultorios ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tus horarios"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : !consultorios ? (
        <Cargando />
      ) : consultorios.length === 0 ? (
        <Aviso
          icono={Stethoscope}
          titulo="Aún no tienes consultorios"
          texto="Cuando el equipo de Sanu apruebe tus consultorios, aquí podrás publicar tus horarios."
        />
      ) : (
        <section className="mc-seccion" aria-label="Horarios">
          <div className="hr-seccion-cabeza">
            <div className="hr-vistas" role="tablist" aria-label="Vista">
              {(
                [
                  ['calendario', 'Calendario'],
                  ['plantilla', 'Plantilla semanal'],
                ] as const
              ).map(([v, texto]) => (
                <button key={v} type="button" role="tab" aria-selected={vista === v} className="hr-vista" onClick={() => setVista(v)}>
                  {texto}
                </button>
              ))}
            </div>
            <span className="hr-pista">
              {vista === 'calendario'
                ? 'Cada día sigue tu plantilla semanal. Pulsa un día para cambiar solo ese día.'
                : 'Tu semana típica: llena el calendario automáticamente.'}
            </span>
          </div>
          {vista === 'calendario' ? (
            <CalendarioMedico token={token} consultorios={consultorios} recargarPlantilla={cargar} estrecho={estrecho} />
          ) : (
            <MiSemana consultorios={consultorios} datos={datos} estrecho={estrecho} />
          )}
        </section>
      )}
    </PaginaWeb>
  );
}

// ---------------------------------------------------------------------------
// Mi semana
// ---------------------------------------------------------------------------

type Edicion = (DatosBloque & { id: string | null }) | null;

function MiSemana({
  consultorios,
  datos,
  estrecho,
}: {
  consultorios: ConsultorioHorario[];
  datos: ReturnType<typeof useHorarios>;
  estrecho: boolean;
}) {
  const [elegido, setElegido] = useState(consultorios[0].medicoConsultorioId);
  const [edicion, setEdicion] = useState<Edicion>(null);
  const editor = useRef<HTMLDivElement>(null);
  const actual = consultorios.find((c) => c.medicoConsultorioId === elegido) ?? consultorios[0];

  // Bloques de los otros consultorios el mismo día: se muestran atenuados para ver los cruces.
  const otros = (dia: number) =>
    consultorios
      .filter((c) => c.medicoConsultorioId !== actual.medicoConsultorioId && c.activo)
      .flatMap((c) => c.bloques.filter((b) => b.diaSemana === dia).map((b) => ({ ...b, consultorio: c.nombre })));

  const editar = (e: Edicion) => {
    setEdicion(e);
    requestAnimationFrame(() => editor.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  const nuevo = (dia: number) =>
    editar({ id: null, medicoConsultorioId: actual.medicoConsultorioId, diaSemana: dia, inicio: '08:00', fin: '12:00', duracionMinutos: 30, tipo: 'automatica' });

  return (
    <div className="mc-seccion">
      <span className="hr-leyenda">
        <i className="hr-punto hr-auto" /> Automática: se confirma sola
        <i className="hr-punto hr-flex" /> Flexible: la confirmas tú
      </span>

      {consultorios.length > 1 ? (
        <div className="hr-consultorios" role="tablist" aria-label="Consultorio">
          {consultorios.map((c) => (
            <button
              key={c.medicoConsultorioId}
              type="button"
              role="tab"
              aria-selected={c.medicoConsultorioId === actual.medicoConsultorioId}
              className="hr-consultorio"
              onClick={() => {
                setElegido(c.medicoConsultorioId);
                setEdicion(null);
              }}>
              <Hospital size={16} color="currentColor" strokeWidth={2.1} />
              <span>
                {c.nombre}
                {!c.activo ? <em> · inactivo</em> : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="hr-semana" style={{ gridTemplateColumns: estrecho ? '1fr' : 'repeat(7, minmax(0, 1fr))' }}>
        {SEMANA.map((dia) => {
          const bloques = actual.bloques.filter((b) => b.diaSemana === dia);
          const ajenos = otros(dia);
          return (
            <div key={dia} className="hr-dia" style={estrecho ? { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' } : undefined}>
              <span className="hr-dia-nombre" style={estrecho ? { width: 90 } : undefined}>
                {estrecho ? NOMBRE_DIA[dia] : CORTO_DIA[dia]}
              </span>
              {bloques.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`hr-bloque ${b.tipo === 'flexible' ? 'hr-bloque-flex' : 'hr-bloque-auto'}`}
                  aria-pressed={edicion?.id === b.id}
                  aria-label={`${NOMBRE_DIA[dia]} de ${horaLegible(b.inicio)} a ${horaLegible(b.fin)}, citas de ${b.duracionMinutos} minutos, ${b.tipo === 'flexible' ? 'flexible' : 'automática'}. Editar`}
                  onClick={() => editar({ ...b, medicoConsultorioId: actual.medicoConsultorioId })}>
                  <b>
                    {b.inicio}–{b.fin}
                  </b>
                  <span>
                    {b.tipo === 'flexible' ? 'Flexible' : 'Automática'} · {b.duracionMinutos}′
                  </span>
                </button>
              ))}
              {ajenos.map((b) => (
                <span key={b.id} className="hr-bloque hr-bloque-ajeno" title={`En ${b.consultorio}`}>
                  <b>
                    {b.inicio}–{b.fin}
                  </b>
                  <span>{b.consultorio}</span>
                </span>
              ))}
              {bloques.length === 0 && ajenos.length === 0 && !estrecho ? <span className="hr-libre">Sin consulta</span> : null}
              <button type="button" className="hr-anadir" onClick={() => nuevo(dia)} aria-label={`Añadir horario el ${NOMBRE_DIA[dia]}`}>
                <Plus size={15} color="currentColor" strokeWidth={2.4} />
                {estrecho ? 'Añadir' : null}
              </button>
            </div>
          );
        })}
      </div>

      <div ref={editor}>
        {edicion ? (
          <EditorBloque
            key={`${edicion.id ?? 'nuevo'}-${edicion.diaSemana}`}
            inicial={edicion}
            consultorio={actual.nombre}
            datos={datos}
            cerrar={() => setEdicion(null)}
          />
        ) : null}
      </div>
      <p className="hr-pista">Cambiar o quitar un horario no cancela las citas ya reservadas: solo cambia las horas que se ofrecen.</p>
    </div>
  );
}

function EditorBloque({
  inicial,
  consultorio,
  datos,
  cerrar,
}: {
  inicial: NonNullable<Edicion>;
  consultorio: string;
  datos: ReturnType<typeof useHorarios>;
  cerrar: () => void;
}) {
  const [b, setB] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const cambiar = (c: Partial<DatosBloque>) => setB((x) => ({ ...x, ...c }));
  const duracion = minutosBloque(b);
  const citas = duracion > 0 ? Math.floor(duracion / b.duracionMinutos) : 0;

  const guardar = async () => {
    setOcupado(true);
    const { id, ...resto } = b;
    const fallo = await datos.guardarBloque(id, resto);
    setOcupado(false);
    if (fallo) setError(fallo);
    else cerrar();
  };
  const quitar = async () => {
    if (!b.id) return;
    setOcupado(true);
    const fallo = await datos.borrarBloque(b.id);
    setOcupado(false);
    if (fallo) setError(fallo);
    else cerrar();
  };

  return (
    <div className="hr-editor" role="group" aria-label={b.id ? 'Editar horario' : 'Nuevo horario'}>
      <div className="hr-editor-cabeza">
        <strong>{b.id ? 'Editar horario' : 'Nuevo horario'}</strong>
        <span>{consultorio}</span>
      </div>

      <div className="hr-campo">
        <span>Día</span>
        <div className="hr-fichas">
          {SEMANA.map((d) => (
            <button key={d} type="button" className="hr-chip hr-ficha" aria-pressed={b.diaSemana === d} onClick={() => cambiar({ diaSemana: d })}>
              {CORTO_DIA[d]}
            </button>
          ))}
        </div>
      </div>

      <div className="hr-fila">
        <label className="hr-campo">
          <span>Desde</span>
          <input type="time" step={300} value={b.inicio} onChange={(e) => cambiar({ inicio: e.target.value })} />
        </label>
        <label className="hr-campo">
          <span>Hasta</span>
          <input type="time" step={300} value={b.fin} onChange={(e) => cambiar({ fin: e.target.value })} />
        </label>
        <div className="hr-campo">
          <span>Cada cita dura</span>
          <div className="hr-fichas">
            {DURACIONES.map((d) => (
              <button key={d} type="button" className="hr-chip hr-ficha" aria-pressed={b.duracionMinutos === d} onClick={() => cambiar({ duracionMinutos: d })}>
                {d} min
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="hr-campo">
        <span>¿Cómo se confirman?</span>
        <div className="hr-tipos">
          {(
            [
              ['automatica', Zap, 'Automática', 'El paciente reserva y la cita queda confirmada al instante.'],
              ['flexible', Sparkles, 'Flexible', 'El paciente la pide y tú la aceptas, la declinas o propones otra hora. Ideal si a veces te toca quirófano.'],
            ] as const
          ).map(([tipo, Icono, titulo, texto]) => (
            <button key={tipo} type="button" className={`hr-tipo hr-tipo-${tipo}`} aria-pressed={b.tipo === tipo} onClick={() => cambiar({ tipo: tipo as TipoHora })}>
              <span className="hr-tipo-icono">
                <Icono size={18} color={colores.tinta} strokeWidth={2.2} />
              </span>
              <span>
                <b>{titulo}</b>
                {texto}
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className="hr-calculo">
        {citas > 0
          ? `${NOMBRE_DIA[b.diaSemana]}: ${citas} ${citas === 1 ? 'cita' : 'citas'} de ${b.duracionMinutos} minutos, de ${horaLegible(b.inicio)} a ${horaLegible(b.fin)}.`
          : 'Revisa las horas: el final debe ser posterior al inicio.'}
      </p>
      {error ? (
        <p className="mc-error" role="alert">
          {error}
        </p>
      ) : null}

      {borrando ? (
        <div className="mc-confirmar">
          <span>¿Quitar este horario? Las citas ya reservadas se mantienen.</span>
          <div className="mc-acciones">
            <button type="button" className="mc-boton-peligro mc-lleno" disabled={ocupado} onClick={() => void quitar()}>
              {ocupado ? 'Quitando…' : 'Sí, quitar'}
            </button>
            <button type="button" className="mc-boton-suave" onClick={() => setBorrando(false)}>
              No
            </button>
          </div>
        </div>
      ) : (
        <div className="mc-acciones hr-acciones">
          <button type="button" className="mc-boton-oscuro" disabled={ocupado || citas === 0} onClick={() => void guardar()}>
            {ocupado ? 'Guardando…' : b.id ? 'Guardar cambios' : 'Añadir horario'}
          </button>
          <button type="button" className="mc-boton-suave" onClick={cerrar}>
            Cancelar
          </button>
          {b.id ? (
            <button type="button" className="mc-boton-suave mc-cancelar hr-quitar" onClick={() => setBorrando(true)}>
              <Trash2 size={15} color={colores.error} strokeWidth={2.2} />
              Quitar
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

const CSS = `
.hr-resumen { margin: 0; max-width: 460px; font-family: ${fuentes.media}; font-size: 15px; line-height: 1.5; color: ${colores.sobreTintaSuave}; }
.hr-seccion-cabeza { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 6px 14px; }
.hr-pista { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.hr-pista { margin: 0; }
.hr-leyenda { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tinta2}; }
.hr-punto { display: inline-block; width: 10px; height: 10px; border-radius: 4px; margin-left: 8px; }
.hr-auto { background: #8EC5FF; }
.hr-flex { background: #B9A2FF; }

.hr-vistas { display: inline-flex; padding: 4px; border-radius: 16px; background: ${colores.superficie}; border: 1px solid ${colores.linea}; }
.hr-vista {
  min-height: 40px; padding: 0 16px; border-radius: 12px; border: 0; background: none; cursor: pointer;
  font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta2};
}
.hr-vista[aria-selected="true"] { background: ${colores.tinta}; color: ${colores.sobreTinta}; }
.hr-vista:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.hr-seccion-cabeza { align-items: center; }
.hr-consultorios { display: flex; gap: 8px; flex-wrap: wrap; }
.hr-consultorio {
  display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 999px; cursor: pointer;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; color: ${colores.tinta2};
  font-family: ${fuentes.semi}; font-size: 14px; transition: background-color 160ms ease, color 160ms ease;
}
.hr-consultorio em { font-style: normal; color: ${colores.tenue}; }
.hr-consultorio[aria-selected="true"] { background: ${colores.tinta}; border-color: ${colores.tinta}; color: ${colores.sobreTinta}; }

.hr-semana { display: grid; gap: 10px; }
.hr-dia {
  display: flex; flex-direction: column; gap: 8px; min-width: 0; padding: 12px 10px; border-radius: 22px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea};
}
.hr-dia-nombre { font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta}; padding: 0 4px; }
.hr-bloque {
  display: flex; flex-direction: column; gap: 2px; padding: 8px 8px; border-radius: 14px; border: 1px solid transparent; text-align: left;
  font-family: ${fuentes.media}; font-size: 11.5px; color: ${colores.tinta2}; cursor: pointer; transition: transform 160ms ease, box-shadow 160ms ease;
}
.hr-bloque b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 13.5px; color: ${colores.tinta}; white-space: nowrap; }
.hr-bloque span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hr-bloque-auto { background: linear-gradient(160deg, #FFFFFF -30%, #CFE6FF 120%); border-color: #B7D8FF; }
.hr-bloque-flex { background: linear-gradient(160deg, #FFFFFF -30%, #E3DAFF 120%); border-color: #CDBFFF; }
.hr-bloque:hover { transform: translateY(-1px); box-shadow: 0 10px 20px -16px rgba(14,42,71,0.6); }
.hr-bloque[aria-pressed="true"] { outline: 2px solid ${colores.tinta}; outline-offset: 1px; }
.hr-bloque-ajeno { cursor: default; background: repeating-linear-gradient(135deg, ${colores.superficie2}, ${colores.superficie2} 6px, ${colores.superficie} 6px, ${colores.superficie} 12px); border: 1px dashed ${colores.linea}; }
.hr-bloque-ajeno:hover { transform: none; box-shadow: none; }
.hr-bloque-ajeno b { color: ${colores.tenue}; }
.hr-libre { font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tenue}; padding: 0 4px; }
.hr-anadir {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 0 12px; margin-top: auto; border-radius: 12px; cursor: pointer;
  background: none; border: 1px dashed ${colores.aguaBorde}; color: ${colores.tinta2}; font-family: ${fuentes.semi}; font-size: 13px;
  transition: background-color 160ms ease;
}
.hr-anadir:hover { background: ${colores.aguaSuave}; }

.hr-editor {
  display: flex; flex-direction: column; gap: 16px; padding: 20px; border-radius: 26px;
  background: ${colores.superficie}; border: 1px solid ${colores.linea}; box-shadow: 0 18px 40px -30px rgba(14, 42, 71, 0.45);
}
.hr-editor { border-color: ${colores.aguaBorde}; }
.hr-editor-cabeza { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.hr-editor-cabeza strong { font-family: ${fuentes.negrita}; font-weight: normal; font-size: 18px; color: ${colores.tinta}; }
.hr-editor-cabeza span { font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tenue}; }
.hr-fila { display: flex; flex-wrap: wrap; gap: 14px; }
.hr-campo { display: flex; flex-direction: column; gap: 6px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; }
.hr-campo input[type="time"] {
  min-height: 46px; box-sizing: border-box; padding: 0 14px; border-radius: 14px; border: 1px solid ${colores.linea}; background: ${colores.superficie2};
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; outline: none;
}
.hr-campo input:focus { border-color: ${colores.aguaBorde}; background: ${colores.superficie}; box-shadow: 0 0 0 3px ${colores.aguaSuave}; }
.hr-fichas { display: flex; flex-wrap: wrap; gap: 6px; }
.hr-ficha { flex-direction: row; min-height: 40px; min-width: 52px; font-size: 14px; color: ${colores.tinta}; }
.hr-tipos { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
.hr-tipo {
  display: flex; gap: 12px; align-items: flex-start; padding: 14px; border-radius: 18px; cursor: pointer; text-align: left;
  background: ${colores.superficie}; border: 1.5px solid ${colores.linea}; font-family: ${fuentes.media}; font-size: 13px; line-height: 1.45; color: ${colores.tenue};
  transition: border-color 160ms ease, background-color 160ms ease;
}
.hr-tipo b { display: block; font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; color: ${colores.tinta}; margin-bottom: 2px; }
.hr-tipo-icono { flex-shrink: 0; width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; }
.hr-tipo-automatica .hr-tipo-icono { background: linear-gradient(145deg, #FFFFFF, #8EC5FF); }
.hr-tipo-flexible .hr-tipo-icono { background: linear-gradient(145deg, #FFFFFF, #B9A2FF); }
.hr-tipo-automatica[aria-pressed="true"] { border-color: #6FAEF5; background: #F1F7FF; }
.hr-tipo-flexible[aria-pressed="true"] { border-color: #9C82F5; background: #F6F2FF; }
.hr-calculo { margin: 0; padding: 10px 14px; border-radius: 14px; background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta}; }
.hr-acciones { flex-wrap: wrap; }
.hr-quitar { margin-left: auto; }

.hr-consultorio:focus-visible, .hr-bloque:focus-visible, .hr-anadir:focus-visible, .hr-tipo:focus-visible {
  outline: 3px solid ${colores.agua}; outline-offset: 2px;
}

/* Fichas de elección. */
.hr-chip {
  display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 6px 12px;
  border-radius: 12px; border: 1px solid ${colores.linea}; background: ${colores.superficie}; cursor: pointer;
  font-family: ${fuentes.semi}; transition: background-color 160ms ease, border-color 160ms ease;
}
.hr-chip:hover { border-color: ${colores.aguaBorde}; }
.hr-chip[aria-pressed="true"] { background: ${colores.tinta}; border-color: ${colores.tinta}; color: ${colores.sobreTinta}; }
.hr-chip:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  .hr-bloque, .hr-tipo, .hr-anadir, .hr-consultorio, .hr-chip { transition: none; }
  .hr-bloque:hover { transform: none; }
}
`;
