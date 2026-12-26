import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, CalendarPlus, Lock, LockOpen, SendHorizontal, ShieldCheck } from 'lucide-react-native';
import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, Boton, Cargando, Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { Luces } from '@/componentes/luces';
import { AvatarContacto } from '@/componentes/mensajes/avatar';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { type Mensaje, useConversacion } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, fuentes, radios, tipografia } from '@/tema/tokens';
import { diaHablado, formatoHora, horaHablada, nombreDia } from '@/util/fechas';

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
      <Luces />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={estilos.cabeza}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <Volver onPress={volver} />
            {!c || soporte ? null : esMedico ? (
              <Boton
                titulo={c.cerrada ? 'Reabrir chat' : 'Cerrar chat'}
                etiquetaAccesible={c.cerrada ? 'Reabrir la conversación' : 'Cerrar la conversación'}
                icono={c.cerrada ? LockOpen : Lock}
                variante="secundario"
                compacto
                desactivado={cerrando}
                onPress={() => {
                  setCerrando(true);
                  void cerrar(!c.cerrada).finally(() => setCerrando(false));
                }}
              />
            ) : (
              <Boton
                titulo="Pedir cita"
                etiquetaAccesible={`Pedir cita con ${c.nombre}`}
                icono={CalendarPlus}
                variante="secundario"
                compacto
                onPress={() => router.push(`/medico/${c.contraparteId}`)}
              />
            )}
          </View>
          {c ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <AvatarContacto id={c.contraparteId} nombre={c.nombre} fotoUrl={c.fotoUrl} tamano={52} />
              <View style={{ flex: 1 }}>
                <Texto variante="encabezado" numberOfLines={2} accessibilityRole="header">
                  {c.nombre}
                </Texto>
                <Texto variante="cuerpoSm" color={colores.tenue} numberOfLines={1}>
                  {c.detalle}
                </Texto>
              </View>
            </View>
          ) : null}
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
                  <CalendarClock size={24} color={colores.tinta} strokeWidth={2.2} />
                  <Texto variante="cuerpoSm" style={{ fontSize: 17 }}>
                    Próxima cita: {diaHablado(c.proximaCita)}, {horaHablada(c.proximaCita).reloj} {horaHablada(c.proximaCita).parte}
                  </Texto>
                </View>
              ) : null}
              <View style={estilos.seguro}>
                <ShieldCheck size={24} color={colores.tenue} strokeWidth={2.2} />
                <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1, fontSize: 17 }}>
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
                  placeholder="Escribe aquí"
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
                  <SendHorizontal size={30} color={colores.sobreTinta} strokeWidth={2.2} />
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
        <Texto selectable style={{ ...tipografia.cuerpo, fontSize: 20, color: m.deMi ? colores.sobreTinta : colores.tinta }}>
          {m.texto}
        </Texto>
        <Texto style={{ fontSize: 15, alignSelf: 'flex-end', color: m.deMi ? colores.sobreTintaSuave : colores.tenue }}>
          {m.estado === 'enviando' ? 'Enviando…' : fallida ? 'No se envió' : formatoHora(m.creadoEn)}
        </Texto>
      </View>
      {fallida ? (
        <Pressable onPress={() => reintentar(m)} accessibilityRole="button" hitSlop={8} style={{ paddingVertical: 6 }}>
          <Texto style={{ fontFamily: fuentes.semi, fontSize: 17, color: colores.error }}>Reintentar</Texto>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  cabeza: { gap: 12, paddingHorizontal: 20, paddingTop: espacios.md, paddingBottom: 12 },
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
    paddingVertical: 6,
  },
  dia: {
    alignSelf: 'center',
    marginTop: espacios.md,
    fontFamily: fuentes.semi,
    fontSize: 17,
    color: colores.tenue,
  },
  burbuja: { maxWidth: '88%', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 20, gap: 2 },
  mia: { backgroundColor: colores.relleno, borderBottomRightRadius: 6 },
  suya: { backgroundColor: colores.superficie2, borderBottomLeftRadius: 6 },
  fallida: { opacity: 0.6 },
  redactar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: espacios.sm,
    paddingHorizontal: espacios.md,
    backgroundColor: colores.superficie,
  },
  caja: {
    flex: 1,
    minHeight: 64,
    maxHeight: 160,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 16,
    borderRadius: 28,
    backgroundColor: colores.superficie2,
    ...tipografia.cuerpo,
    color: colores.tinta,
  },
  enviar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colores.relleno,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
