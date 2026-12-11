import { router } from 'expo-router';
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  Clock,
  Hourglass,
  Inbox,
  MapPin,
  MessageSquare,
  Repeat2,
  Stethoscope,
  UserCheck,
  UserX,
  WifiOff,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import type { CitaMedico, HoraLibre } from '@/api/cliente';
import { Aviso, Boton, Cargando, InsigniaEstado } from '@/componentes/base';
import { BotonTarjeta } from '@/componentes/boton-tarjeta';
import { iniciales } from '@/componentes/directorio/portada';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { Cifra, CSS_CITAS, FichaFecha } from '@/componentes/web/citas-web';
import { PaginaWeb } from '@/componentes/web/marco';
import { permisosCita, useHorasLibres, useSolicitudes } from '@/datos/solicitudes';
import { conPunto } from '@/datos/mis-citas';
import { colores, fuentes, lavadoDe } from '@/tema/tokens';
import { cuandoAmigable, formatoDiaMes, formatoDiaSemana, formatoFechaHora, formatoHora } from '@/util/fechas';

type Datos = ReturnType<typeof useSolicitudes>;
type Panel = 'declinar' | 'proponer' | 'cancelar' | null;

/**
 * Solicitudes del médico en la web (8.3): lo que espera su respuesta primero, luego los cambios
 * que esperan al paciente y las próximas citas. La app del teléfono usa `solicitudes.tsx`.
 */
