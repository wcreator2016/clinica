import { ArrowRight, CalendarClock, CalendarPlus, House, MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Pestanas } from '@/componentes/app';
import { Aviso, Boton, Cargando, InsigniaEstado, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { SoloPacientes } from '@/componentes/solo-pacientes';
import { VerMas } from '@/componentes/ver-mas';
import { ESTADOS_ACTIVOS } from '@/datos/citas-logica';
import { conPunto, MAXIMO_ACTIVAS, useMisCitas } from '@/datos/mis-citas';
import type { MiCita } from '@/api/cliente';
import { ambar, colorAviso, colores, espacios } from '@/tema/tokens';
import { codigoCita } from '@/util/codigo-cita';
import { cuandoBreve, cuandoCorto, diaHablado, formatoFechaHora, horaHablada } from '@/util/fechas';
import { abrirRuta } from '@/util/ruta';

export default function MisCitas() {
  return (
    <RequiereSesion titulo="Citas">
      {(token) => (
        <SoloPacientes titulo="Citas">
          <ListaCitas token={token} />
        </SoloPacientes>
      )}
    </RequiereSesion>
  );
}

function ListaCitas({ token }: { token: string }) {
  const { citas, error, cargar, proximas, anteriores, cancelar, cancelando, errorCancelar, puedeCancelar, cambio } =
    useMisCitas(token);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  // Respuesta a un cambio de hora propuesto por el médico.
  const [rechazando, setRechazando] = useState<string | null>(null);
  const [vista, setVista] = useState<'proximas' | 'pasadas'>('proximas');
  const llena = proximas.length >= MAXIMO_ACTIVAS;

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Citas
      </Texto>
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
          accion={<Boton titulo="Pedir primera cita" icono={ArrowRight} style={{ flexDirection: 'row-reverse' }} onPress={() => router.push('/pedir')} />}
        />
      ) : (
        <>
          <Pestanas
            opciones={[
              { id: 'proximas', texto: 'Próximas' },
              { id: 'pasadas', texto: 'Pasadas' },
            ]}
            activa={vista}
            onCambio={setVista}
          />
          {vista === 'pasadas' ? <Pasadas citas={anteriores} /> : null}
          {vista === 'proximas' && proximas.length === 0 ? (
            <Aviso icono={CalendarPlus} titulo="Sin citas próximas" accion={<Boton titulo="Pedir cita" icono={CalendarPlus} onPress={() => router.push('/pedir')} />} />
          ) : null}
          {(vista === 'proximas' ? proximas : []).map((c) => {
            const cancelable = puedeCancelar(c);
            return (
              <Tarjeta key={c.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                  <InsigniaEstado estado={c.estado} />
                  <Texto variante="cuerpoSm" color={colores.tenue}>
                    {codigoCita(c.id)}
                  </Texto>
                </View>
                <Texto variante="titulo" style={{ marginTop: 4 }}>
                  {diaHablado(c.inicio)}
                </Texto>
                <Texto variante="encabezado">{`${horaHablada(c.inicio).reloj} ${horaHablada(c.inicio).parte}`}</Texto>
                <Texto variante="cuerpo" style={{ marginTop: 6 }}>
                  {c.medicoNombre}
                </Texto>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  {c.modalidad === 'domicilio' ? <House size={22} color={ambar.punto} strokeWidth={2.1} /> : <MapPin size={22} color={colores.tenue} strokeWidth={2} />}
                  <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
                    {c.modalidad === 'domicilio'
                      ? `A domicilio · ${c.domicilioDireccion ?? 'en tu casa'}`
                      : `${c.consultorioNombre} · ${c.consultorioDireccion}`}
                  </Texto>
                </View>
                {c.estado === 'pendiente' && c.venceEn ? (
                  <Texto variante="cuerpoSm" color={colorAviso}>
                    {conPunto(`El médico confirmará antes del ${formatoFechaHora(c.venceEn)}`)}
                  </Texto>
                ) : null}
                {c.estado === 'cambio_propuesto' && c.inicioPropuesto ? (
                  <View style={{ backgroundColor: colores.aguaSuave, borderRadius: 16, padding: 14, gap: 6, marginTop: 4 }}>
                    <Texto variante="etiqueta" color={colores.tinta2}>
                      El médico propone otra hora
                    </Texto>
                    <Texto variante="encabezado">{cuandoBreve(c.inicioPropuesto)}</Texto>
                    {c.consultorioPropuesto && c.consultorioPropuesto !== c.consultorioNombre ? (
                      <Texto variante="cuerpoSm" color={colores.tinta2}>
                        En otro consultorio: {c.consultorioPropuesto}
                        {c.direccionPropuesta ? ` · ${c.direccionPropuesta}` : ''}
                      </Texto>
                    ) : null}
                    {c.motivoPropuesta ? (
                      <Texto variante="cuerpoSm" color={colores.tinta2}>
                        «{c.motivoPropuesta}»
                      </Texto>
                    ) : null}
                    {c.propuestaVenceEn ? (
                      <Texto variante="cuerpoSm" color={colores.tinta2}>
                        {conPunto(`Responde antes del ${formatoFechaHora(c.propuestaVenceEn)}`)}{' '}
                        {c.conservaHora ? 'Si no respondes, conservas tu hora.' : 'Si no respondes, la cita vence.'}
                      </Texto>
                    ) : null}
                    {rechazando === c.id ? (
                      <View style={{ gap: espacios.sm, marginTop: 4 }}>
                        <Texto variante="cuerpo">
                          {c.conservaHora
                            ? `¿Mantener tu cita del ${formatoFechaHora(c.inicio)}?`
                            : '¿Rechazar la nueva hora? La cita se cancelará.'}
                        </Texto>
                        <View style={{ gap: espacios.sm }}>
                          <Boton
                            titulo={c.conservaHora ? 'Sí, mantenerla' : 'Sí, rechazar'}
                            variante={c.conservaHora ? 'primario' : 'peligro'}
                            compacto
                            cargando={cambio.cargando(c.id, 'rechazar-cambio')}
                            onPress={() =>
                              void cambio.ejecutar(c.id, 'rechazar-cambio').then((ok) => ok && setRechazando(null))
                            }
                          />
                          <Boton titulo="No" variante="secundario" compacto style={{ backgroundColor: colores.superficie }} onPress={() => setRechazando(null)} />
                        </View>
                      </View>
                    ) : (
                      <View style={{ gap: espacios.sm, marginTop: 4 }}>
                        <Boton
                          titulo="Aceptar nueva hora"
                          compacto
                          cargando={cambio.cargando(c.id, 'aceptar-cambio')}
                          onPress={() => void cambio.ejecutar(c.id, 'aceptar-cambio')}
                        />
                        <Boton
                          titulo={c.conservaHora ? 'Mantener mi hora' : 'Rechazar'}
                          variante={c.conservaHora ? 'secundario' : 'peligro'}
                          compacto
                          style={{ backgroundColor: colores.superficie }}
                          onPress={() => setRechazando(c.id)}
                        />
                      </View>
                    )}
                    {cambio.error?.citaId === c.id ? (
                      <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
                        {cambio.error.mensaje}
                      </Texto>
                    ) : null}
                  </View>
                ) : null}

                {confirmando === c.id ? (
                  <View style={{ gap: espacios.sm, marginTop: 6 }}>
                    <Texto variante="cuerpo">¿Cancelar esta cita? La hora quedará libre para otros pacientes.</Texto>
                    <View style={{ gap: espacios.sm }}>
                      <Boton
                        titulo="Sí, cancelar"
                        variante="peligro"
                        compacto
                        cargando={cancelando === c.id}
                        onPress={() => void cancelar(c.id).then((ok) => ok && setConfirmando(null))}
                      />
                      <Boton titulo="No" variante="secundario" compacto onPress={() => setConfirmando(null)} />
                    </View>
                  </View>
                ) : (
                  <View style={{ gap: espacios.sm, marginTop: 6 }}>
                    {c.modalidad === 'domicilio' ? null : (
                      <Boton
                        titulo="Cómo llegar"
                        icono={Navigation}
                        variante="utilidad"
                        compacto
                        onPress={() => abrirRuta(c.lat, c.lng)}
                      />
                    )}
                    {cancelable ? (
                      <>
                        {/* Con un cambio propuesto por el médico, primero se responde a ese. */}
                        {c.estado === 'cambio_propuesto' ? null : (
                          <Boton
                            titulo="Reprogramar"
                            icono={CalendarClock}
                            variante="secundario"
                            compacto
                            onPress={() =>
                              router.push({
                                pathname: '/medico/[id]',
                                params: { id: c.medicoId, mc: c.medicoConsultorioId, cambia: c.id, antes: c.inicio },
                              })
                            }
                          />
                        )}
                        <Boton titulo="Cancelar la cita" variante="peligro" compacto onPress={() => setConfirmando(c.id)} />
                      </>
                    ) : null}
                  </View>
                )}
                {errorCancelar?.id === c.id ? (
                  <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
                    {errorCancelar.mensaje}
                  </Texto>
                ) : null}
                {!cancelable ? (
                  <Texto variante="cuerpoSm" color={colores.tenue}>
                    Faltan menos de 2 horas: ya no se puede cambiar.
                  </Texto>
                ) : null}
              </Tarjeta>
            );
          })}

          {vista === 'proximas' && proximas.length > 0 ? (
            llena ? (
              <Texto variante="cuerpoSm" color={colores.tenue} style={{ textAlign: 'center' }}>
                {`Ya tienes ${MAXIMO_ACTIVAS} citas, el máximo.`}
              </Texto>
            ) : (
              <Boton titulo="Pedir nueva cita" icono={CalendarPlus} onPress={() => router.push('/pedir')} />
            )
          ) : null}
        </>
      )}
    </Pantalla>
  );
}

