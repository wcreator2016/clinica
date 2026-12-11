import { CalendarPlus, MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Aviso, Boton, Cargando, InsigniaEstado, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { SoloPacientes } from '@/componentes/solo-pacientes';
import { conPunto, useMisCitas } from '@/datos/mis-citas';
import { colores, espacios } from '@/tema/tokens';
import { formatoFechaHora } from '@/util/fechas';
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
          texto="Busca un médico en Inicio y elige una hora."
        />
      ) : (
        <>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {proximas.length} {proximas.length === 1 ? 'cita activa' : 'citas activas'} de un máximo de 3.
          </Texto>
          {proximas.map((c) => {
            const cancelable = puedeCancelar(c);
            return (
              <Tarjeta key={c.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                  <Texto variante="subtitulo" style={{ flex: 1 }}>
                    {formatoFechaHora(c.inicio)}
                  </Texto>
                  <InsigniaEstado estado={c.estado} />
                </View>
                <Texto variante="cuerpoSm" color={colores.tenue}>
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
                  <Texto variante="cuerpoSm" color="#7A4F00">
                    {conPunto(`El médico confirmará antes del ${formatoFechaHora(c.venceEn)}`)}
                  </Texto>
                ) : null}
                {c.estado === 'cambio_propuesto' && c.inicioPropuesto ? (
                  <View style={{ backgroundColor: '#D7E4F8', borderRadius: 14, padding: 12, gap: 6 }}>
                    <Texto variante="etiqueta" color="#1F4F99">
                      El médico propone otra hora
                    </Texto>
                    <Texto variante="encabezado">{formatoFechaHora(c.inicioPropuesto)}</Texto>
                    {c.consultorioPropuesto && c.consultorioPropuesto !== c.consultorioNombre ? (
                      <Texto variante="cuerpoSm" color="#1F4F99">
                        En otro consultorio: {c.consultorioPropuesto}
                        {c.direccionPropuesta ? ` · ${c.direccionPropuesta}` : ''}
                      </Texto>
                    ) : null}
                    {c.motivoPropuesta ? (
                      <Texto variante="cuerpoSm" color="#1F4F99">
                        «{c.motivoPropuesta}»
                      </Texto>
                    ) : null}
                    {c.propuestaVenceEn ? (
                      <Texto variante="cuerpoSm" color="#1F4F99">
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
                          <Boton titulo="No" variante="secundario" compacto style={{ flex: 1 }} onPress={() => setRechazando(null)} />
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
                          style={{ flex: 1 }}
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
                        variante="acento"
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
              {anteriores.map((c) => (
                <Tarjeta key={c.id} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                    <Texto variante="encabezado" style={{ flex: 1 }}>
                      {formatoFechaHora(c.inicio)}
                    </Texto>
                    <InsigniaEstado estado={c.estado} />
                  </View>
                  <Texto variante="cuerpoSm" color={colores.tenue}>
                    {c.medicoNombre} · {c.consultorioNombre}
                  </Texto>
                  {c.motivoFinal ? (
                    <Texto variante="cuerpoSm" color={colores.tenue}>
                      {c.motivoFinal}
                    </Texto>
                  ) : null}
                </Tarjeta>
              ))}
            </>
          ) : null}
        </>
      )}
    </Pantalla>
  );
}
