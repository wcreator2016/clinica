import { useFocusEffect } from 'expo-router';
import { CalendarPlus, MapPin, Navigation, WifiOff } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { useAccionCita } from '@/api/acciones';
import { ErrorApi, type MiCita, nuevaClave, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, InsigniaEstado, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { colores, espacios } from '@/tema/tokens';
import { formatoFechaHora } from '@/util/fechas';
import { abrirRuta } from '@/util/ruta';

const ACTIVAS = ['pendiente', 'confirmada', 'cambio_propuesto'];
const DOS_HORAS = 2 * 60 * 60 * 1000;

export default function MisCitas() {
  return <RequiereSesion titulo="Mis citas">{(token) => <ListaCitas token={token} />}</RequiereSesion>;
}

function ListaCitas({ token }: { token: string }) {
  const [citas, setCitas] = useState<MiCita[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [errorCancelar, setErrorCancelar] = useState<{ id: string; mensaje: string } | null>(null);
  // Hora de referencia para «se puede cancelar»: se fija al cargar, no en cada render.
  const [ahora, setAhora] = useState(() => Date.now());
  // Una clave por cancelación, no por pulsación: si la respuesta se pierde, el reintento recupera el resultado
  // original en vez de intentarlo de nuevo. Solo se descarta cuando el resultado ya se conoce.
  const clavesCancelar = useRef(new Map<string, string>());
  // Respuesta a un cambio de hora propuesto por el médico.
  const [rechazando, setRechazando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setCitas(await pedir<MiCita[]>('/citas/mias', { token }));
      setAhora(Date.now());
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus citas.');
    }
  }, [token]);

  const cambio = useAccionCita(token, cargar);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const cancelar = async (id: string) => {
    setCancelando(id);
    setErrorCancelar(null);
    let clave = clavesCancelar.current.get(id);
    if (!clave) {
      clave = nuevaClave();
      clavesCancelar.current.set(id, clave);
    }
    try {
      await pedir(`/citas/${id}/cancelar`, { metodo: 'POST', token, clave, cuerpo: {} });
      clavesCancelar.current.delete(id);
      setConfirmando(null);
      await cargar();
    } catch (e) {
      // Sin conexión o fallo del servidor: no sabemos si se canceló, así que se guarda la clave para el reintento.
      // Un rechazo (4xx) es definitivo: el servidor no canceló y la clave ya no sirve.
      const incierto = !(e instanceof ErrorApi) || e.estado === 0 || e.estado >= 500;
      if (!incierto) clavesCancelar.current.delete(id);
      setErrorCancelar({ id, mensaje: e instanceof ErrorApi ? e.message : 'No pudimos cancelar la cita.' });
    } finally {
      setCancelando(null);
    }
  };

  const proximas = (citas ?? []).filter((c) => ACTIVAS.includes(c.estado));
  const anteriores = (citas ?? []).filter((c) => !ACTIVAS.includes(c.estado));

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
            const puedeCancelar = new Date(c.inicioPropuesto ?? c.inicio).getTime() - ahora >= DOS_HORAS;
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
                    {c.consultorioNombre} · {c.consultorioDireccion}
                  </Texto>
                </View>
                {c.estado === 'pendiente' && c.venceEn ? (
                  <Texto variante="cuerpoSm" color="#7A4F00">
                    El médico confirmará antes del {formatoFechaHora(c.venceEn)}.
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
                        Responde antes del {formatoFechaHora(c.propuestaVenceEn)}. Si no respondes, la cita vence.
                      </Texto>
                    ) : null}
                    {rechazando === c.id ? (
                      <View style={{ gap: espacios.sm, marginTop: 4 }}>
                        <Texto variante="cuerpo">
                          ¿Rechazar la nueva hora? La cita se cancelará y podrás pedir otra con este médico.
                        </Texto>
                        <View style={{ flexDirection: 'row', gap: espacios.sm }}>
                          <Boton
                            titulo="Sí, rechazar"
                            variante="peligro"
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
                          titulo="Rechazar"
                          variante="peligro"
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
                        onPress={() => void cancelar(c.id)}
                      />
                      <Boton titulo="No" variante="secundario" compacto style={{ flex: 1 }} onPress={() => setConfirmando(null)} />
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: espacios.sm, marginTop: 6 }}>
                    <Boton
                      titulo="Cómo llegar"
                      icono={Navigation}
                      variante="acento"
                      compacto
                      style={{ flex: 1 }}
                      onPress={() => abrirRuta(c.lat, c.lng)}
                    />
                    {puedeCancelar ? (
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
                {!puedeCancelar ? (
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