function Pasadas({ citas }: { citas: MiCita[] }) {
  if (citas.length === 0) return <Aviso icono={CalendarClock} titulo="Sin citas pasadas" />;
  const orden = [...citas].sort((a, b) => b.inicio.localeCompare(a.inicio));
  return (
    <VerMas
      lista={orden}
      dibujar={(c) => (
        <Tarjeta key={c.id} style={{ gap: 4 }}>
          {/* Ya pasó, pero el profesional aún no la cerró: su estado («Confirmada») confundiría. */}
          {ESTADOS_ACTIVOS.includes(c.estado) ? null : <InsigniaEstado estado={c.estado} />}
          <Texto variante="encabezado">{cuandoCorto(c.inicio)}</Texto>
          <Texto variante="cuerpo">{c.medicoNombre}</Texto>
          {c.motivoFinal ? (
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {c.motivoFinal}
            </Texto>
          ) : null}
          <Boton
            titulo="Pedir otra vez"
            etiquetaAccesible={`Pedir otra vez con ${c.medicoNombre}`}
            variante="secundario"
            compacto
            style={{ marginTop: 8 }}
            onPress={() => router.push({ pathname: '/medico/[id]', params: { id: c.medicoId } })}
          />
        </Tarjeta>
      )}
    />
  );
}
