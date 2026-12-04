import { useFocusEffect } from 'expo-router';
import { CalendarCheck, Clock, Inbox, MapPin, Stethoscope, WifiOff } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useAccionCita } from '@/api/acciones';
import { type CitaMedico, ErrorApi, type HoraLibre, pedir } from '@/api/cliente';
import { Aviso, Boton, Campo, Cargando, InsigniaEstado, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios, TOQUE_MINIMO } from '@/tema/tokens';
import { claveDia, formatoDiaMes, formatoDiaSemana, formatoFechaHora, formatoHora } from '@/util/fechas';

/**
 * Solicitudes del médico (8.3): las horas flexibles que esperan su respuesta, los cambios
 * que esperan al paciente y las próximas citas. Aceptar, declinar o proponer otra hora.
 */
export default function Solicitudes() {
  return (
    <RequiereSesion titulo="Solicitudes">
      {(token) => <SoloMedicos token={token} />}
    </RequiereSesion>
  );
}

function SoloMedicos({ token }: { token: string }) {
  const { usuario } = useSesion();
  if (usuario?.rol !== 'medico') {
    return (
      <Pantalla>
        <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
          Solicitudes
        </Texto>
        <Aviso icono={Stethoscope} titulo="Solo para médicos" texto="Aquí cada médico responde las citas que le piden." />
      </Pantalla>
    );
  }
  return <ListaSolicitudes token={token} />;
}

