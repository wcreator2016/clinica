import { router } from 'expo-router';
import {
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  Check,
  Clock,
  History,
  Hourglass,
  MapPin,
  Navigation,
  Stethoscope,
  WifiOff,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import type { MiCita } from '@/api/cliente';
import { Aviso, Boton, Cargando, InsigniaEstado } from '@/componentes/base';
import { BotonTarjeta } from '@/componentes/boton-tarjeta';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { SoloPacientes } from '@/componentes/solo-pacientes';
import { Cifra, CSS_CITAS, FichaFecha } from '@/componentes/web/citas-web';
import { PaginaWeb } from '@/componentes/web/marco';
import { conPunto, MAXIMO_ACTIVAS, useMisCitas } from '@/datos/mis-citas';
import { colores } from '@/tema/tokens';
import { cuandoAmigable, formatoFechaHora, formatoHora } from '@/util/fechas';
import { abrirRuta } from '@/util/ruta';

export default function MisCitasWeb() {
  return (
    <RequiereSesion titulo="Mis citas">
      {(token) => (
        <SoloPacientes titulo="Mis citas">
          <PaginaCitas token={token} />
        </SoloPacientes>
      )}
    </RequiereSesion>
  );
}

function PaginaCitas({ token }: { token: string }) {
  const datos = useMisCitas(token);
  const { citas, error, cargar, proximas, anteriores } = datos;
  const estrecho = useWindowDimensions().width < 760;
  const porResponder = proximas.filter((c) => c.estado === 'cambio_propuesto').length;

  return (
    <PaginaWeb ancho={1080}>
      <style>{CSS_CITAS}</style>
      <header className="mc-cabeza" style={{ padding: estrecho ? '26px 20px 22px' : '36px 36px 30px', borderRadius: estrecho ? 24 : 32 }}>
        <div className="mc-cabeza-texto">
          <span className="mc-etiqueta">
            <CalendarCheck2 size={14} color={colores.agua} strokeWidth={2.4} />
            Tu agenda
          </span>
          <h1 className="mc-titulo" style={{ fontSize: estrecho ? 34 : 46 }}>
            Mis citas
          </h1>
          {citas ? (
            <div className="mc-cupo" aria-label={`${proximas.length} de ${MAXIMO_ACTIVAS} citas activas`}>
              <span className="mc-cupo-puntos" aria-hidden>
                {Array.from({ length: MAXIMO_ACTIVAS }, (_, i) => (
                  <i key={i} className={i < proximas.length ? 'mc-lleno' : ''} />
                ))}
              </span>
              {proximas.length} de {MAXIMO_ACTIVAS} citas activas
              {proximas.length >= MAXIMO_ACTIVAS ? ' · cupo lleno' : ''}
            </div>
          ) : null}
        </div>
        <div className="mc-cabeza-lado">
          {citas ? (
            <div className="mc-cifras">
              <Cifra icono={CalendarClock} valor={proximas.length} texto="Próximas" />
              <Cifra icono={Hourglass} valor={porResponder} texto="Por responder" resaltar={porResponder > 0} />
              <Cifra icono={History} valor={anteriores.length} texto="Anteriores" />
            </div>
          ) : null}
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
      ) : citas.length === 0 ? (
        <Aviso
          icono={CalendarPlus}
          titulo="Aún no tienes citas"
          texto="Busca un médico en el directorio y elige una hora."
          accion={<BotonTarjeta texto="Buscar un médico" icono={Stethoscope} onPress={() => router.push('/buscar')} />}
        />
      ) : (
        <>
          {proximas.length > 0 ? (
            <section className="mc-seccion" aria-labelledby="mc-proximas">
              <h2 id="mc-proximas" className="mc-subtitulo">
                Próximas
              </h2>
              <div className="mc-rejilla">
                {/* Primero lo que espera respuesta del paciente. */}
                {[...proximas]
                  .sort((a, b) => Number(b.estado === 'cambio_propuesto') - Number(a.estado === 'cambio_propuesto'))
                  .map((c) => (
                    <TarjetaProxima key={c.id} cita={c} datos={datos} estrecho={estrecho} />
                  ))}
              </div>
            </section>
          ) : null}

          {anteriores.length > 0 ? (
            <section className="mc-seccion" aria-labelledby="mc-anteriores">
              <h2 id="mc-anteriores" className="mc-subtitulo">
                Anteriores
              </h2>
              <div className="mc-lista">
                {anteriores.map((c) => (
                  <FilaAnterior key={c.id} cita={c} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </PaginaWeb>
  );
}

function TarjetaProxima({ cita: c, datos, estrecho }: { cita: MiCita; datos: ReturnType<typeof useMisCitas>; estrecho: boolean }) {
  const [confirmando, setConfirmando] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const { cambio, cancelar, cancelando, errorCancelar } = datos;
  const cancelable = datos.puedeCancelar(c);

  return (
    <article className="mc-tarjeta" aria-label={`Cita del ${formatoFechaHora(c.inicio)} con ${c.medicoNombre}`}>
      <div className="mc-tarjeta-cuerpo" style={estrecho ? { gap: 12 } : undefined}>
        <FichaFecha iso={c.inicio} estado={c.estado} compacta={estrecho} />
        <div className="mc-info">
          <div className="mc-info-arriba">
            <span className="mc-cuando">{cuandoAmigable(c.inicio)}</span>
            <InsigniaEstado estado={c.estado} />
          </div>
          <div className="mc-medico">
            <span className="mc-medico-icono">
              <Stethoscope size={16} color={colores.tinta} strokeWidth={2.2} />
            </span>
            {c.medicoNombre}
          </div>
          <div className="mc-lugar">
            <MapPin size={16} color={colores.tenue} strokeWidth={2} style={{ flexShrink: 0, marginTop: 2 }} />
            {c.modalidad === 'domicilio' ? (
              <span>
                <b>A domicilio</b>
                <br />
                {c.domicilioDireccion ?? 'En tu casa'}
                {c.domicilioReferencia ? ` · ${c.domicilioReferencia}` : ''}
              </span>
            ) : (
              <span>
                <b>{c.consultorioNombre}</b>
                <br />
                {c.consultorioDireccion}
              </span>
            )}
          </div>
        </div>
      </div>

      {c.estado === 'pendiente' && c.venceEn ? (
        <p className="mc-nota mc-nota-ambar">
          <Hourglass size={15} color="#7A4F00" strokeWidth={2.2} />
          {conPunto(`El médico confirmará antes del ${formatoFechaHora(c.venceEn)}`)}
        </p>
      ) : null}

      {c.estado === 'cambio_propuesto' && c.inicioPropuesto ? (
        <div className="mc-cambio">
          <span className="mc-cambio-titulo">El médico propone otra hora</span>
          <div className="mc-cambio-horas">
            <span className={c.conservaHora ? 'mc-hora-actual' : 'mc-hora-vieja'}>{formatoFechaHora(c.inicio)}</span>
            <ArrowRight size={18} color="#5B3FC4" strokeWidth={2.4} />
            <span className="mc-hora-nueva">{formatoFechaHora(c.inicioPropuesto)}</span>
          </div>
          {c.consultorioPropuesto && c.consultorioPropuesto !== c.consultorioNombre ? (
            <span className="mc-cambio-texto">
              En otro consultorio: {c.consultorioPropuesto}
              {c.direccionPropuesta ? ` · ${c.direccionPropuesta}` : ''}
            </span>
          ) : null}
          {c.motivoPropuesta ? <q className="mc-cita-textual">{c.motivoPropuesta}</q> : null}
          {c.propuestaVenceEn ? (
            <span className="mc-plazo">
              <Clock size={14} color="#7A4F00" strokeWidth={2.3} />
              {conPunto(`Responde antes del ${formatoFechaHora(c.propuestaVenceEn)}`)}{' '}
              {c.conservaHora ? 'Si no respondes, conservas tu hora.' : 'Si no respondes, la cita vence.'}
            </span>
          ) : null}
          {rechazando ? (
            <div className="mc-confirmar">
              <span>
                {c.conservaHora
                  ? `¿Mantener tu hora? Seguirás con tu cita del ${formatoFechaHora(c.inicio)}.`
                  : '¿Rechazar la nueva hora? La cita se cancelará y podrás pedir otra con este médico.'}
              </span>
              <div className="mc-acciones">
                <button
                  type="button"
                  className={c.conservaHora ? 'mc-boton-oscuro mc-lleno' : 'mc-boton-peligro mc-lleno'}
                  disabled={cambio.cargando(c.id, 'rechazar-cambio')}
                  onClick={() => void cambio.ejecutar(c.id, 'rechazar-cambio').then((ok) => ok && setRechazando(false))}
                >
                  {cambio.cargando(c.id, 'rechazar-cambio') ? 'Guardando…' : c.conservaHora ? 'Sí, mantenerla' : 'Sí, rechazar'}
                </button>
                <button type="button" className="mc-boton-suave" onClick={() => setRechazando(false)}>
                  No
                </button>
              </div>
            </div>
          ) : (
            <div className="mc-acciones">
              <BotonTarjeta texto="Aceptar nueva hora" icono={Check} lleno onPress={() => void cambio.ejecutar(c.id, 'aceptar-cambio')} />
              <button type="button" className="mc-boton-suave" onClick={() => setRechazando(true)}>
                <X size={16} color={colores.error} strokeWidth={2.4} />
                {c.conservaHora ? 'Mantener mi hora' : 'Rechazar'}
              </button>
            </div>
          )}
          {cambio.error?.citaId === c.id ? (
            <span className="mc-error" role="alert">
              {cambio.error.mensaje}
            </span>
          ) : null}
        </div>
      ) : null}

      {confirmando ? (
        <div className="mc-confirmar">
          <span>¿Cancelar esta cita? La hora quedará libre para otros pacientes.</span>
          <div className="mc-acciones">
            <button
              type="button"
              className="mc-boton-peligro mc-lleno"
              disabled={cancelando === c.id}
              onClick={() => void cancelar(c.id).then((ok) => ok && setConfirmando(false))}
            >
              {cancelando === c.id ? 'Cancelando…' : 'Sí, cancelar'}
            </button>
            <button type="button" className="mc-boton-suave" onClick={() => setConfirmando(false)}>
              No
            </button>
          </div>
        </div>
      ) : (
        <div className="mc-acciones mc-pie">
          {/* A domicilio, el que va es el profesional. */}
          {c.modalidad === 'domicilio' ? null : (
            <BotonTarjeta texto="Cómo llegar" icono={Navigation} lleno onPress={() => abrirRuta(c.lat, c.lng)} />
          )}
          {cancelable ? (
            <button type="button" className="mc-boton-suave mc-cancelar" onClick={() => setConfirmando(true)}>
              Cancelar cita
            </button>
          ) : null}
        </div>
      )}
      {errorCancelar?.id === c.id ? (
        <span className="mc-error" role="alert">
          {errorCancelar.mensaje}
        </span>
      ) : null}
      {!cancelable ? <span className="mc-pista">Faltan menos de 2 horas: ya no se puede cancelar desde la web.</span> : null}
    </article>
  );
}

function FilaAnterior({ cita: c }: { cita: MiCita }) {
  return (
    <article className="mc-fila">
      <FichaFecha iso={c.inicio} estado={c.estado} apagada />
      <div className="mc-fila-info">
        <div className="mc-info-arriba">
          <span className="mc-fila-medico">{c.medicoNombre}</span>
          <InsigniaEstado estado={c.estado} />
        </div>
        <span className="mc-fila-texto">
          {formatoHora(c.inicio)} · {c.consultorioNombre}
        </span>
        {c.motivoFinal ? <span className="mc-fila-motivo">«{c.motivoFinal}»</span> : null}
      </div>
    </article>
  );
}
