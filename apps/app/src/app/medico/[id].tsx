import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowRight, BadgeCheck, CalendarClock, CalendarPlus, CalendarX, ChevronDown, Clock, House, MapPin, Navigation, PencilLine, Share2, UserRoundX, WifiOff } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { BackHandler, Share, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { ConsultorioPerfil, PerfilMedico, Turno } from '@/api/cliente';
import { Entra, MarcaDibujada, Rueda } from '@/componentes/animado';
import { Aviso, Boton, Campo, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { BotonRedondo, OpcionGrande, Precio, Retrato, Volver } from '@/componentes/cristal';
import { Esqueleto, ListaEsqueleto } from '@/componentes/esqueleto';
import { DireccionDomicilioNativa } from '@/componentes/medico/direccion-domicilio';
import { MiniMapa } from '@/componentes/mini-mapa';
import { Tocable } from '@/componentes/tocable';
import { conPunto } from '@/datos/mis-citas';
import { porPartes } from '@/datos/pedir-logica';
import { type CitaCreada, useReservaMedico } from '@/datos/reserva-medico';
import { crearEstilos } from '@/tema/estilos';
import { CURVA, useMovimiento, vibrar } from '@/tema/movimiento';
import { ambar, bordeVidrio, colores, espacios, fondoActivo, fuentes, verde, sobreRelleno } from '@/tema/tokens';
import { abrirCalendario } from '@/util/calendario-externo';
import { codigoCita } from '@/util/codigo-cita';
import { claveDia, cuandoBreve, diaBreve, diaHablado, formatoFechaHora, horaCaracas, horaHablada } from '@/util/fechas';
import { precioDual } from '@/util/precio';
import { abrirRuta } from '@/util/ruta';

/** Ficha del profesional: quién es, dónde atiende y qué horas tiene. La cuenta se pide al confirmar. La web tiene la suya. */
export default function PerfilMedicoPantalla() {
  // `mc` y `hora` llegan al volver del acceso: la hora que la persona eligió antes de entrar.
  // `cambia` y `antes`, desde «Reprogramar»: la cita que se sustituye y su hora.
  const { id, mc, hora, cambia, antes } = useLocalSearchParams<{ id: string; mc?: string; hora?: string; cambia?: string; antes?: string }>();
  const r = useReservaMedico(id, mc, hora, cambia);
  const [conMotivo, setConMotivo] = useState(false);
  const { perfil, consultorio, turnos } = r;

  if (perfil.error) {
    const noExiste = /directorio|No encontramos/.test(perfil.error);
    return (
      <Pantalla>
        <Volver />
        <Aviso
          icono={noExiste ? UserRoundX : WifiOff}
          titulo={noExiste ? 'No encontramos este perfil' : 'No pudimos cargar sus horas'}
          texto={noExiste ? undefined : perfil.error}
          accion={noExiste ? <Boton titulo="Buscar a otro" onPress={() => router.replace('/pedir')} /> : <Boton titulo="Reintentar" variante="secundario" onPress={() => perfil.recargar()} />}
        />
      </Pantalla>
    );
  }
  if (r.reservandoSola) {
    return (
      <Pantalla>
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel="Confirmando tu cita" style={{ gap: espacios.lg, marginTop: 80 }}>
          <Texto variante="display" style={estilos.centro}>
            Confirmando tu cita…
          </Texto>
          <Esqueleto alto={180} />
        </View>
      </Pantalla>
    );
  }
  if (!perfil.datos) {
    return (
      <Pantalla>
        <Volver />
        <ListaEsqueleto filas={3} alto={170} />
      </Pantalla>
    );
  }
  const medico = perfil.datos;
  const actual = r.elegido ?? turnos?.[0] ?? null;

  if (r.hecha) {
    const lugar = r.aDomicilio
      ? `En tu casa: ${r.direcciones?.find((d) => d.id === r.direccionId)?.nombre ?? 'tu dirección'}`
      : [consultorio?.nombre, consultorio?.direccion].filter(Boolean).join('. ');
    return <Confirmada cambiada={!!cambia} cita={r.hecha} fin={turnos?.find((t) => t.inicio === r.hecha?.inicio)?.fin ?? null} medico={medico.nombre} lugar={lugar} consultorio={r.aDomicilio ? null : consultorio} />;
  }

  const flexible = actual?.tipo === 'flexible';
  const h = actual ? horaHablada(actual.inicio) : null;
  const varias = medico.consultorios.length > 1;

  return (
    <Pantalla
      pie={
        actual ? (
          <View style={{ gap: 10 }}>
            {r.horaPerdida || r.error ? (
              <Texto variante="cuerpo" color={colores.error} accessibilityRole="alert" style={estilos.centro}>
                {r.error ?? 'Esa hora ya no está libre. Elige otra.'}
              </Texto>
            ) : null}
            <Rueda clave={actual.inicio}>
              <Texto variante="encabezado" numberOfLines={1} adjustsFontSizeToFit style={[estilos.centro, { fontVariant: ['tabular-nums'] }]}>
                {`${cuandoBreve(actual.inicio)} · ${precioDual(consultorio?.precioUsd ?? null, null).usd}`}
              </Texto>
            </Rueda>
            <Boton
              titulo={r.fueraDeZona ? 'Elige otra dirección' : flexible ? 'Pedir esta hora' : cambia ? 'Confirmar cambio' : 'Confirmar cita'}
              icono={ArrowRight}
              cargando={r.enviando}
              desactivado={r.fueraDeZona}
              onPress={() => void r.reservarHora(actual)}
              style={{ minHeight: 66, borderRadius: 33, flexDirection: 'row-reverse' }}
              etiquetaAccesible={h ? `${cambia ? 'Confirmar cambio' : 'Confirmar cita'}, ${diaHablado(actual.inicio)} a las ${h.reloj} ${h.parte}` : undefined}
            />
          </View>
        ) : undefined
      }>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Volver />
        <BotonRedondo
          icono={Share2}
          etiqueta="Compartir"
          onPress={() => void Share.share({ message: `${medico.nombre}, en Sanu: https://sanuapp.com/medico/${medico.medicoId}` }).catch(() => undefined)}
        />
      </View>

      {cambia ? (
        <View style={estilos.casa}>
          <CalendarClock size={26} color={ambar.punto} strokeWidth={2.2} />
          <View style={{ flex: 1 }}>
            <Texto variante="cuerpoSm" color={ambar.texto}>
              Cambias tu cita del
            </Texto>
            <Texto variante="encabezado">{antes && !Number.isNaN(Date.parse(antes)) ? cuandoBreve(antes) : 'día anterior'}</Texto>
          </View>
        </View>
      ) : null}

      <Cabeza medico={medico} consultorio={consultorio} tasa={r.tasa} />

      <Seccion titulo="Dónde atiende">
        {varias ? (
          <View style={{ gap: 8 }}>
            {medico.consultorios.map((c) => (
              <OpcionGrande
                key={c.medicoConsultorioId}
                icono={c.modalidad === 'domicilio' ? House : MapPin}
                titulo={c.modalidad === 'domicilio' ? 'A domicilio' : c.nombre}
                detalle={[c.ciudad, precioDual(c.precioUsd, null).usd].filter(Boolean).join(' · ')}
                elegida={c.medicoConsultorioId === r.mcId}
                onPress={() => r.elegirConsultorio(c.medicoConsultorioId)}
              />
            ))}
          </View>
        ) : null}
        {consultorio && !r.aDomicilio ? (
          <View style={estilos.sede}>
            <MiniMapa lat={consultorio.lat} lng={consultorio.lng} />
            <View style={{ padding: 18, gap: 12 }}>
              <View>
                <Texto variante="encabezado">{consultorio.nombre}</Texto>
                <Texto variante="cuerpoSm" color={colores.tenue}>
                  {consultorio.direccion}
                </Texto>
              </View>
              <Boton titulo="Cómo llegar" icono={Navigation} variante="utilidad" compacto onPress={() => abrirRuta(consultorio.lat, consultorio.lng)} />
            </View>
          </View>
        ) : null}
        {r.aDomicilio ? (
          <>
            {varias ? null : (
              <View style={estilos.casa}>
                <House size={26} color={ambar.punto} strokeWidth={2.2} />
                <Texto variante="encabezado">Va a tu casa</Texto>
              </View>
            )}
            <DireccionDomicilioNativa
              conSesion={!!r.token}
              direcciones={r.direcciones}
              errorCarga={r.errorDirecciones}
              onReintentar={r.reintentarDirecciones}
              elegida={r.direccionId}
              onElegir={r.elegirDireccion}
              onAgregar={r.agregarDireccion}
              zona={consultorio}
              ciudad={consultorio?.ciudad ?? null}
            />
          </>
        ) : null}
      </Seccion>

      <Seccion titulo="Elige tu horario" detalle={actual ? `Hora de Caracas · ${flexible ? 'La confirma el profesional' : 'Confirmación al instante'}` : undefined}>
        {r.errorHoras ? (
          <Aviso icono={WifiOff} titulo="No pudimos cargar las horas" texto={r.errorHoras} accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void r.cargarHoras()} />} />
        ) : turnos === null ? (
          <ListaEsqueleto filas={3} alto={64} />
        ) : !actual ? (
          <Aviso icono={CalendarX} titulo="No tiene horas libres" accion={<Boton titulo="Buscar a otro" onPress={() => router.replace('/pedir')} />} />
        ) : (
          <Horario dias={r.dias} actual={actual} onDia={r.elegirDia} onHora={r.elegirHora} />
        )}
      </Seccion>

      {actual ? (
        conMotivo || r.motivo ? (
          <Campo etiqueta="¿Por qué vas? (opcional)" value={r.motivo} onChangeText={r.setMotivo} maxLength={500} multiline />
        ) : (
          <Boton titulo="Contarle por qué voy" icono={PencilLine} variante="secundario" compacto onPress={() => setConMotivo(true)} />
        )
      ) : null}
    </Pantalla>
  );
}