function ListaSolicitudes({ token }: { token: string }) {
  const [citas, setCitas] = useState<CitaMedico[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Cita con el panel abierto: declinar (motivo) o proponer otra hora. */
  const [panel, setPanel] = useState<{ id: string; tipo: 'declinar' | 'proponer' } | null>(null);
  const [motivo, setMotivo] = useState('');

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setCitas(await pedir<CitaMedico[]>('/medico/citas', { token }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus citas.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const accion = useAccionCita(token, cargar);

  const abrir = (id: string, tipo: 'declinar' | 'proponer') => {
    accion.limpiarError();
    setMotivo('');
    setPanel({ id, tipo });
  };

  const pendientes = (citas ?? []).filter((c) => c.estado === 'pendiente');
  const enEspera = (citas ?? []).filter((c) => c.estado === 'cambio_propuesto');
  const proximas = (citas ?? []).filter((c) => c.estado === 'confirmada');

  const tarjeta = (c: CitaMedico) => {
    const abierto = panel?.id === c.id ? panel.tipo : null;
    const puedeProponer = c.estado === 'pendiente' || (c.estado === 'confirmada' && c.tipo === 'flexible');
    return (
      <Tarjeta key={c.id} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
          <Texto variante="subtitulo" style={{ flex: 1 }}>
            {formatoFechaHora(c.inicio)}
          </Texto>
          <InsigniaEstado estado={c.estado} />
        </View>
        <Texto variante="encabezado">
          {c.pacienteNombre}
          {c.parentesco ? <Texto variante="cuerpoSm" color={colores.tenue}>{` · ${c.parentesco}`}</Texto> : null}
        </Texto>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <MapPin size={16} color={colores.tenue} strokeWidth={1.9} />
          <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
            {c.consultorioNombre}
          </Texto>
        </View>
        {c.motivoConsulta ? (
          <Texto variante="cuerpoSm" color={colores.tinta2}>
            Motivo: {c.motivoConsulta}
          </Texto>
        ) : null}
        {c.estado === 'pendiente' && c.venceEn ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Clock size={16} color="#7A4F00" strokeWidth={1.9} />
            <Texto variante="cuerpoSm" color="#7A4F00" style={{ flex: 1 }}>
              Responde antes del {formatoFechaHora(c.venceEn)}. Si no, la solicitud vence sola.
            </Texto>
          </View>
        ) : null}
        {c.estado === 'cambio_propuesto' && c.inicioPropuesto ? (
          <View style={{ backgroundColor: '#D7E4F8', borderRadius: 14, padding: 12, gap: 2 }}>
            <Texto variante="etiqueta" color="#1F4F99">
              Propusiste otra hora
            </Texto>
            <Texto variante="encabezado">{formatoFechaHora(c.inicioPropuesto)}</Texto>
            {c.consultorioPropuesto && c.consultorioPropuesto !== c.consultorioNombre ? (
              <Texto variante="cuerpoSm" color="#1F4F99">
                En {c.consultorioPropuesto}
              </Texto>
            ) : null}
            {c.propuestaVenceEn ? (
              <Texto variante="cuerpoSm" color="#1F4F99">
                El paciente tiene hasta el {formatoFechaHora(c.propuestaVenceEn)} para responder.
              </Texto>
            ) : null}
          </View>
        ) : null}

        {abierto === 'declinar' ? (
          <View style={{ gap: espacios.sm, marginTop: 6 }}>
            <Campo
              etiqueta="Motivo (lo verá el paciente)"
              value={motivo}
              onChangeText={setMotivo}
              maxLength={300}
              placeholder="Por ejemplo: ese día no atiendo por la tarde"
            />
            <View style={{ flexDirection: 'row', gap: espacios.sm }}>
              <Boton
                titulo="Declinar solicitud"
                variante="peligro"
                compacto
                style={{ flex: 1 }}
                cargando={accion.cargando(c.id, 'declinar')}
                onPress={() =>
                  void accion
                    .ejecutar(c.id, 'declinar', motivo.trim() ? { motivo: motivo.trim() } : {})
                    .then((ok) => ok && setPanel(null))
                }
              />
              <Boton titulo="Volver" variante="secundario" compacto style={{ flex: 1 }} onPress={() => setPanel(null)} />
            </View>
          </View>
        ) : abierto === 'proponer' ? (
          <ProponerHora
            token={token}
            cita={c}
            motivo={motivo}
            onMotivo={setMotivo}
            enviando={accion.cargando(c.id, 'proponer')}
            onEnviar={(hora) =>
              void accion
                .ejecutar(c.id, 'proponer', {
                  medicoConsultorioId: hora.medicoConsultorioId,
                  inicio: hora.inicio,
                  ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
                })
                .then((ok) => ok && setPanel(null))
            }
            onCerrar={() => setPanel(null)}
          />
        ) : c.estado === 'pendiente' ? (
          <View style={{ gap: espacios.sm, marginTop: 6 }}>
            <Boton
              titulo="Aceptar"
              icono={CalendarCheck}
              compacto
              cargando={accion.cargando(c.id, 'aceptar')}
              onPress={() => void accion.ejecutar(c.id, 'aceptar')}
            />
            <View style={{ flexDirection: 'row', gap: espacios.sm }}>
              <Boton titulo="Proponer otra hora" variante="secundario" compacto style={{ flex: 1 }} onPress={() => abrir(c.id, 'proponer')} />
              <Boton titulo="Declinar" variante="peligro" compacto style={{ flex: 1 }} onPress={() => abrir(c.id, 'declinar')} />
            </View>
          </View>
        ) : puedeProponer ? (
          <Boton
            titulo="Proponer otra hora"
            variante="secundario"
            compacto
            style={{ marginTop: 6 }}
            onPress={() => abrir(c.id, 'proponer')}
          />
        ) : null}

        {accion.error?.citaId === c.id ? (
          <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
            {accion.error.mensaje}
          </Texto>
        ) : null}
      </Tarjeta>
    );
  };

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Solicitudes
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
      ) : (
        <>
          <Texto variante="subtitulo" accessibilityRole="header">
            Por responder
          </Texto>
          {pendientes.length === 0 ? (
            <Aviso icono={Inbox} titulo="No hay solicitudes pendientes" texto="Cuando un paciente pida una hora flexible, aparecerá aquí." />
          ) : (
            pendientes.map(tarjeta)
          )}

          {enEspera.length > 0 ? (
            <>
              <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
                Esperando al paciente
              </Texto>
              {enEspera.map(tarjeta)}
            </>
          ) : null}

          {proximas.length > 0 ? (
            <>
              <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
                Próximas citas
              </Texto>
              {proximas.map(tarjeta)}
            </>
          ) : null}
        </>
      )}
    </Pantalla>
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
  const [horas, setHoras] = useState<HoraLibre[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const [elegida, setElegida] = useState<HoraLibre | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const lista = await pedir<HoraLibre[]>('/medico/horas-libres?dias=14', { token });
      setHoras(lista);
      setDia((d) => d ?? (lista[0] ? claveDia(lista[0].inicio) : null));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus horas libres.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const dias = useMemo(() => {
    const mapa = new Map<string, HoraLibre[]>();
    for (const h of horas ?? []) {
      const k = claveDia(h.inicio);
      mapa.set(k, [...(mapa.get(k) ?? []), h]);
    }
    return [...mapa.entries()];
  }, [horas]);
  const variosConsultorios = new Set((horas ?? []).map((h) => h.medicoConsultorioId)).size > 1;
  const delDia = dias.find(([k]) => k === dia)?.[1] ?? [];

  return (
    <View style={{ gap: espacios.sm, marginTop: 6 }}>
      <Texto variante="encabezado">Elige la nueva hora</Texto>
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error}>
          {error}
        </Texto>
      ) : horas === null ? (
        <Cargando />
      ) : horas.length === 0 ? (
        <Texto variante="cuerpoSm" color={colores.tenue}>
          No tienes horas libres en los próximos 14 días.
        </Texto>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: espacios.sm }}>
            {dias.map(([k, lista]) => {
              const activo = k === dia;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  accessibilityLabel={`${formatoDiaSemana(lista[0].inicio)} ${formatoDiaMes(lista[0].inicio)}, ${lista.length} horas libres`}
                  onPress={() => {
                    setDia(k);
                    setElegida(null);
                  }}
                  style={[estilos.dia, activo && estilos.activo]}>
                  <Texto variante="etiqueta" color={activo ? colores.sobreTinta : colores.tenue}>
                    {formatoDiaSemana(lista[0].inicio)}
                  </Texto>
                  <Texto variante="encabezado" color={activo ? colores.sobreTinta : colores.tinta}>
                    {formatoDiaMes(lista[0].inicio)}
                  </Texto>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacios.sm }}>
            {delDia.map((h) => {
              const activo = elegida?.inicio === h.inicio && elegida.medicoConsultorioId === h.medicoConsultorioId;
              return (
                <Pressable
                  key={`${h.medicoConsultorioId}-${h.inicio}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  accessibilityLabel={`${formatoHora(h.inicio)}${variosConsultorios ? `, ${h.consultorioNombre}` : ''}`}
                  onPress={() => setElegida(h)}
                  style={[estilos.hora, activo && estilos.activo]}>
                  <Texto variante="encabezado" color={activo ? colores.sobreTinta : colores.tinta}>
                    {formatoHora(h.inicio)}
                  </Texto>
                  {variosConsultorios ? (
                    <Texto variante="etiqueta" color={activo ? colores.sobreTinta : colores.tenue} numberOfLines={1}>
                      {h.consultorioNombre}
                    </Texto>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      <Campo
        etiqueta="Motivo del cambio (opcional, lo verá el paciente)"
        value={motivo}
        onChangeText={onMotivo}
        maxLength={300}
        placeholder="Por ejemplo: tengo una cirugía a esa hora"
      />
      {elegida ? (
        <Texto variante="cuerpoSm" color={colores.tinta2}>
          {cita.pacienteNombre} tendrá hasta 12 horas para aceptar el {formatoFechaHora(elegida.inicio)}
          {variosConsultorios ? ` en ${elegida.consultorioNombre}` : ''}.
        </Texto>
      ) : null}
      <View style={{ flexDirection: 'row', gap: espacios.sm }}>
        <Boton
          titulo="Enviar propuesta"
          compacto
          style={{ flex: 1 }}
          desactivado={!elegida}
          cargando={enviando}
          onPress={() => elegida && onEnviar(elegida)}
        />
        <Boton titulo="Volver" variante="secundario" compacto style={{ flex: 1 }} onPress={onCerrar} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  dia: {
    minWidth: 64,
    minHeight: TOQUE_MINIMO + 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hora: {
    minWidth: 92,
    minHeight: TOQUE_MINIMO,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activo: { backgroundColor: colores.tinta, borderColor: colores.tinta },
});
