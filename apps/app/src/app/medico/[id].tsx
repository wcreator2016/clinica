import { router, useLocalSearchParams } from 'expo-router';
import { CalendarX, ChevronLeft, CircleCheck, Clock, WifiOff, Zap } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ErrorApi, nuevaClave, pedir, type Turno } from '@/api/cliente';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { Iniciales } from '@/componentes/tarjeta-medico';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios } from '@/tema/tokens';
import { claveDia, formatoDiaMes, formatoDiaSemana, formatoFechaHora, formatoHora } from '@/util/fechas';

interface CitaCreada {
  id: string;
  estado: 'confirmada' | 'pendiente';
  inicio: string;
  venceEn: string | null;
}

export default function ElegirHora() {
  const params = useLocalSearchParams<{ id: string; nombre?: string; consultorio?: string; especialidades?: string }>();
  const { token } = useSesion();
  const [turnos, setTurnos] = useState<Turno[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const [elegido, setElegido] = useState<Turno | null>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecha, setHecha] = useState<CitaCreada | null>(null);
  // Una clave por intento de reserva: si se reintenta por mala conexión, no se duplica.
  const [clave, setClave] = useState(nuevaClave);

  const cargar = useCallback(async () => {
    setErrorCarga(null);
    try {
      const lista = await pedir<Turno[]>(`/consultorios-medico/${params.id}/disponibilidad?dias=14`);
      setTurnos(lista);
      setDia((actual) => actual ?? (lista[0] ? claveDia(lista[0].inicio) : null));
    } catch (e) {
      setErrorCarga(e instanceof ErrorApi ? e.message : 'No pudimos cargar las horas.');
    }
  }, [params.id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const dias = useMemo(() => {
    const mapa = new Map<string, Turno[]>();
    for (const t of turnos ?? []) {
      const k = claveDia(t.inicio);
      mapa.set(k, [...(mapa.get(k) ?? []), t]);
    }
    return [...mapa.entries()];
  }, [turnos]);

  const delDia = dias.find(([k]) => k === dia)?.[1] ?? [];

  const elegir = (t: Turno) => {
    setElegido(t);
    setError(null);
    setClave(nuevaClave());
  };

  const reservar = async () => {
    if (!elegido) return;
    if (!token) {
      router.push('/perfil');
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const cita = await pedir<CitaCreada>('/citas', {
        metodo: 'POST',
        token,
        clave,
        cuerpo: { medicoConsultorioId: params.id, inicio: elegido.inicio, motivoConsulta: motivo.trim() || undefined },
      });
      setHecha(cita);
    } catch (e) {
      const mensaje = e instanceof ErrorApi ? e.message : 'No pudimos reservar. Inténtalo de nuevo.';
      setError(mensaje);
      if (e instanceof ErrorApi && e.codigo === 'turno_ocupado') {
        setElegido(null);
        void cargar();
      }
    } finally {
      setEnviando(false);
    }
  };

  if (hecha) {
    return (
      <Pantalla>
        <Aviso
          icono={hecha.estado === 'confirmada' ? CircleCheck : Clock}
          titulo={hecha.estado === 'confirmada' ? 'Tu cita está confirmada' : 'Solicitud enviada'}
          texto={
            hecha.estado === 'confirmada'
              ? `${formatoFechaHora(hecha.inicio)} con ${params.nombre ?? 'tu médico'}.`
              : `El médico confirmará antes del ${formatoFechaHora(hecha.venceEn as string)}. Te avisaremos en la bandeja.`
          }
          accion={
            <View style={{ gap: espacios.sm, alignSelf: 'stretch', marginTop: espacios.md }}>
              <Boton titulo="Ver mis citas" onPress={() => router.replace('/citas')} />
              <Boton titulo="Volver al inicio" variante="secundario" onPress={() => router.replace('/')} />
            </View>
          }
        />
      </Pantalla>
    );
  }

  return (
    <Pantalla
      pie={
        <View style={{ gap: espacios.sm, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          {elegido ? (
            <View style={estilos.resumen}>
              {elegido.tipo === 'automatica' ? (
                <Zap size={16} color={colores.aguaTexto} strokeWidth={2} />
              ) : (
                <Clock size={16} color={colores.aguaTexto} strokeWidth={2} />
              )}
              <Texto variante="cuerpoSm" color={colores.tenue}>
                {formatoFechaHora(elegido.inicio)} ·{' '}
                {elegido.tipo === 'automatica' ? 'se confirma al instante' : 'la confirma el médico'}
              </Texto>
            </View>
          ) : null}
          {error ? (
            <Texto variante="cuerpoSm" color={colores.error} accessibilityLiveRegion="polite">
              {error}
            </Texto>
          ) : null}
          <Boton
            titulo={!token ? 'Inicia sesión para reservar' : elegido?.tipo === 'flexible' ? 'Solicitar cita' : 'Reservar cita'}
            onPress={reservar}
            cargando={enviando}
            desactivado={!elegido}
          />
        </View>
      }>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityRole="button"
        accessibilityLabel="Volver"
        style={estilos.volver}>
        <ChevronLeft size={22} color={colores.tinta} strokeWidth={2} />
      </Pressable>

      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Iniciales nombre={params.nombre ?? '?'} id={params.id} tamano={64} />
        <View style={{ flex: 1 }}>
          <Texto variante="titulo" accessibilityRole="header">
            {params.nombre ?? 'Médico'}
          </Texto>
          {params.especialidades ? (
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {params.especialidades}
            </Texto>
          ) : null}
          {params.consultorio ? (
            <Texto variante="cuerpoSm" color={colores.tenue}>
              {params.consultorio}
            </Texto>
          ) : null}
        </View>
      </View>

      {errorCarga ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar las horas"
          texto={errorCarga}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : turnos === null ? (
        <Cargando />
      ) : turnos.length === 0 ? (
        <Aviso
          icono={CalendarX}
          titulo="Sin horas disponibles"
          texto="Este médico no tiene horas libres en las próximas dos semanas."
        />
      ) : (
        <>
          <View style={estilos.fila}>
            <Texto variante="encabezado">Elige el día</Texto>
            <Texto variante="cuerpoSm" color={colores.tenue}>
              Hora de Caracas
            </Texto>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: espacios.sm }}>
            {dias.map(([k, lista]) => {
              const activo = k === dia;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    setDia(k);
                    setElegido(null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  accessibilityLabel={`${formatoDiaSemana(lista[0].inicio)} ${formatoDiaMes(lista[0].inicio)}, ${lista.length} horas`}
                  style={[estilos.dia, activo && estilos.diaActivo]}>
                  <Texto variante="cuerpoSm" color={activo ? '#C9CDD8' : colores.tenue}>
                    {formatoDiaSemana(lista[0].inicio)}
                  </Texto>
                  <Texto variante="subtitulo" color={activo ? colores.sobreTinta : colores.tinta}>
                    {formatoDiaMes(lista[0].inicio)}
                  </Texto>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={estilos.leyenda}>
            <View style={estilos.leyendaItem}>
              <Zap size={16} color={colores.tenue} strokeWidth={1.9} />
              <Texto variante="cuerpoSm" color={colores.tenue}>
                Se confirma al instante
              </Texto>
            </View>
            <View style={estilos.leyendaItem}>
              <Clock size={16} color={colores.tenue} strokeWidth={1.9} />
              <Texto variante="cuerpoSm" color={colores.tenue}>
                La confirma el médico
              </Texto>
            </View>
          </View>

          <View style={estilos.horas}>
            {delDia.map((t) => {
              const activo = elegido?.inicio === t.inicio;
              const Icono = t.tipo === 'automatica' ? Zap : Clock;
              return (
                <Pressable
                  key={t.inicio}
                  onPress={() => elegir(t)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  accessibilityLabel={`${formatoHora(t.inicio)}, ${t.tipo === 'automatica' ? 'se confirma al instante' : 'la confirma el médico'}`}
                  style={[estilos.hora, activo && estilos.horaActiva]}>
                  <Icono size={15} color={activo ? colores.tinta : colores.tenue} strokeWidth={2} />
                  <Texto variante="encabezado" style={{ fontSize: 15.5 }}>
                    {formatoHora(t.inicio)}
                  </Texto>
                </Pressable>
              );
            })}
          </View>

          <Tarjeta style={{ padding: espacios.md }}>
            <Campo
              etiqueta="Motivo de la consulta (opcional)"
              placeholder="Cuéntale brevemente al médico"
              value={motivo}
              onChangeText={setMotivo}
              maxLength={500}
              multiline
            />
          </Tarjeta>
        </>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  volver: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  dia: {
    width: 76,
    minHeight: 72,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diaActivo: { backgroundColor: colores.tinta, borderColor: colores.tinta },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', gap: espacios.md },
  leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  horas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacios.sm },
  hora: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  horaActiva: { backgroundColor: colores.agua, borderColor: colores.tinta, borderWidth: 1.5 },
  resumen: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