function Seccion({ titulo, detalle, children }: { titulo: string; detalle?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12, marginTop: 8 }}>
      <View>
        <Texto variante="subtitulo" accessibilityRole="header">
          {titulo}
        </Texto>
        {detalle ? (
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {detalle}
          </Texto>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Cabeza({ medico, consultorio, tasa }: { medico: PerfilMedico; consultorio: ConsultorioPerfil | null; tasa: ReturnType<typeof useReservaMedico>['tasa'] }) {
  return (
    <Tarjeta style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Retrato nombre={medico.nombre} fotoUrl={medico.fotoUrl} tamano={76} />
        <View style={{ flex: 1 }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {medico.nombre}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {medico.especialidades.join(', ') || medico.profesion}
          </Texto>
        </View>
      </View>
      <View style={estilos.verificado}>
        <BadgeCheck size={20} color={verde.texto} strokeWidth={2.2} />
        <Texto variante="cuerpoSm" color={verde.texto} style={{ fontFamily: fuentes.semi }}>
          {medico.profesionSlug === 'medicina' ? 'MPPS verificado' : 'Verificado'}
        </Texto>
      </View>
      {consultorio ? <Precio usd={consultorio.precioUsd} tasa={tasa} /> : null}
      {medico.presentacion ? <Texto variante="cuerpo">{medico.presentacion}</Texto> : null}
    </Tarjeta>
  );
}

const DIAS_A_LA_VISTA = 8;

function Horario({ dias, actual, onDia, onHora }: { dias: [string, Turno[]][]; actual: Turno; onDia: (k: string) => void; onHora: (t: Turno) => void }) {
  const elegido = claveDia(actual.inicio);
  const [todos, setTodos] = useState(false);
  // Dos filas de días; el elegido se ve siempre.
  const aLaVista = todos || dias.findIndex(([k]) => k === elegido) >= DIAS_A_LA_VISTA ? dias : dias.slice(0, DIAS_A_LA_VISTA);
  const delDia = dias.find(([k]) => k === elegido)?.[1] ?? [];
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {aLaVista.map(([k, lista]) => {
          const puesto = k === elegido;
          const [arriba, abajo] = diaBreve(lista[0].inicio).split(' ');
          const color = puesto ? sobreRelleno : colores.tinta;
          return (
            <Tocable
                  vibra="seleccion"
                  escala={0.96}
              key={k}
              onPress={() => {
                onDia(k);
                onHora(lista[0]);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: puesto }}
              accessibilityLabel={`${diaHablado(lista[0].inicio)}, ${lista.length === 1 ? '1 hora libre' : `${lista.length} horas libres`}`}
              style={[estilos.dia, puesto && estilos.puesto]}>
              <Texto variante={abajo ? 'cuerpoSm' : 'cuerpo'} color={color} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fuentes.semi }}>
                {arriba}
              </Texto>
              {abajo ? (
                <Texto variante="subtitulo" color={color}>
                  {abajo}
                </Texto>
              ) : null}
            </Tocable>
          );
        })}
      </View>
      {aLaVista.length < dias.length ? <Boton titulo="Más días" icono={ChevronDown} variante="secundario" compacto style={{ flexDirection: 'row-reverse' }} onPress={() => setTodos(true)} /> : null}
      {porPartes(delDia, horaCaracas).map((g) => (
        <View key={g.parte} style={{ gap: 8 }}>
          <Texto variante="cuerpo" color={colores.tenue}>
            {g.parte}
          </Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {g.turnos.map((t) => {
              const puesto = t.inicio === actual.inicio;
              const { reloj, parte } = horaHablada(t.inicio);
              return (
                <Tocable
                  vibra="seleccion"
                  escala={0.96}
                  key={t.inicio}
                  onPress={() => onHora(t)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: puesto }}
                  accessibilityLabel={`${reloj} ${parte}`}
                  style={[estilos.hora, puesto && estilos.puesto]}>
                  <Texto variante="encabezado" color={puesto ? sobreRelleno : colores.tinta}>
                    {reloj}
                  </Texto>
                </Tocable>
              );
            })}
          </View>
        </View>
      ))}
    </>
  );
}

