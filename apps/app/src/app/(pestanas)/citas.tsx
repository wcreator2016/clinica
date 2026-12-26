import { CalendarPlus, MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Aviso, Boton, Cargando, InsigniaEstado, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { SoloPacientes } from '@/componentes/solo-pacientes';
import { ESTADOS_ACTIVOS } from '@/datos/citas-logica';
import { conPunto, MAXIMO_ACTIVAS, useMisCitas } from '@/datos/mis-citas';
import { colorAviso, colores, espacios } from '@/tema/tokens';
import { cuandoCorto, diaHablado, formatoFechaHora, horaHablada } from '@/util/fechas';
import { abrirRuta } from '@/util/ruta';

export default function MisCitas() {
  return (
    <RequiereSesion titulo="Mis citas">
      {(token) => (
        <SoloPacientes titulo="Mis citas">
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

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Mis citas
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
          texto="Busca un profesional y elige la hora que te conviene."
          accion={<Boton titulo="Pedir cita" icono={CalendarPlus} onPress={() => router.push('/pedir')} />}
        />
      ) : (
        <>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {proximas.length === 0
              ? 'No tienes citas próximas.'
              : proximas.length >= MAXIMO_ACTIVAS
                ? `Tienes ${proximas.length} citas próximas, el máximo. Para pedir otra, cancela una o espera a que pase.`
                : `${proximas.length} de ${MAXIMO_ACTIVAS} citas que puedes tener a la vez.`}
          </Texto>
          {proximas.length === 0 ? <Boton titulo="Pedir cita" icono={CalendarPlus} onPress={() => router.push('/pedir')} /> : null}
          {proximas.map((c) => {
            const cancelable = puedeCancelar(c);
            return (
              <Tarjeta key={c.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                  <Texto variante="subtitulo" style={{ flex: 1 }}>
                    {`${diaHablado(c.inicio)}, ${horaHablada(c.inicio).reloj} ${horaHablada(c.inicio).parte}`}
                  </Texto>
                  <InsigniaEstado estado={c.estado} />
                </View>
                <Texto variante="cuerpo">
                  {c.medicoNombre}
                </Texto>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <MapPin size={16} color={colores.tenue} strokeWidth={1.9} />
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
                    <Texto variante="encabezado">{formatoFechaHora(c.inicioPropuesto)}</Texto>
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
                            ? `¿Mantener tu hora? Seguirás con tu cita del ${formatoFechaHora(c.inicio)}.`
                            : '¿Rechazar la nueva hora? La cita se cancelará y podrás pedir otra con este médico.'}
                        </Texto>
                        <View style={{ flexDirection: 'row', gap: espacios.sm }}>
                          <Boton
                            titulo={c.conservaHora ? 'Sí, mantenerla' : 'Sí, rechazar'}
                            variante={c.conservaHora ? 'primario' : 'peligro'}
                            compacto
                            style={{ flex: 1 }}
                            cargando={cambio.cargando(c.id, 'rechazar-cambio')}
                            onPress={() =>
                              void cambio.ejecutar(c.id, 'rechazar-cambio').then((ok) => ok && setRechazando(null))
                            }
                          />
                          <Boton titulo="No" variante="secundario" compacto style={{ flex: 1, backgroundColor: colores.superficie }} onPress={() => setRechazando(null)} />
                        </View>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: espacios.sm, marginTop: 4 }}>
                        <Boton
                          titulo="Aceptar nueva hora"
                          compacto
                          style={{ flex: 1 }}
                          cargando={cambio.cargando(c.id, 'aceptar-cambio')}
                          onPress={() => void cambio.ejecutar(c.id, 'aceptar-cambio')}
                        />
                        <Boton
                          titulo={c.conservaHora ? 'Mantener mi hora' : 'Rechazar'}
                          variante={c.conservaHora ? 'secundario' : 'peligro'}
                          compacto
                          style={{ flex: 1, backgroundColor: colores.superficie }}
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
                    <View style={{ flexDirection: 'row', gap: espacios.sm }}>
                      <Boton
                        titulo="Sí, cancelar"
                        variante="peligro"
                        compacto
                        style={{ flex: 1 }}
                        cargando={cancelando === c.id}
                        onPress={() => void cancelar(c.id).then((ok) => ok && setConfirmando(null))}
                      />
                      <Boton titulo="No" variante="secundario" compacto style={{ flex: 1 }} onPress={() => setConfirmando(null)} />
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: espacios.sm, marginTop: 6 }}>
                    {c.modalidad === 'domicilio' ? null : (
                      <Boton
                        titulo="Cómo llegar"
                        icono={Navigation}
                        variante="secundario"
                        compacto
                        style={{ flex: 1 }}
                        onPress={() => abrirRuta(c.lat, c.lng)}
                      />
                    )}
                    {cancelable ? (
                      <Boton
                        titulo="Cancelar"
                        variante="peligro"
                        compacto
                        style={{ flex: 1 }}
                        onPress={() => setConfirmando(c.id)}
                      />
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
                    Faltan menos de 2 horas: ya no se puede cancelar desde la app.
                  </Texto>
                ) : null}
              </Tarjeta>
            );
          })}

          {anteriores.length > 0 ? (
            <>
              <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
                Anteriores
              </Texto>
              {[...anteriores]
                .sort((a, b) => b.inicio.localeCompare(a.inicio))
                .map((c) => (
                  <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Texto variante="encabezado">{c.medicoNombre}</Texto>
                      <Texto variante="cuerpoSm" color={colores.tenue}>
                        {cuandoCorto(c.inicio)}
                      </Texto>
                      {c.motivoFinal ? (
                        <Texto variante="cuerpoSm" color={colores.tenue}>
                          {c.motivoFinal}
                        </Texto>
                      ) : null}
                    </View>
                    {/* Ya pasó, pero el profesional aún no la cerró: su estado («Confirmada») confundiría. */}
                    {ESTADOS_ACTIVOS.includes(c.estado) ? null : <InsigniaEstado estado={c.estado} />}
                  </View>
                ))}
            </>
          ) : null}
        </>
      )}
    </Pantalla>
  );
}
