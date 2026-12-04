import { useFocusEffect } from 'expo-router';
import { CalendarX, ChevronLeft, ChevronRight, WifiOff } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAccionCita } from '@/api/acciones';
import { type CitaMedico, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { SoloMedicos, TarjetaCitaMedico } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { colores, espacios, radios, TOQUE_MINIMO } from '@/tema/tokens';
import { claveDia } from '@/util/fechas';

/** Agenda del médico (8.3): vista del día o de la semana, filtrable por consultorio. */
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

type Modo = 'dia' | 'semana';

const fechaLarga = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const fechaCorta = new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', day: 'numeric', month: 'short' });

/** Mediodía en Caracas de una fecha AAAA-MM-DD: así el día nunca se corre por la zona horaria. */
const mediodia = (dia: string) => new Date(`${dia}T12:00:00-04:00`);
const sumarDias = (dia: string, n: number) => claveDia(new Date(mediodia(dia).getTime() + n * 86_400_000).toISOString());
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hoy = () => claveDia(new Date().toISOString());

function VistaAgenda({ token }: { token: string }) {
  const [modo, setModo] = useState<Modo>('dia');
  const [desde, setDesde] = useState(hoy);
  const [consultorio, setConsultorio] = useState<string | null>(null);
  const [citas, setCitas] = useState<CitaMedico[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dias = modo === 'dia' ? 1 : 7;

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

  const accion = useAccionCita(token, cargar);

  /** Hora y consultorio en los que la cita ocupa la agenda (la propuesta, si hay un cambio pendiente). */
  const ocupa = (c: CitaMedico) => ({
    inicio: c.estado === 'cambio_propuesto' && c.inicioPropuesto ? c.inicioPropuesto : c.inicio,
    consultorio: c.estado === 'cambio_propuesto' && c.consultorioPropuesto ? c.consultorioPropuesto : c.consultorioNombre,
  });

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
      ? mayuscula(fechaLarga.format(mediodia(desde)))
      : `${fechaCorta.format(mediodia(desde))} – ${fechaCorta.format(mediodia(sumarDias(desde, 6)))}`;
  const esHoy = desde === hoy();

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Agenda
      </Texto>

      <View style={estilos.fila}>
        {(['dia', 'semana'] as const).map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityState={{ selected: modo === m }}
            accessibilityLabel={m === 'dia' ? 'Vista del día' : 'Vista de la semana'}
            onPress={() => setModo(m)}
            style={[estilos.chip, modo === m && estilos.activo]}>
            <Texto variante="encabezado" color={modo === m ? colores.sobreTinta : colores.tinta}>
              {m === 'dia' ? 'Día' : 'Semana'}
            </Texto>
          </Pressable>
        ))}
        {!esHoy ? <Boton titulo="Hoy" variante="secundario" compacto onPress={() => setDesde(hoy())} /> : null}
      </View>

      <View style={[estilos.fila, { justifyContent: 'space-between' }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={modo === 'dia' ? 'Día anterior' : 'Semana anterior'}
          onPress={() => setDesde((d) => sumarDias(d, -dias))}
          style={estilos.flecha}>
          <ChevronLeft size={22} color={colores.tinta} strokeWidth={2} />
        </Pressable>
        <Texto variante="subtitulo" style={{ flex: 1, textAlign: 'center' }} accessibilityLiveRegion="polite">
          {titulo}
        </Texto>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={modo === 'dia' ? 'Día siguiente' : 'Semana siguiente'}
          onPress={() => setDesde((d) => sumarDias(d, dias))}
          style={estilos.flecha}>
          <ChevronRight size={22} color={colores.tinta} strokeWidth={2} />
        </Pressable>
      </View>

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
                <Texto variante="cuerpoSm" color={activo ? colores.sobreTinta : colores.tinta}>
                  {co ?? 'Todos los consultorios'}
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
          <Aviso icono={CalendarX} titulo="Día libre" texto="No tienes citas este día." />
        ) : (
          visibles.map((c) => <TarjetaCitaMedico key={c.id} cita={c} token={token} accion={accion} soloHora />)
        )
      ) : (
        porDia.map(([dia, lista]) => (
          <View key={dia} style={{ gap: espacios.sm }}>
            <Texto variante="encabezado" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
              {mayuscula(fechaLarga.format(mediodia(dia)))}
            </Texto>
            {lista.length === 0 ? (
              <Texto variante="cuerpoSm" color={colores.tenue}>
                Día libre.
              </Texto>
            ) : (
              lista.map((c) => <TarjetaCitaMedico key={c.id} cita={c} token={token} accion={accion} soloHora />)
            )}
          </View>
        ))
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacios.sm },
  chip: {
    minHeight: TOQUE_MINIMO - 4,
    paddingHorizontal: 16,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activo: { backgroundColor: colores.tinta, borderColor: colores.tinta },
  flecha: {
    width: TOQUE_MINIMO,
    height: TOQUE_MINIMO,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