const alInicio = () => {
  router.dismissTo('/inicio');
  return true;
};

function Confirmada({ cita, cambiada, fin, medico, lugar, consultorio }: { cita: CitaCreada; cambiada: boolean; fin: string | null; medico: string; lugar: string; consultorio: ConsultorioPerfil | null }) {
  const lista = cita.estado === 'confirmada';
  const h = horaHablada(cita.inicio);
  // Ya está hecha: «atrás» no vuelve a las horas.
  useFocusEffect(
    useCallback(() => {
      const s = BackHandler.addEventListener('hardwareBackPress', alInicio);
      return () => s.remove();
    }, []),
  );
  return (
    <Pantalla
      pie={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Boton titulo="Mis citas" variante="secundario" style={{ flex: 1 }} onPress={() => router.dismissTo('/citas')} />
          <Boton titulo="Inicio" variante="secundario" style={{ flex: 1 }} onPress={alInicio} />
        </View>
      }>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Sello lista={lista} />
        <Texto variante="display" accessibilityRole="header" accessibilityLiveRegion="assertive" style={estilos.centro}>
          {lista ? (cambiada ? 'Cita cambiada' : 'Cita confirmada') : 'Solicitud enviada'}
        </Texto>
        <Texto variante="encabezado" color={colores.tenue}>
          {codigoCita(cita.id)}
        </Texto>
        {!lista && cita.venceEn ? (
          <Texto variante="cuerpo" color={ambar.texto} style={estilos.centro}>
            {conPunto(`Te responderá antes del ${formatoFechaHora(cita.venceEn)}`)}
          </Texto>
        ) : null}
      </View>
      <Tarjeta style={{ gap: 4 }}>
        <Entra orden={3}>
          <Texto variante="titulo">{diaHablado(cita.inicio)}</Texto>
        </Entra>
        <Entra orden={4}>
          <Texto variante="subtitulo">
            {h.reloj} {h.parte}
          </Texto>
        </Entra>
        <Entra orden={5} style={{ marginTop: 12 }}>
          <Texto variante="encabezado">{medico}</Texto>
        </Entra>
        <Entra orden={6}>
          <Texto variante="cuerpo" color={colores.tenue}>
            {lugar}
          </Texto>
        </Entra>
      </Tarjeta>
      {consultorio ? <Boton titulo="Cómo llegar" icono={Navigation} variante="utilidad" onPress={() => abrirRuta(consultorio.lat, consultorio.lng)} /> : null}
      {lista && fin ? (
        <Boton titulo="Añadir al calendario" icono={CalendarPlus} variante="secundario" onPress={() => abrirCalendario({ titulo: `Cita con ${medico}`, inicio: cita.inicio, fin, lugar })} />
      ) : null}
    </Pantalla>
  );
}

