import { Minus, Plus, Trash2, Zap } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Boton, Tarjeta, Texto } from '@/componentes/base';
import { type ConsultorioHorario, type DatosBloque, DURACIONES, horaLegible, minutosBloque, NOMBRE_DIA, SEMANA, type useHorarios } from '@/datos/horarios';
import { conPunto } from '@/datos/mis-citas';
import { colores, espacios, fuentes, radios } from '@/tema/tokens';

type Edicion = (DatosBloque & { id: string | null }) | null;
const PASO = 15;
const aMinutos = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const aHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * La semana típica del médico en el teléfono: por consultorio, los bloques de cada día. Se añaden, se
 * cambian y se quitan; los días sueltos del calendario se ajustan en la web.
 */
export function PlantillaSemanalMovil({ consultorios, datos }: { consultorios: ConsultorioHorario[]; datos: ReturnType<typeof useHorarios> }) {
  const [elegido, setElegido] = useState(consultorios[0].medicoConsultorioId);
  const [edicion, setEdicion] = useState<Edicion>(null);
  const actual = consultorios.find((c) => c.medicoConsultorioId === elegido) ?? consultorios[0];

  const nuevo = (dia: number) =>
    setEdicion({ id: null, medicoConsultorioId: actual.medicoConsultorioId, diaSemana: dia, inicio: '08:00', fin: '12:00', duracionMinutos: 30, tipo: 'automatica' });

  return (
    <View style={{ gap: espacios.sm }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <Zap size={15} color={colores.tinta2} strokeWidth={2.2} style={{ marginTop: 2 }} />
        <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
          Tus pacientes reservan en estas horas y la cita queda confirmada al instante.
        </Texto>
      </View>

      {consultorios.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="tablist">
          {consultorios.map((c) => {
            const activo = c.medicoConsultorioId === actual.medicoConsultorioId;
            return (
              <Pressable
                key={c.medicoConsultorioId}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                onPress={() => {
                  setElegido(c.medicoConsultorioId);
                  setEdicion(null);
                }}
                style={[estiloFicha, activo && estiloFichaActiva]}>
                <Texto variante="cuerpoSm" color={activo ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi }}>
                  {c.nombre}
                  {c.activo ? '' : ' · pausado'}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Tarjeta style={{ paddingVertical: 4 }}>
        {SEMANA.map((dia, i) => {
          const bloques = actual.bloques.filter((b) => b.diaSemana === dia).sort((a, b) => a.inicio.localeCompare(b.inicio));
          const editandoAqui = edicion?.diaSemana === dia && edicion.medicoConsultorioId === actual.medicoConsultorioId;
          return (
            <View key={dia} style={{ paddingVertical: 12, gap: 8, borderTopWidth: i === 0 ? 0 : 1, borderColor: colores.linea }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Texto variante="encabezado" style={{ fontSize: 16, width: 92 }}>
                  {NOMBRE_DIA[dia]}
                </Texto>
                <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {bloques.length === 0 ? (
                    <Texto variante="cuerpoSm" color={colores.tenue}>
                      Sin consulta
                    </Texto>
                  ) : (
                    bloques.map((b) => (
                      <Pressable
                        key={b.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${NOMBRE_DIA[dia]} de ${horaLegible(b.inicio)} a ${horaLegible(b.fin)}, citas de ${b.duracionMinutos} minutos. Editar`}
                        onPress={() => setEdicion({ ...b, medicoConsultorioId: actual.medicoConsultorioId })}
                        style={({ pressed }) => ({
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          minHeight: 44,
                          justifyContent: 'center',
                          borderRadius: radios.md,
                          backgroundColor: pressed ? colores.aguaBorde : colores.aguaSuave,
                          borderWidth: 1,
                          borderColor: edicion?.id === b.id ? colores.agua : colores.aguaBorde,
                        })}>
                        <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
                          {b.inicio}–{b.fin}
                        </Texto>
                        <Texto variante="cuerpoSm" color={colores.tinta2} style={{ fontSize: 12 }}>
                          Citas de {b.duracionMinutos} min
                        </Texto>
                      </Pressable>
                    ))
                  )}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Añadir horario el ${NOMBRE_DIA[dia]}`}
                  onPress={() => nuevo(dia)}
                  hitSlop={4}
                  style={({ pressed }) => ({
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderStyle: 'dashed',
                    borderColor: colores.aguaBorde,
                    backgroundColor: pressed ? colores.superficie2 : 'transparent',
                  })}>
                  <Plus size={18} color={colores.tinta} strokeWidth={2.4} />
                </Pressable>
              </View>
              {editandoAqui && edicion ? (
                <EditorBloque
                  key={`${edicion.id ?? 'nuevo'}-${edicion.diaSemana}`}
                  inicial={edicion}
                  consultorio={actual.nombre}
                  datos={datos}
                  cerrar={() => setEdicion(null)}
                />
              ) : null}
            </View>
          );
        })}
      </Tarjeta>
      <Texto variante="cuerpoSm" color={colores.tenue}>
        Cambiar o quitar un horario no cancela las citas ya reservadas: solo cambia las horas que se ofrecen.
      </Texto>
    </View>
  );
}

function EditorBloque({
  inicial,
  consultorio,
  datos,
  cerrar,
}: {
  inicial: NonNullable<Edicion>;
  consultorio: string;
  datos: ReturnType<typeof useHorarios>;
  cerrar: () => void;
}) {
  const [b, setB] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const cambiar = (c: Partial<DatosBloque>) => {
    setB((x) => ({ ...x, ...c }));
    setError(null);
  };
  const duracion = minutosBloque(b);
  const citas = duracion > 0 ? Math.floor(duracion / b.duracionMinutos) : 0;

  const guardar = async () => {
    setOcupado(true);
    const { id, ...resto } = b;
    const fallo = await datos.guardarBloque(id, resto);
    setOcupado(false);
    if (fallo) setError(fallo);
    else cerrar();
  };
  const quitar = async () => {
    if (!b.id) return;
    setOcupado(true);
    const fallo = await datos.borrarBloque(b.id);
    setOcupado(false);
    if (fallo) setError(fallo);
    else cerrar();
  };

  return (
    <View
      accessibilityLabel={b.id ? 'Editar horario' : 'Nuevo horario'}
      style={{ gap: espacios.md, padding: espacios.md, borderRadius: radios.lg, borderWidth: 1, borderColor: colores.aguaBorde, backgroundColor: colores.superficie }}>
      <View style={{ gap: 2 }}>
        <Texto variante="encabezado" style={{ fontSize: 16 }}>
          {b.id ? 'Editar horario' : 'Nuevo horario'}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {NOMBRE_DIA[b.diaSemana]} · {consultorio}
        </Texto>
      </View>
      <SelectorHora etiqueta="Desde" valor={b.inicio} onCambio={(inicio) => cambiar({ inicio })} />
      <SelectorHora etiqueta="Hasta" valor={b.fin} onCambio={(fin) => cambiar({ fin })} />
      <View style={{ gap: 6 }}>
        <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
          Cada cita dura
        </Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {DURACIONES.map((d) => {
            const activo = b.duracionMinutos === d;
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                accessibilityLabel={`${d} minutos`}
                onPress={() => cambiar({ duracionMinutos: d })}
                style={[estiloFicha, activo && estiloFichaActiva]}>
                <Texto variante="cuerpoSm" color={activo ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi }}>
                  {d} min
                </Texto>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Texto variante="cuerpoSm" color={citas > 0 ? colores.tinta2 : colores.error} accessibilityLiveRegion="polite">
        {citas > 0
          ? conPunto(`${citas} ${citas === 1 ? 'cita' : 'citas'} de ${b.duracionMinutos} minutos, de ${horaLegible(b.inicio)} a ${horaLegible(b.fin)}`)
          : 'Revisa las horas: el final debe ser posterior al inicio.'}
      </Texto>
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
      {borrando ? (
        <View style={{ gap: espacios.sm }}>
          <Texto variante="cuerpoSm">¿Quitar este horario? Las citas ya reservadas se mantienen.</Texto>
          <View style={{ flexDirection: 'row', gap: espacios.sm }}>
            <Boton titulo="Sí, quitar" variante="peligro" compacto style={{ flex: 1 }} cargando={ocupado} onPress={() => void quitar()} />
            <Boton titulo="No" variante="secundario" compacto onPress={() => setBorrando(false)} />
          </View>
        </View>
      ) : (
        <View style={{ gap: espacios.sm }}>
          <View style={{ flexDirection: 'row', gap: espacios.sm }}>
            <Boton
              titulo={b.id ? 'Guardar cambios' : 'Añadir horario'}
              compacto
              style={{ flex: 1 }}
              cargando={ocupado}
              desactivado={citas === 0}
              onPress={() => void guardar()}
            />
            <Boton titulo="Cancelar" variante="secundario" compacto onPress={cerrar} />
          </View>
          {b.id ? <Boton titulo="Quitar este horario" icono={Trash2} variante="peligro" compacto onPress={() => setBorrando(true)} /> : null}
        </View>
      )}
    </View>
  );
}

/** Una hora que se mueve de 15 en 15 minutos con «−» y «+». */
function SelectorHora({ etiqueta, valor, onCambio }: { etiqueta: string; valor: string; onCambio: (v: string) => void }) {
  const m = aMinutos(valor);
  const mover = (d: number) => onCambio(aHora(Math.min(24 * 60 - PASO, Math.max(0, m + d))));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi, width: 52 }}>
        {etiqueta}
      </Texto>
      <BotonPaso icono={Minus} etiqueta={`${etiqueta}: 15 minutos antes`} onPress={() => mover(-PASO)} />
      <Texto variante="encabezado" style={{ flex: 1, textAlign: 'center', fontSize: 18 }} accessibilityLiveRegion="polite" accessibilityLabel={`${etiqueta} ${horaLegible(valor)}`}>
        {horaLegible(valor)}
      </Texto>
      <BotonPaso icono={Plus} etiqueta={`${etiqueta}: 15 minutos después`} onPress={() => mover(PASO)} />
    </View>
  );
}

function BotonPaso({ icono: Icono, etiqueta, onPress }: { icono: typeof Plus; etiqueta: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colores.linea,
        backgroundColor: pressed ? colores.superficie2 : colores.superficie,
      })}>
      <Icono size={18} color={colores.tinta} strokeWidth={2.4} />
    </Pressable>
  );
}

const estiloFicha = {
  minHeight: 40,
  paddingHorizontal: 14,
  justifyContent: 'center' as const,
  borderRadius: radios.completo,
  borderWidth: 1,
  borderColor: colores.linea,
  backgroundColor: colores.superficie,
};
const estiloFichaActiva = { backgroundColor: colores.relleno, borderColor: colores.relleno };
