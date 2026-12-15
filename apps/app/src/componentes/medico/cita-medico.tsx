import { useFocusEffect } from 'expo-router';
import { CalendarCheck, Clock, Home, MapPin, Navigation, Stethoscope, UserCheck, UserX } from 'lucide-react-native';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { useAccionCita } from '@/api/acciones';
import { type CitaMedico, ErrorApi, type HoraLibre, pedir } from '@/api/cliente';
import { Aviso, Boton, Campo, Cargando, InsigniaEstado, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { permisosCita } from '@/datos/solicitudes';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios, TOQUE_MINIMO } from '@/tema/tokens';
import { claveDia, formatoDiaMes, formatoDiaSemana, formatoFechaHora, formatoHora } from '@/util/fechas';
import { abrirRuta } from '@/util/ruta';

type Accion = ReturnType<typeof useAccionCita>;
type Panel = 'declinar' | 'proponer' | 'cancelar' | null;

/** Pantallas del médico: a cualquier otra cuenta se le explica que no son para ella. */
export function SoloMedicos({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { usuario } = useSesion();
  if (usuario?.rol !== 'medico') {
    return (
      <Pantalla>
        <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
          {titulo}
        </Texto>
        <Aviso icono={Stethoscope} titulo="Solo para médicos" texto="Esta sección es para que cada médico gestione sus citas." />
      </Pantalla>
    );
  }
  return <>{children}</>;
}

/**
 * Una cita vista por el médico, con las acciones que permite su estado (4.1):
 * - pendiente: aceptar, proponer otra hora o declinar;
 * - confirmada: proponer otra hora (con al menos 2 horas por delante) o cancelar con motivo; llegada la hora, atendida o no asistió;
 * - cambio propuesto: cancelar con motivo.
 */
export function TarjetaCitaMedico({
  cita: c,
  token,
  accion,
  soloHora = false,
}: {
  cita: CitaMedico;
  token: string;
  accion: Accion;
  /** En la agenda, el día ya está en la cabecera: basta con la hora. */
  soloHora?: boolean;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [motivo, setMotivo] = useState('');
  const [ahora] = useState(() => Date.now());

  const abrir = (p: Panel) => {
    accion.limpiarError();
    setMotivo('');
    setPanel(p);
  };
  const enviar = (nombre: string, cuerpo: unknown = {}) =>
    void accion.ejecutar(c.id, nombre, cuerpo).then((ok) => ok && setPanel(null));

  const { yaEmpezo, puedeProponer, puedeCancelar } = permisosCita(c, ahora);
  const activa = c.estado === 'pendiente' || c.estado === 'confirmada' || c.estado === 'cambio_propuesto';
  const cuando = (iso: string) => (soloHora ? formatoHora(iso) : formatoFechaHora(iso));

  return (
    <Tarjeta style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
        <Texto variante="subtitulo" style={{ flex: 1 }}>
          {cuando(c.estado === 'cambio_propuesto' && c.inicioPropuesto && soloHora && !c.conservaHora ? c.inicioPropuesto : c.inicio)}
        </Texto>
        <InsigniaEstado estado={c.estado} />
      </View>
      <Texto variante="encabezado">
        {c.pacienteNombre}
        {c.parentesco ? <Texto variante="cuerpoSm" color={colores.tenue}>{` · ${c.parentesco}`}</Texto> : null}
      </Texto>
      {c.modalidad === 'domicilio' ? (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Home size={16} color={colores.tenue} strokeWidth={1.9} />
            <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
              {c.domicilioDireccion
                ? `A domicilio · ${c.domicilioDireccion}${c.domicilioReferencia ? ` (${c.domicilioReferencia})` : ''}`
                : 'A domicilio · verás la dirección cuando la cita esté confirmada'}
            </Texto>
          </View>
          {c.domicilioLat !== null && c.domicilioLng !== null ? (
            <Boton
              titulo="Cómo llegar"
              icono={Navigation}
              variante="secundario"
              compacto
              onPress={() => abrirRuta(c.domicilioLat as number, c.domicilioLng as number)}
            />
          ) : null}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <MapPin size={16} color={colores.tenue} strokeWidth={1.9} />
          <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
            {c.estado === 'cambio_propuesto' && soloHora && c.consultorioPropuesto ? c.consultorioPropuesto : c.consultorioNombre}
          </Texto>
        </View>
      )}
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
            {soloHora && !c.conservaHora ? `Propuesta en lugar del ${formatoFechaHora(c.inicio)}` : 'Propusiste otra hora'}
          </Texto>
          {soloHora && !c.conservaHora ? null : <Texto variante="encabezado">{formatoFechaHora(c.inicioPropuesto)}</Texto>}
          {(!soloHora || c.conservaHora) && c.consultorioPropuesto && c.consultorioPropuesto !== c.consultorioNombre ? (
            <Texto variante="cuerpoSm" color="#1F4F99">
              En {c.consultorioPropuesto}
            </Texto>
          ) : null}
          {c.propuestaVenceEn ? (
            <Texto variante="cuerpoSm" color="#1F4F99">
              El paciente tiene hasta el {formatoFechaHora(c.propuestaVenceEn)} para responder.
              {c.conservaHora ? ' Si no acepta, la cita sigue en su hora.' : ''}
            </Texto>
          ) : null}
        </View>
      ) : null}

      {panel === 'declinar' || panel === 'cancelar' ? (
        <View style={{ gap: espacios.sm, marginTop: 6 }}>
          <Campo
            etiqueta={panel === 'declinar' ? 'Motivo (opcional, lo verá el paciente)' : 'Motivo de la cancelación (lo verá el paciente)'}
            value={motivo}
            onChangeText={setMotivo}
            maxLength={300}
            placeholder={panel === 'declinar' ? 'Por ejemplo: ese día no atiendo por la tarde' : 'Por ejemplo: tengo una emergencia'}
          />
          {panel === 'cancelar' ? (
            <Texto variante="cuerpoSm" color={colores.tenue}>
              La hora quedará libre y el paciente recibirá un aviso con el motivo.
            </Texto>
          ) : null}
          <View style={{ flexDirection: 'row', gap: espacios.sm }}>
            <Boton
              titulo={panel === 'declinar' ? 'Declinar solicitud' : 'Cancelar cita'}
              variante="peligro"
              compacto
              style={{ flex: 1 }}
              desactivado={panel === 'cancelar' && motivo.trim().length < 3}
              cargando={accion.cargando(c.id, panel === 'declinar' ? 'declinar' : 'cancelar-medico')}
              onPress={() =>
                panel === 'declinar'
                  ? enviar('declinar', motivo.trim() ? { motivo: motivo.trim() } : {})
                  : enviar('cancelar-medico', { motivo: motivo.trim() })
              }
            />
            <Boton titulo="Volver" variante="secundario" compacto style={{ flex: 1 }} onPress={() => setPanel(null)} />
          </View>
        </View>
      ) : panel === 'proponer' ? (
        <ProponerHora
          token={token}
          cita={c}
          motivo={motivo}
          onMotivo={setMotivo}
          enviando={accion.cargando(c.id, 'proponer')}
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
        <View style={{ gap: espacios.sm, marginTop: 6 }}>
          <Boton
            titulo="Aceptar"
            icono={CalendarCheck}
            compacto
            cargando={accion.cargando(c.id, 'aceptar')}
            onPress={() => enviar('aceptar')}
          />
          <View style={{ flexDirection: 'row', gap: espacios.sm }}>
            <Boton titulo="Proponer otra hora" variante="secundario" compacto style={{ flex: 1 }} onPress={() => abrir('proponer')} />
            <Boton titulo="Declinar" variante="peligro" compacto style={{ flex: 1 }} onPress={() => abrir('declinar')} />
          </View>
        </View>
      ) : c.estado === 'confirmada' && yaEmpezo ? (
        <View style={{ gap: 6, marginTop: 6 }}>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            ¿Cómo fue la consulta?
          </Texto>
          <View style={{ flexDirection: 'row', gap: espacios.sm }}>
            <Boton
              titulo="Atendida"
              icono={UserCheck}
              compacto
              style={{ flex: 1 }}
              desactivado={accion.cargando(c.id, 'resultado')}
              onPress={() => enviar('resultado', { resultado: 'atendida' })}
            />
            <Boton
              titulo="No asistió"
              icono={UserX}
              variante="secundario"
              compacto
              style={{ flex: 1 }}
              desactivado={accion.cargando(c.id, 'resultado')}
              onPress={() => enviar('resultado', { resultado: 'no_asistio' })}
            />
          </View>
        </View>
      ) : activa && (puedeProponer || puedeCancelar) ? (
        <View style={{ flexDirection: 'row', gap: espacios.sm, marginTop: 6 }}>
          {puedeProponer ? (
            <Boton titulo="Proponer otra hora" variante="secundario" compacto style={{ flex: 1 }} onPress={() => abrir('proponer')} />
          ) : null}
          {puedeCancelar ? (
            <Boton titulo="Cancelar cita" variante="peligro" compacto style={{ flex: 1 }} onPress={() => abrir('cancelar')} />
          ) : null}
        </View>
      ) : null}

      {accion.error?.citaId === c.id ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
          {accion.error.mensaje}
        </Texto>
      ) : null}
    </Tarjeta>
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
      // Solo horas de la misma modalidad que la cita (a domicilio o en consultorio).
      const lista = (await pedir<HoraLibre[]>('/medico/horas-libres?dias=14', { token })).filter(
        (h) => (h.modalidad ?? 'consultorio') === (cita.modalidad ?? 'consultorio'),
      );
      setHoras(lista);
      setDia((d) => d ?? (lista[0] ? claveDia(lista[0].inicio) : null));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus horas libres.');
    }
  }, [token, cita.modalidad]);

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
  activo: { backgroundColor: colores.relleno, borderColor: colores.relleno },
});