export default function SolicitudesWeb() {
  return (
    <RequiereSesion titulo="Solicitudes">
      {(token) => (
        <SoloMedicos titulo="Solicitudes">
          <PaginaSolicitudes token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

function PaginaSolicitudes({ token }: { token: string }) {
  const datos = useSolicitudes(token);
  const { citas, error, cargar, pendientes, enEspera, proximas } = datos;
  const estrecho = useWindowDimensions().width < 760;
  // La hora de referencia para «ya empezó» se fija al abrir la página.
  const [ahora] = useState(() => Date.now());

  const seccion = (id: string, titulo: string, lista: CitaMedico[], nota?: string) => (
    <section className="mc-seccion" aria-labelledby={id}>
      <div className="sl-seccion-cabeza">
        <h2 id={id} className="mc-subtitulo">
          {titulo}
        </h2>
        {nota ? <span className="sl-seccion-nota">{nota}</span> : null}
      </div>
      <div className="mc-rejilla">
        {lista.map((c) => (
          <TarjetaSolicitud key={c.id} cita={c} token={token} datos={datos} estrecho={estrecho} ahora={ahora} />
        ))}
      </div>
    </section>
  );

  return (
    <PaginaWeb ancho={1080}>
      <style>{CSS_CITAS + CSS}</style>
      <header
        className="mc-cabeza"
        style={{ padding: estrecho ? '26px 20px 22px' : '36px 36px 30px', borderRadius: estrecho ? 24 : 32 }}>
        <div className="mc-cabeza-texto">
          <span className="mc-etiqueta">
            <Stethoscope size={14} color={colores.agua} strokeWidth={2.4} />
            Tu consulta
          </span>
          <h1 className="mc-titulo" style={{ fontSize: estrecho ? 34 : 46 }}>
            Solicitudes
          </h1>
          {citas ? (
            <p className="sl-resumen">
              {pendientes.length === 0
                ? 'Estás al día: no hay solicitudes por responder.'
                : pendientes.length === 1
                  ? 'Tienes 1 solicitud por responder.'
                  : `Tienes ${pendientes.length} solicitudes por responder.`}
            </p>
          ) : null}
        </div>
        <div className="mc-cabeza-lado">
          {citas ? (
            <div className="mc-cifras">
              <Cifra icono={Hourglass} valor={pendientes.length} texto="Por responder" resaltar={pendientes.length > 0} />
              <Cifra icono={Repeat2} valor={enEspera.length} texto="Esperando al paciente" />
              <Cifra icono={CalendarClock} valor={proximas.length} texto="Próximas" />
            </div>
          ) : null}
          <BotonTarjeta texto="Ver agenda" icono={CalendarRange} claro onPress={() => router.push('/agenda')} />
        </div>
      </header>

      {error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tus citas"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : citas === null ? (
        <Cargando />
      ) : (
        <>
          {pendientes.length > 0 ? (
            seccion('sl-pendientes', 'Por responder', pendientes, 'Si no respondes a tiempo, la solicitud vence sola.')
          ) : (
            <section className="mc-seccion" aria-labelledby="sl-pendientes">
              <h2 id="sl-pendientes" className="mc-subtitulo">
                Por responder
              </h2>
              <div className="sl-al-dia">
                <span className="sl-al-dia-icono">
                  <Inbox size={22} color={colores.tinta} strokeWidth={2} />
                </span>
                <span>
                  <b>No hay solicitudes pendientes.</b>
                  <br />
                  Cuando un paciente pida una hora flexible, aparecerá aquí.
                </span>
              </div>
            </section>
          )}
          {enEspera.length > 0 ? seccion('sl-espera', 'Esperando al paciente', enEspera) : null}
          {proximas.length > 0 ? seccion('sl-proximas', 'Próximas citas', proximas) : null}
        </>
      )}
    </PaginaWeb>
  );
}

function TarjetaSolicitud({
  cita: c,
  token,
  datos,
  estrecho,
  ahora,
}: {
  cita: CitaMedico;
  token: string;
  datos: Datos;
  estrecho: boolean;
  ahora: number;
}) {
  const { accion } = datos;
  const [panel, setPanel] = useState<Panel>(null);
  const [motivo, setMotivo] = useState('');
  const { puedeProponer, puedeCancelar, pideResultado } = permisosCita(c, ahora);
  // Escribir al paciente solo cuando la conversación existe (cita confirmada o con cambio propuesto).
  const puedeEscribir = c.estado === 'confirmada' || c.estado === 'cambio_propuesto';

  const abrir = (p: Panel) => {
    accion.limpiarError();
    setMotivo('');
    setPanel(p);
  };
  const enviar = (nombre: string, cuerpo: unknown = {}) =>
    void accion.ejecutar(c.id, nombre, cuerpo).then((ok) => ok && setPanel(null));
  const ocupado = (nombre: string) => accion.cargando(c.id, nombre);

  return (
    <article
      className={c.estado === 'pendiente' ? 'mc-tarjeta sl-urgente' : 'mc-tarjeta'}
      aria-label={`Cita del ${formatoFechaHora(c.inicio)} con ${c.pacienteNombre}`}>
      <div className="mc-tarjeta-cuerpo" style={estrecho ? { gap: 12 } : undefined}>
        <FichaFecha iso={c.inicio} estado={c.estado} compacta={estrecho} />
        <div className="mc-info">
          <div className="mc-info-arriba">
            <span className="mc-cuando">{cuandoAmigable(c.inicio)}</span>
            <InsigniaEstado estado={c.estado} />
          </div>
          <div className="mc-medico">
            <span className="sl-avatar" style={{ background: lavadoDe(c.pacienteId ?? c.id) }} aria-hidden>
              {iniciales(c.pacienteNombre)}
            </span>
            <span>
              {c.pacienteNombre}
              {c.parentesco ? <span className="sl-parentesco"> · {c.parentesco}</span> : null}
            </span>
          </div>
          <div className="mc-lugar">
            <MapPin size={16} color={colores.tenue} strokeWidth={2} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <b>{c.consultorioNombre}</b>
              {c.tipo === 'flexible' ? ' · hora flexible' : ''}
            </span>
          </div>
        </div>
      </div>

      {c.motivoConsulta ? (
        <p className="sl-motivo">
          <span>Motivo de consulta</span>
          {c.motivoConsulta}
        </p>
      ) : null}

      {c.estado === 'pendiente' && c.venceEn ? (
        <p className="mc-nota mc-nota-ambar">
          <Hourglass size={15} color="#7A4F00" strokeWidth={2.2} />
          {conPunto(`Responde antes del ${formatoFechaHora(c.venceEn)}`)}
        </p>
      ) : null}

      {c.estado === 'cambio_propuesto' && c.inicioPropuesto ? (
        <div className="mc-cambio">
          <span className="mc-cambio-titulo">Propusiste otra hora</span>
          <div className="mc-cambio-horas">
            <span className="mc-hora-vieja">{formatoFechaHora(c.inicio)}</span>
            <ArrowRight size={18} color="#5B3FC4" strokeWidth={2.4} />
            <span className="mc-hora-nueva">{formatoFechaHora(c.inicioPropuesto)}</span>
          </div>
          {c.consultorioPropuesto && c.consultorioPropuesto !== c.consultorioNombre ? (
            <span className="mc-cambio-texto">En otro consultorio: {c.consultorioPropuesto}</span>
          ) : null}
          {c.motivoPropuesta ? <q className="mc-cita-textual">{c.motivoPropuesta}</q> : null}
          {c.propuestaVenceEn ? (
            <span className="mc-plazo">
              <Clock size={14} color="#7A4F00" strokeWidth={2.3} />
              {conPunto(`El paciente tiene hasta el ${formatoFechaHora(c.propuestaVenceEn)} para responder`)}
            </span>
          ) : null}
        </div>
      ) : null}

      {panel === 'declinar' || panel === 'cancelar' ? (
        <div className="mc-confirmar">
          <label className="sl-campo">
            <span>{panel === 'declinar' ? 'Motivo (opcional, lo verá el paciente)' : 'Motivo de la cancelación (lo verá el paciente)'}</span>
            <textarea
              rows={2}
              value={motivo}
              maxLength={300}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder={panel === 'declinar' ? 'Por ejemplo: ese día no atiendo por la tarde' : 'Por ejemplo: tengo una emergencia'}
            />
          </label>
          {panel === 'cancelar' ? <span className="mc-pista">La hora quedará libre y el paciente recibirá un aviso con el motivo.</span> : null}
          <div className="mc-acciones">
            <button
              type="button"
              className="mc-boton-peligro mc-lleno"
              disabled={(panel === 'cancelar' && motivo.trim().length < 3) || ocupado(panel === 'declinar' ? 'declinar' : 'cancelar-medico')}
              onClick={() =>
                panel === 'declinar'
                  ? enviar('declinar', motivo.trim() ? { motivo: motivo.trim() } : {})
                  : enviar('cancelar-medico', { motivo: motivo.trim() })
              }>
              {ocupado(panel === 'declinar' ? 'declinar' : 'cancelar-medico')
                ? 'Enviando…'
                : panel === 'declinar'
                  ? 'Declinar solicitud'
                  : 'Cancelar cita'}
            </button>
            <button type="button" className="mc-boton-suave" onClick={() => setPanel(null)}>
              Volver
            </button>
          </div>
        </div>
      ) : panel === 'proponer' ? (
        <ProponerHora
          token={token}
          cita={c}
          motivo={motivo}
          onMotivo={setMotivo}
          enviando={ocupado('proponer')}
          onEnviar={(hora) =>
            enviar('proponer', {
              medicoConsultorioId: hora.medicoConsultorioId,
              inicio: hora.inicio,
              ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
            })
          }
          onCerrar={() => setPanel(null)}
        />
      ) : c.estado === 'pendiente' ? (
        <div className="sl-acciones">
          <div className="mc-acciones">
            <BotonTarjeta
              texto={ocupado('aceptar') ? 'Aceptando…' : 'Aceptar solicitud'}
              icono={CalendarCheck}
              lleno
              onPress={() => !ocupado('aceptar') && enviar('aceptar')}
            />
          </div>
          <div className="mc-acciones">
            <button type="button" className="mc-boton-suave mc-lleno" onClick={() => abrir('proponer')}>
              <Repeat2 size={16} color={colores.tinta} strokeWidth={2.2} />
              Proponer otra hora
            </button>
            <button type="button" className="mc-boton-suave mc-cancelar mc-lleno" onClick={() => abrir('declinar')}>
              <X size={16} color={colores.error} strokeWidth={2.4} />
              Declinar
            </button>
          </div>
        </div>
      ) : pideResultado ? (
        <div className="sl-acciones">
          <span className="sl-pregunta">¿Cómo fue la consulta?</span>
          <div className="mc-acciones">
            <BotonTarjeta texto="Atendida" icono={UserCheck} lleno onPress={() => !ocupado('resultado') && enviar('resultado', { resultado: 'atendida' })} />
            <button
              type="button"
              className="mc-boton-suave mc-lleno"
              disabled={ocupado('resultado')}
              onClick={() => enviar('resultado', { resultado: 'no_asistio' })}>
              <UserX size={16} color={colores.tinta} strokeWidth={2.2} />
              No asistió
            </button>
          </div>
        </div>
      ) : (
        <div className="sl-acciones mc-pie">
          {puedeEscribir ? (
            <div className="mc-acciones">
              <BotonTarjeta
                texto="Escribir al paciente"
                icono={MessageSquare}
                lleno
                onPress={() => router.push({ pathname: '/avisos', params: { con: c.pacienteId } })}
              />
            </div>
          ) : null}
          {puedeProponer || puedeCancelar ? (
            <div className="mc-acciones">
              {puedeProponer ? (
                <button type="button" className="mc-boton-suave mc-lleno" onClick={() => abrir('proponer')}>
                  <Repeat2 size={16} color={colores.tinta} strokeWidth={2.2} />
                  Proponer otra hora
                </button>
              ) : null}
              {puedeCancelar ? (
                <button type="button" className="mc-boton-suave mc-cancelar mc-lleno" onClick={() => abrir('cancelar')}>
                  Cancelar cita
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {accion.error?.citaId === c.id ? (
        <span className="mc-error" role="alert">
          {accion.error.mensaje}
        </span>
      ) : null}
    </article>
  );
}

/** Elegir una hora libre propia (de cualquiera de sus consultorios) para proponerla. */
function ProponerHora({
  token,
  cita,
  motivo,
  onMotivo,
  enviando,
  onEnviar,
  onCerrar,
}: {
  token: string;
  cita: CitaMedico;
  motivo: string;
  onMotivo: (m: string) => void;
  enviando: boolean;
  onEnviar: (hora: HoraLibre) => void;
  onCerrar: () => void;
}) {
  const { horas, error, dias, variosConsultorios } = useHorasLibres(token);
  const [dia, setDia] = useState<string | null>(null);
  const [elegida, setElegida] = useState<HoraLibre | null>(null);
  const diaActivo = dia ?? dias[0]?.[0] ?? null;
  const delDia = dias.find(([k]) => k === diaActivo)?.[1] ?? [];

  return (
    <div className="mc-confirmar sl-proponer">
      <strong className="sl-proponer-titulo">Elige la nueva hora</strong>
      {error ? (
        <span className="mc-error">{error}</span>
      ) : horas === null ? (
        <Cargando />
      ) : horas.length === 0 ? (
        <span className="mc-pista">No tienes horas libres en los próximos 14 días.</span>
      ) : (
        <>
          <div className="sl-dias" role="group" aria-label="Día">
            {dias.map(([k, lista]) => (
              <button
                key={k}
                type="button"
                className="sl-chip sl-dia"
                aria-pressed={k === diaActivo}
                aria-label={`${formatoDiaSemana(lista[0].inicio)} ${formatoDiaMes(lista[0].inicio)}, ${lista.length} horas libres`}
                onClick={() => {
                  setDia(k);
                  setElegida(null);
                }}>
                <span>{formatoDiaSemana(lista[0].inicio).replace('.', '')}</span>
                <b>{formatoDiaMes(lista[0].inicio)}</b>
              </button>
            ))}
          </div>
          <div className="sl-horas" role="group" aria-label="Hora">
            {delDia.map((h) => {
              const activo = elegida?.inicio === h.inicio && elegida.medicoConsultorioId === h.medicoConsultorioId;
              return (
                <button
                  key={`${h.medicoConsultorioId}-${h.inicio}`}
                  type="button"
                  className="sl-chip sl-hora"
                  aria-pressed={activo}
                  onClick={() => setElegida(h)}>
                  <b>{formatoHora(h.inicio)}</b>
                  {variosConsultorios ? <span>{h.consultorioNombre}</span> : null}
                </button>
              );
            })}
          </div>
        </>
      )}
      <label className="sl-campo">
        <span>Motivo del cambio (opcional, lo verá el paciente)</span>
        <textarea
          rows={2}
          value={motivo}
          maxLength={300}
          onChange={(e) => onMotivo(e.target.value)}
          placeholder="Por ejemplo: tengo una cirugía a esa hora"
        />
      </label>
      {elegida ? (
        <span className="mc-pista">
          {cita.pacienteNombre} tendrá hasta 12 horas para aceptar el {formatoFechaHora(elegida.inicio)}
          {variosConsultorios ? ` en ${elegida.consultorioNombre}` : ''}.
        </span>
      ) : null}
      <div className="mc-acciones">
        <button
          type="button"
          className="mc-boton-oscuro mc-lleno"
          disabled={!elegida || enviando}
          onClick={() => elegida && onEnviar(elegida)}>
          {enviando ? 'Enviando…' : 'Enviar propuesta'}
        </button>
        <button type="button" className="mc-boton-suave" onClick={onCerrar}>
          Volver
        </button>
      </div>
    </div>
  );
}

const CSS = `
.sl-resumen { margin: 0; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.sobreTintaSuave}; }
.sl-seccion-cabeza { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 6px 14px; }
.sl-seccion-nota { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.sl-urgente { border-color: #F2CF96; box-shadow: 0 18px 40px -30px rgba(122, 79, 0, 0.45); }
.sl-avatar {
  width: 32px; height: 32px; flex-shrink: 0; border-radius: 11px; display: inline-grid; place-items: center;
  font-family: ${fuentes.negrita}; font-size: 12px; color: ${colores.tinta}; box-shadow: 0 0 0 2px #fff;
}
.sl-parentesco { font-family: ${fuentes.media}; color: ${colores.tenue}; }
.sl-motivo {
  margin: 0; display: flex; flex-direction: column; gap: 2px; padding: 10px 14px; border-radius: 16px;
  background: ${colores.superficie2}; font-family: ${fuentes.media}; font-size: 14px; color: ${colores.tinta};
}
.sl-motivo span { font-family: ${fuentes.semi}; font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; color: ${colores.tenue}; }
.sl-acciones { display: flex; flex-direction: column; gap: 10px; }
.sl-pregunta { font-family: ${fuentes.semi}; font-size: 14px; color: ${colores.tinta2}; }
.sl-al-dia {
  display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 22px;
  background: ${colores.superficie}; border: 1px dashed ${colores.linea};
  font-family: ${fuentes.media}; font-size: 14px; line-height: 1.5; color: ${colores.tenue};
}
.sl-al-dia b { font-family: ${fuentes.semi}; font-weight: normal; color: ${colores.tinta}; }
.sl-al-dia-icono { width: 44px; height: 44px; flex-shrink: 0; border-radius: 15px; display: grid; place-items: center; background: linear-gradient(145deg, #FFFFFF, #8EC5FF); box-shadow: 0 10px 20px -12px #8EC5FF; }

.sl-campo { display: flex; flex-direction: column; gap: 6px; font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta2}; }
.sl-campo textarea {
  resize: vertical; min-height: 52px; padding: 10px 14px; border-radius: 16px; border: 1px solid ${colores.linea}; background: ${colores.superficie};
  font-family: ${fuentes.media}; font-size: 15px; color: ${colores.tinta}; outline: none;
}
.sl-campo textarea:focus { border-color: ${colores.aguaBorde}; box-shadow: 0 0 0 3px ${colores.aguaSuave}; }
.sl-proponer-titulo { font-family: ${fuentes.semi}; font-weight: normal; font-size: 16px; color: ${colores.tinta}; }
.sl-dias { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; scrollbar-width: thin; scrollbar-color: ${colores.linea} transparent; }
.sl-horas { display: flex; flex-wrap: wrap; gap: 8px; }
.sl-chip {
  display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-height: 46px; padding: 6px 12px;
  border-radius: 14px; border: 1px solid ${colores.linea}; background: ${colores.superficie}; cursor: pointer; color: ${colores.tinta};
  font-family: ${fuentes.media}; font-size: 12px; transition: background-color 160ms ease, border-color 160ms ease;
}
.sl-chip b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 15px; }
.sl-chip span { color: ${colores.tenue}; text-transform: capitalize; }
.sl-dia { min-width: 62px; flex-shrink: 0; }
.sl-hora { min-width: 88px; }
.sl-chip:hover { border-color: ${colores.aguaBorde}; }
.sl-chip[aria-pressed="true"] { background: ${colores.tinta}; border-color: ${colores.tinta}; color: ${colores.sobreTinta}; }
.sl-chip[aria-pressed="true"] span { color: ${colores.sobreTintaSuave}; }
.sl-chip:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
.mc-boton-oscuro {
  display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 18px; border-radius: 999px; cursor: pointer;
  background: linear-gradient(145deg, ${colores.tintaHover}, ${colores.tinta}); color: ${colores.sobreTinta}; border: 0;
  font-family: ${fuentes.semi}; font-size: 15px;
}
.mc-boton-oscuro:disabled { opacity: 0.5; cursor: default; }
.mc-boton-oscuro:focus-visible { outline: 3px solid ${colores.agua}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .sl-chip { transition: none; } }
`;
