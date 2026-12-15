import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, CalendarClock, CalendarPlus, Lock, LockOpen, SendHorizontal, ShieldCheck } from 'lucide-react-native';
import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, Boton, Cargando, Texto } from '@/componentes/base';
import { AvatarContacto } from '@/componentes/mensajes/avatar';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { type Mensaje, useConversacion } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, fuentes, radios, tipografia, TOQUE_MINIMO } from '@/tema/tokens';
import { cuandoAmigable, formatoHora, nombreDia } from '@/util/fechas';

/** Una conversación en la app: con un médico o paciente, o con el equipo de Sanu. */
export default function PantallaConversacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RequiereSesion titulo="Mensajes">{(token) => <Chat key={id} token={token} contraparteId={id} />}</RequiereSesion>;
}

function volver() {
  if (router.canGoBack()) router.back();
  else router.replace('/avisos');
}

function Chat({ token, contraparteId }: { token: string; contraparteId: string }) {
  const rol = useSesion().usuario?.rol;
  const esMedico = rol === 'medico';
  const esEquipo = rol === 'admin';
  const { conversacion: c, mensajes, error, enviar, reintentar, cerrar } = useConversacion(token, contraparteId);
  const [texto, setTexto] = useState('');
  const [cerrando, setCerrando] = useState(false);
  const desplazable = useRef<ComponentRef<typeof ScrollView>>(null);
  const pegado = useRef(true);
  const soporte = esEquipo || c?.tipo === 'soporte';

  const mandar = () => {
    if (enviar(texto)) {
      setTexto('');
      pegado.current = true;
    }
  };

  return (
    <SafeAreaView style={estilos.pantalla} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={estilos.cabeza}>
          <Pressable onPress={volver} accessibilityRole="button" accessibilityLabel="Volver a la bandeja" style={estilos.redondo} hitSlop={6}>
            <ArrowLeft size={20} color={colores.tinta} strokeWidth={2.2} />
          </Pressable>
          {c ? (
            <>
              <AvatarContacto id={c.contraparteId} nombre={c.nombre} fotoUrl={c.fotoUrl} tamano={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Texto variante="encabezado" numberOfLines={1} accessibilityRole="header" style={{ fontSize: 16 }}>
                  {c.nombre}
                </Texto>
                <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1} style={{ fontSize: 13 }}>
                  {c.detalle}
                </Texto>
              </View>
              {soporte ? null : esMedico ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={c.cerrada ? 'Reabrir la conversación' : 'Cerrar la conversación'}
                  disabled={cerrando}
                  onPress={() => {
                    setCerrando(true);
                    void cerrar(!c.cerrada).finally(() => setCerrando(false));
                  }}
                  style={[estilos.redondo, cerrando && { opacity: 0.5 }]}>
                  {c.cerrada ? <LockOpen size={18} color={colores.tinta} strokeWidth={2.2} /> : <Lock size={18} color={colores.tinta} strokeWidth={2.2} />}
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Reservar una cita con ${c.nombre}`}
                  onPress={() => router.push(`/medico/${c.contraparteId}`)}
                  style={estilos.redondo}>
                  <CalendarPlus size={18} color={colores.tinta} strokeWidth={2.2} />
                </Pressable>
              )}
            </>
          ) : (
            <View style={{ flex: 1 }} />
          )}
        </View>

        {!c ? (
          <View style={{ flex: 1, justifyContent: 'center', padding: espacios.md }}>
            {error ? <Aviso icono={Lock} titulo="No pudimos abrir la conversación" texto={error} accion={<Boton titulo="Volver" variante="secundario" onPress={volver} />} /> : <Cargando />}
          </View>
        ) : (
          <>
            <ScrollView
              ref={desplazable}
              style={{ flex: 1 }}
              contentContainerStyle={estilos.cuerpo}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => pegado.current && desplazable.current?.scrollToEnd({ animated: false })}
              onScroll={(e) => {
                const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
                pegado.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 60;
              }}
              scrollEventThrottle={100}>
              {c.proximaCita ? (
                <View style={estilos.chip}>
                  <CalendarClock size={14} color={colores.tinta} strokeWidth={2.2} />
                  <Texto variante="cuerpoSm" style={{ fontSize: 13 }}>
                    Próxima cita: {cuandoAmigable(c.proximaCita)}
                  </Texto>
                </View>
              ) : null}
              <View style={estilos.seguro}>
                <ShieldCheck size={14} color={colores.tenue} strokeWidth={2.2} />
                <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1, fontSize: 13 }}>
                  {esEquipo
                    ? 'Respondes como «Equipo de Sanu»: la persona no ve quién del equipo escribe. Los mensajes se guardan cifrados.'
                    : soporte
                      ? 'Te responde el equipo de Sanu, en horario de oficina. Ante una urgencia médica, llama al 911 o acude a emergencias.'
                      : 'Los mensajes se guardan cifrados. Ante una urgencia, no esperes respuesta: llama al 911 o acude a emergencias.'}
                </Texto>
              </View>
              {mensajes === null ? (
                <Cargando />
              ) : mensajes.length === 0 ? (
                <Texto variante="cuerpoSm" color={colores.tenue} style={{ textAlign: 'center', marginTop: espacios.lg }}>
                  {soporte && !esEquipo
                    ? 'Cuéntanos en qué podemos ayudarte: una duda, un problema con la app o una sugerencia. Te respondemos aquí.'
                    : c.puedeEscribir
                      ? `Escribe tu primer mensaje a ${c.nombre}.`
                      : 'Esta conversación no tiene mensajes.'}
                </Texto>
              ) : (
                mensajes.map((m, i) => {
                  const dia = nombreDia(m.creadoEn);
                  const nuevoDia = i === 0 || nombreDia(mensajes[i - 1].creadoEn) !== dia;
                  const junta = i > 0 && !nuevoDia && mensajes[i - 1].deMi === m.deMi;
                  return (
                    <View key={m.id}>
                      {nuevoDia ? <Texto style={estilos.dia}>{dia}</Texto> : null}
                      <Burbuja m={m} junta={junta} reintentar={reintentar} />
                    </View>
                  );
                })
              )}
            </ScrollView>

            {error && mensajes ? (
              <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert" style={{ paddingHorizontal: espacios.md, paddingBottom: 4 }}>
                {error}
              </Texto>
            ) : null}

            {c.puedeEscribir ? (
              <View style={estilos.redactar}>
                <TextInput
                  value={texto}
                  onChangeText={setTexto}
                  multiline
                  maxLength={2000}
                  placeholder={soporte && !esEquipo ? 'Escribe al equipo de Sanu…' : `Escribe a ${c.nombre}…`}
                  placeholderTextColor={colores.tenue}
                  accessibilityLabel={`Mensaje para ${c.nombre}`}
                  style={estilos.caja}
                />
                <Pressable
                  onPress={mandar}
                  disabled={!texto.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Enviar"
                  accessibilityState={{ disabled: !texto.trim() }}
                  style={[estilos.enviar, !texto.trim() && { opacity: 0.45 }]}>
                  <SendHorizontal size={20} color={colores.sobreTinta} strokeWidth={2.2} />
                </Pressable>
              </View>
            ) : (
              <View style={[estilos.redactar, { flexDirection: 'column', alignItems: 'stretch', gap: espacios.sm }]}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Lock size={16} color={colores.tinta2} strokeWidth={2.2} />
                  <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
                    {c.motivoBloqueo ?? 'No puedes escribir en esta conversación.'}
                  </Texto>
                </View>
                {!esMedico && !soporte ? (
                  <Boton titulo="Reservar cita" icono={CalendarPlus} variante="secundario" onPress={() => router.push(`/medico/${c.contraparteId}`)} />
                ) : null}
              </View>
            )}
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Burbuja({ m, junta, reintentar }: { m: Mensaje; junta: boolean; reintentar: (m: Mensaje) => void }) {
  const fallida = m.estado === 'fallido';
  return (
    <View style={{ alignItems: m.deMi ? 'flex-end' : 'flex-start', marginTop: junta ? 3 : 10 }}>
      <View style={[estilos.burbuja, m.deMi ? estilos.mia : estilos.suya, fallida && estilos.fallida]}>
        <Texto selectable style={{ ...tipografia.cuerpo, fontSize: 15.5, color: m.deMi ? colores.sobreTinta : colores.tinta }}>
          {m.texto}
        </Texto>
        <Texto style={{ fontSize: 11.5, alignSelf: 'flex-end', color: m.deMi ? colores.sobreTintaSuave : colores.tenue }}>
          {m.estado === 'enviando' ? 'Enviando…' : fallida ? 'No se envió' : formatoHora(m.creadoEn)}
        </Texto>
      </View>
      {fallida ? (
        <Pressable onPress={() => reintentar(m)} accessibilityRole="button" hitSlop={8} style={{ paddingVertical: 6 }}>
          <Texto style={{ fontFamily: fuentes.semi, fontSize: 13.5, color: colores.error }}>Reintentar</Texto>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  cabeza: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: espacios.md,
    paddingVertical: 10,
    backgroundColor: colores.superficie,
    borderBottomWidth: 1,
    borderBottomColor: colores.linea,
  },
  redondo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.superficie2,
  },
  cuerpo: { padding: espacios.md, paddingBottom: espacios.lg, width: '100%', maxWidth: 720, alignSelf: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radios.completo,
    backgroundColor: colores.aguaSuave,
    marginBottom: espacios.sm,
  },
  seguro: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 10,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
  },
  dia: {
    alignSelf: 'center',
    marginTop: espacios.md,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radios.completo,
    backgroundColor: colores.superficie2,
    fontFamily: fuentes.semi,
    fontSize: 12.5,
    color: colores.tinta2,
    overflow: 'hidden',
  },
  burbuja: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, gap: 2 },
  mia: { backgroundColor: colores.relleno, borderBottomRightRadius: 6 },
  suya: { backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.linea, borderBottomLeftRadius: 6 },
  fallida: { opacity: 0.6 },
  redactar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: espacios.sm,
    paddingHorizontal: espacios.md,
    backgroundColor: colores.superficie,
    borderTopWidth: 1,
    borderTopColor: colores.linea,
  },
  caja: {
    flex: 1,
    minHeight: TOQUE_MINIMO,
    maxHeight: 140,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colores.lineaFuerte,
    backgroundColor: colores.fondo,
    ...tipografia.cuerpo,
    color: colores.tinta,
  },
  enviar: {
    width: TOQUE_MINIMO,
    height: TOQUE_MINIMO,
    borderRadius: TOQUE_MINIMO / 2,
    backgroundColor: colores.relleno,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