/** El visto verde con su aura; crece una vez al aparecer. */
function Sello({ lista }: { lista: boolean }) {
  const { quieto } = useMovimiento();
  const s = useSharedValue(quieto ? 1 : 0.94);
  useEffect(() => {
    s.set(withTiming(1, { duration: 240, easing: CURVA }));
    vibrar('exito');
  }, [s]);
  const crece = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  const color = lista ? verde.punto : ambar.punto;
  return (
    <Animated.View style={[estilos.aura, crece]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[StyleSheet.absoluteFill, { borderRadius: 74, backgroundColor: color, opacity: 0.12 }]} />
      <View style={[estilos.aura2, { backgroundColor: color, opacity: 0.2 }]} />
      <View style={[estilos.visto, { backgroundColor: color }]}>
        {lista ? <MarcaDibujada tamano={52} color="#FFFFFF" /> : <Clock size={44} color="#FFFFFF" strokeWidth={3} />}
      </View>
    </Animated.View>
  );
}

const estilos = crearEstilos(() => ({
  centro: { textAlign: 'center' },
  puesto: { backgroundColor: fondoActivo, borderColor: fondoActivo },
  dia: {
    width: '23%',
    minHeight: 72,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  hora: {
    width: '31%',
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  sede: { borderRadius: 24, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie, overflow: 'hidden' },
  casa: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderRadius: 24, borderWidth: 1, borderColor: ambar.borde, backgroundColor: ambar.fondo },
  verificado: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: verde.fondo },
  aura: { width: 148, height: 148, alignItems: 'center', justifyContent: 'center' },
  aura2: { position: 'absolute', width: 116, height: 116, borderRadius: 58 },
  visto: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
}));
