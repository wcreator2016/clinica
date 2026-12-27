import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CalendarCheck2, CalendarClock, CalendarX, ChevronLeft, ChevronRight, WifiOff } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAccionCita } from '@/api/acciones';
import { type CitaMedico, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { Pestanas } from '@/componentes/app';
import { SoloMedicos, TarjetaCitaMedico } from '@/componentes/medico/cita-medico';
import { EstadoCuentaMovil } from '@/componentes/medico/estado-cuenta';
import { InvitacionesSedeMovil } from '@/componentes/medico/invitaciones';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { useCitasEnEspera } from '@/datos/solicitudes';
import { crearEstilos } from '@/tema/estilos';
import { fondoActivo, colores, espacios, radios, sobreRelleno } from '@/tema/tokens';
import { claveDia } from '@/util/fechas';

/**
 * Agenda del médico (8.3): vista del día o de la semana, filtrable por consultorio, y «En espera»:
 * lo que aguarda una respuesta, sea del día que sea. Con `?ver=espera` se abre en esa vista.
 */
export default function Agenda() {
  return (
    <RequiereSesion titulo="Agenda">
      {(token) => (
        <SoloMedicos titulo="Agenda">
          <VistaAgenda token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

type Modo = 'dia' | 'semana' | 'espera';

const fechaLarga = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const fechaMedia = new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', weekday: 'long', day: 'numeric', month: 'short' });
const fechaCorta = new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', day: 'numeric', month: 'short' });

/** Mediodía en Caracas de una fecha AAAA-MM-DD: así el día nunca se corre por la zona horaria. */
const mediodia = (dia: string) => new Date(`${dia}T12:00:00-04:00`);
const sumarDias = (dia: string, n: number) => claveDia(new Date(mediodia(dia).getTime() + n * 86_400_000).toISOString());
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hoy = () => claveDia(new Date().toISOString());

function VistaAgenda({ token }: { token: string }) {
  // `t` marca cada llegada: un aviso abre «En espera» aunque la Agenda ya estuviera abierta.
  const { ver, t } = useLocalSearchParams<{ ver?: string; t?: string }>();
  const [modo, setModo] = useState<Modo>(ver === 'espera' ? 'espera' : 'dia');
  const llegada = `${ver ?? ''}|${t ?? ''}`;
  const [atendida, setAtendida] = useState(llegada);
  if (llegada !== atendida) {
    setAtendida(llegada);
    if (ver === 'espera') setModo('espera');
  }
  const [desde, setDesde] = useState(hoy);
  const [consultorio, setConsultorio] = useState<string | null>(null);
  const [citas, setCitas] = useState<CitaMedico[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dias = modo === 'semana' ? 7 : 1;

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setCitas(await pedir<CitaMedico[]>(`/medico/agenda?desde=${desde}&dias=${dias}`, { token }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tu agenda.');
    }
  }, [token, desde, dias]);

  useFocusEffect(
    useCallback(() => {
      setCitas(null);
      void cargar();
    }, [cargar]),
  );

  const espera = useCitasEnEspera(token);
  const recargarEspera = espera.cargar;
  // Tras responder o cambiar una cita, se ponen al día la agenda y la lista de espera.
  const recargar = useCallback(async () => {
    await Promise.all([cargar(), recargarEspera()]);
  }, [cargar, recargarEspera]);
  const accion = useAccionCita(token, recargar);

  /** Hora y consultorio en los que la cita ocupa la agenda: la propuesta solo si la cita no conserva la suya. */
  const ocupa = (c: CitaMedico) => {
    const movida = c.estado === 'cambio_propuesto' && !c.conservaHora;
    return {
      inicio: movida && c.inicioPropuesto ? c.inicioPropuesto : c.inicio,
      consultorio: movida && c.consultorioPropuesto ? c.consultorioPropuesto : c.consultorioNombre,
    };
  };

  const consultorios = useMemo(() => [...new Set((citas ?? []).map((c) => ocupa(c).consultorio))].sort(), [citas]);
  // Si el consultorio elegido ya no tiene citas en estas fechas, se vuelve a «Todos».
  const filtro = consultorio && consultorios.includes(consultorio) ? consultorio : null;
  const visibles = (citas ?? []).filter((c) => !filtro || ocupa(c).consultorio === filtro);
  const porDia = useMemo(() => {
    const mapa = new Map<string, CitaMedico[]>();
    for (let i = 0; i < dias; i++) mapa.set(sumarDias(desde, i), []);
    for (const c of visibles) mapa.get(claveDia(ocupa(c).inicio))?.push(c);
    return [...mapa.entries()];
  }, [visibles, desde, dias]);

  const titulo =
    modo === 'dia'
      ? mayuscula(fechaMedia.format(mediodia(desde)))
      : `${fechaCorta.format(mediodia(desde))} – ${fechaCorta.format(mediodia(sumarDias(desde, 6)))}`;
  const esHoy = desde === hoy();

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: espacios.sm }}>
        <Texto variante="display" accessibilityRole="header">
          Agenda
        </Texto>
        <Boton titulo="Horarios" icono={CalendarClock} variante="secundario" compacto onPress={() => router.push('/horarios')} />
      </View>
      <EstadoCuentaMovil token={token} />
      <InvitacionesSedeMovil token={token} />

      <Pestanas
        opciones={[
          { id: 'dia', texto: 'Día', etiqueta: 'Vista del día' },
          { id: 'semana', texto: 'Semana', etiqueta: 'Vista de la semana' },
          { id: 'espera', texto: 'En espera', cuenta: espera.total, etiqueta: `En espera: ${espera.total}` },
        ]}
        activa={modo}
        onCambio={setModo}
      />

      {modo === 'espera' ? (
        <EnEspera
          cargado={espera.cargado}
          pendientes={espera.pendientes}
          enEspera={espera.enEspera}
          tarjeta={(c) => <TarjetaCitaMedico key={c.id} cita={c} token={token} accion={accion} />}
        />
      ) : (
        <>
          <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={modo === 'dia' ? 'Día anterior' : 'Semana anterior'}
              onPress={() => setDesde((d) => sumarDias(d, -dias))}
              style={estilos.flecha}>
              <ChevronLeft size={34} color={colores.tinta} strokeWidth={2} />
            </Pressable>
            <Texto variante="subtitulo" style={{ flex: 1, textAlign: 'center' }} accessibilityLiveRegion="polite">
              {titulo}
            </Texto>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={modo === 'dia' ? 'Día siguiente' : 'Semana siguiente'}
              onPress={() => setDesde((d) => sumarDias(d, dias))}
              style={estilos.flecha}>
              <ChevronRight size={34} color={colores.tinta} strokeWidth={2} />
            </Pressable>
          </View>
          {esHoy ? null : <Boton titulo="Volver a hoy" variante="secundario" compacto onPress={() => setDesde(hoy())} />}

          {consultorios.length > 1 ? (
            <View style={[estilos.fila, { flexWrap: 'wrap' }]}>
              {[null, ...consultorios].map((co) => {
                const activo = filtro === co;
                return (
                  <Pressable
                    key={co ?? 'todos'}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activo }}
                    accessibilityLabel={co ?? 'Todos los consultorios'}
                    onPress={() => setConsultorio(co)}
                    style={[estilos.chip, activo && estilos.activo]}>
                    <Texto variante="cuerpo" color={activo ? sobreRelleno : colores.tinta}>
                      {co ?? 'Todos'}
                    </Texto>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {error ? (
            <Aviso
              icono={WifiOff}
              titulo="No pudimos cargar tu agenda"
              texto={error}
              accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
            />
          ) : citas === null ? (
            <Cargando />
          ) : modo === 'dia' ? (
            visibles.length === 0 ? (
              <Aviso icono={CalendarX} titulo="Día libre" />
            ) : (
              visibles.map((c) => <TarjetaCitaMedico key={c.id} cita={c} token={token} accion={accion} soloHora />)
            )
          ) : (
            porDia.map(([dia, lista]) => (
              <View key={dia} style={{ gap: espacios.sm }}>
                <Texto variante="encabezado" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
                  {mayuscula(fechaLarga.format(mediodia(dia)))}
                  {lista.length === 0 ? (
                    <Texto variante="cuerpo" color={colores.tenue}>
                      {'  Libre'}
                    </Texto>
                  ) : null}
                </Texto>
                {lista.length === 0 ? null : (
                  lista.map((c) => <TarjetaCitaMedico key={c.id} cita={c} token={token} accion={accion} soloHora />)
                )}
              </View>
            ))
          )}
        </>
      )}
    </Pantalla>
  );
}

/** Lo que espera respuesta: primero lo que le toca al médico, luego lo que le toca al paciente. */
function EnEspera({
  cargado,
  pendientes,
  enEspera,
  tarjeta,
}: {
  cargado: boolean;
  pendientes: CitaMedico[];
  enEspera: CitaMedico[];
  tarjeta: (c: CitaMedico) => React.ReactNode;
}) {
  if (!cargado) return <Cargando />;
  if (pendientes.length + enEspera.length === 0) {
    return (
      <Aviso
        icono={CalendarCheck2}
        titulo="Todo al día"
      />
    );
  }
  return (
    <>
      {pendientes.length > 0 ? (
        <View style={{ gap: espacios.sm }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            Por responder
          </Texto>
          {pendientes.map(tarjeta)}
        </View>
      ) : null}
      {enEspera.length > 0 ? (
        <View style={{ gap: espacios.sm }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            Esperando al paciente
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            Si no acepta, la cita sigue en su hora.
          </Texto>
          {enEspera.map(tarjeta)}
        </View>
      ) : null}
    </>
  );
}

const estilos = crearEstilos(() => ({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacios.sm },
  chip: {
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: radios.completo,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activo: { backgroundColor: fondoActivo },
  flecha: {
    width: 64,
    height: 64,
    borderRadius: radios.completo,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
