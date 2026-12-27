import { CalendarOff, CalendarRange, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Copy, Pencil, Plus, RotateCcw, Stethoscope, Trash2, WifiOff } from 'lucide-react-native';
import { type ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, type ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { CabeceraVolver, Nota } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { BotonPaso, Fichas, SelectorHora, TextoError } from '@/componentes/formularios';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { copiaDeSemana, diasDelMes, fechaDe, fechaLarga, lunesDe, mesDe, moverMes, nombreMes, PLURAL_DIA, sumarDias, tramoNuevo, tramosIguales } from '@/datos/calendario';
import {
  bloquesPlantilla,
  citaCubierta,
  type CitaDelDia,
  type ConsultorioHorario,
  diaSemanaDe,
  DURACIONES,
  hhmmCaracas,
  horaLegible,
  hoyCaracas,
  minutosBloque,
  type Tramo,
  useCalendario,
  useHorarios,
} from '@/datos/horarios';
import { crearEstilos } from '@/tema/estilos';
import { fondoActivo, bordeVidrio, colores, espacios, fuentes } from '@/tema/tokens';
import { useAtras } from '@/util/atras';

/** Días sueltos del médico: se toca un día del mes y se cierra o se le cambian las horas, sin tocar su semana. */
export default function Calendario() {
  return (
    <RequiereSesion titulo="Días sueltos">
      {(token) => (
        <SoloMedicos titulo="Días sueltos">
          <Contenido token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

const MESES_ADELANTE = 12;

function Contenido({ token }: { token: string }) {
  const hoy = hoyCaracas();
  const [mes, setMes] = useState(mesDe(hoy));
  const [elegido, setElegido] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const [hecho, setHecho] = useState<string | null>(null);
  const vista = useRef<ComponentRef<typeof ScrollView>>(null);
  const dias = useMemo(() => diasDelMes(mes), [mes]);
  // Una semana más de lo que se ve: hace falta para copiar la última a la siguiente.
  const cal = useCalendario(token, dias[0], sumarDias(dias[dias.length - 1], 7));
  const { consultorios, error, cargar } = useHorarios(token);
  const activos = useMemo(() => consultorios?.filter((c) => c.activo) ?? [], [consultorios]);

  const arriba = () => vista.current?.scrollTo({ y: 0, animated: false });
  const elegir = (d: string | null) => {
    setElegido(d);
    setEditando(false);
    setHecho(null);
    arriba();
  };
  const atras = useCallback(() => {
    if (!elegido) return false;
    if (editando) setEditando(false);
    else setElegido(null);
    setHecho(null);
    vista.current?.scrollTo({ y: 0, animated: false });
    return true;
  }, [elegido, editando]);
  useAtras(atras);

  const dia = (fecha: string): { bloques: Tramo[]; ajustado: boolean } => {
    const ajuste = cal.datos?.ajustes.get(fecha);
    return ajuste ? { bloques: ajuste, ajustado: true } : { bloques: bloquesPlantilla(consultorios ?? [], diaSemanaDe(fecha)), ajustado: false };
  };
  const citasDe = (fecha: string) => cal.datos?.citas.filter((c) => fechaDe(c.inicio) === fecha) ?? [];

  const fallo = (error && !consultorios) || (cal.error && !cal.datos) ? (error ?? cal.error) : null;
  if (fallo || !consultorios) {
    return (
      <Pantalla>
        <CabeceraVolver titulo="Días sueltos" siNoHay="/agenda" />
        {fallo ? (
          <Aviso
            icono={WifiOff}
            titulo="No pudimos cargar tu calendario"
            texto={fallo}
            accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => (void cargar(), void cal.cargar())} />}
          />
        ) : (
          <Cargando />
        )}
      </Pantalla>
    );
  }
  if (activos.length === 0) {
    return (
      <Pantalla>
        <CabeceraVolver titulo="Días sueltos" siNoHay="/agenda" />
        <Aviso
          icono={Stethoscope}
          titulo="Aún no tienes dónde atender"
          texto="Añade un consultorio o activa el que tienes en pausa."
          accion={<Boton titulo="Ir a Horarios" onPress={() => router.navigate('/horarios')} />}
        />
      </Pantalla>
    );
  }

  if (elegido) {
    const { bloques, ajustado } = dia(elegido);
    return (
      <Pantalla refDesplazable={vista}>
        <Volver onPress={atras} />
        <Texto variante="titulo" accessibilityRole="header">
          {fechaLarga(elegido)}
        </Texto>
        {!cal.datos ? (
          <Cargando />
        ) : editando ? (
          <Editor
            fecha={elegido}
            ajustado={ajustado}
            inicial={bloques}
            citas={citasDe(elegido)}
            consultorios={activos}
            cal={cal}
            recargarPlantilla={cargar}
            onListo={(t) => {
              setEditando(false);
              setHecho(t);
              arriba();
            }}
          />
        ) : (
          <Dia
            fecha={elegido}
            ajustado={ajustado}
            bloques={bloques}
            citas={citasDe(elegido)}
            consultorios={consultorios}
            cal={cal}
            hecho={hecho}
            onHecho={setHecho}
            onEditar={() => {
              setEditando(true);
              setHecho(null);
              arriba();
            }}
          />
        )}
        {cal.datos && !editando ? (
          <CopiarSemana
            key={elegido}
            fecha={elegido}
            copia={copiaDeSemana(elegido, hoy, dia)}
            cal={cal}
            onHecho={(t) => {
              setHecho(t);
              arriba();
            }}
          />
        ) : null}
      </Pantalla>
    );
  }

  const primero = mesDe(hoy);
  return (
    <Pantalla refDesplazable={vista}>
      <CabeceraVolver titulo="Días sueltos" siNoHay="/agenda" />
      <Texto variante="cuerpo" color={colores.tinta2}>
        Toca el día que quieres cambiar.
      </Texto>
      <View style={estilos.mes}>
        <BotonPaso icono={ChevronLeft} etiqueta="Mes anterior" desactivado={mes <= primero} onPress={() => setMes(moverMes(mes, -1))} />
        <Texto variante="encabezado" style={{ flex: 1, textAlign: 'center' }} accessibilityLiveRegion="polite">
          {nombreMes(mes)}
        </Texto>
        <BotonPaso icono={ChevronRight} etiqueta="Mes siguiente" desactivado={mes >= moverMes(primero, MESES_ADELANTE - 1)} onPress={() => setMes(moverMes(mes, 1))} />
      </View>
      <View style={{ opacity: cal.datos ? 1 : 0.5 }}>
        <View style={{ flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
            <Texto key={i} variante="cuerpoSm" color={colores.tenue} style={{ flex: 1, textAlign: 'center' }}>
              {d}
            </Texto>
          ))}
        </View>
        {Array.from({ length: dias.length / 7 }, (_, s) => (
          <View key={s} style={{ flexDirection: 'row' }}>
            {dias.slice(s * 7, s * 7 + 7).map((f) => {
              if (mesDe(f) !== mes) return <View key={f} style={estilos.celda} />;
              const { bloques, ajustado } = dia(f);
              const citas = citasDe(f).length;
              const pasado = f < hoy;
              const atiende = bloques.length > 0;
              return (
                <Pressable
                  key={f}
                  disabled={pasado || !cal.datos}
                  onPress={() => elegir(f)}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: pasado }}
                  accessibilityLabel={[
                    fechaLarga(f),
                    f === hoy ? 'hoy' : null,
                    atiende ? 'atiendes' : 'no atiendes',
                    ajustado ? 'cambiado solo este día' : null,
                    citas ? `${citas} ${citas === 1 ? 'cita' : 'citas'}` : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  style={estilos.celda}>
                  {({ pressed }) => (
                    <View
                      style={[
                        estilos.dia,
                        atiende && !pasado && { backgroundColor: colores.superficie2, borderColor: bordeVidrio },
                        f === hoy && { borderColor: fondoActivo },
                        pressed && { backgroundColor: colores.linea },
                      ]}>
                      <Texto variante="cuerpo" color={atiende && !pasado ? colores.tinta : colores.tenue} style={{ opacity: pasado ? 0.55 : 1 }}>
                        {Number(f.slice(8))}
                      </Texto>
                      {ajustado && !pasado ? <View style={estilos.punto} /> : null}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ gap: 10 }}>
        <Leyenda muestra={<View style={[estilos.muestra, { backgroundColor: colores.superficie2, borderColor: bordeVidrio }]} />} texto="Atiendes" />
        <Leyenda muestra={<View style={estilos.muestra} />} texto="No atiendes" />
        <Leyenda
          muestra={
            <View style={estilos.muestra}>
              <View style={estilos.punto} />
            </View>
          }
          texto="Lo cambiaste solo ese día"
        />
      </View>
    </Pantalla>
  );
}

function Leyenda({ muestra, texto }: { muestra: React.ReactNode; texto: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      {muestra}
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        {texto}
      </Texto>
    </View>
  );
}

/** Lo que hay ese día y lo que se puede hacer con él. */
function Dia({
  fecha,
  ajustado,
  bloques,
  citas,
  consultorios,
  cal,
  hecho,
  onHecho,
  onEditar,
}: {
  fecha: string;
  ajustado: boolean;
  bloques: Tramo[];
  citas: CitaDelDia[];
  consultorios: ConsultorioHorario[];
  cal: ReturnType<typeof useCalendario>;
  hecho: string | null;
  onHecho: (t: string | null) => void;
  onEditar: () => void;
}) {
  const [ocupado, setOcupado] = useState<'cerrar' | 'volver' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nombre = (id: string) => consultorios.find((c) => c.medicoConsultorioId === id)?.nombre ?? '';
  const hacer = async (cual: 'cerrar' | 'volver') => {
    setOcupado(cual);
    setError(null);
    onHecho(null);
    const fallo = await (cual === 'cerrar' ? cal.ajustarDia(fecha, []) : cal.restaurarDia(fecha));
    setOcupado(null);
    if (fallo) setError(fallo);
    else onHecho(cual === 'cerrar' ? 'Listo: ese día no atiendes.' : 'Listo: ese día vuelve a tus horas de siempre.');
  };
  return (
    <>
      {hecho ? <Nota icono={CircleCheck}>{hecho}</Nota> : null}
      <Tarjeta style={{ gap: 12 }}>
        {bloques.length === 0 ? (
          <Texto variante="cuerpo">No atiendes. Nadie puede pedirte cita.</Texto>
        ) : (
          bloques.map((b, i) => (
            <View key={i}>
              <Texto variante="encabezado">
                {horaLegible(b.inicio)} a {horaLegible(b.fin)}
              </Texto>
              {consultorios.length > 1 ? (
                <Texto variante="cuerpoSm" color={colores.tinta2}>
                  {nombre(b.medicoConsultorioId)}
                </Texto>
              ) : null}
            </View>
          ))
        )}
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {ajustado ? 'Lo cambiaste solo ese día.' : `Como todos los ${PLURAL_DIA[diaSemanaDe(fecha)]}.`}
        </Texto>
      </Tarjeta>
      <CitasDelDia citas={citas} bloques={bloques} />
      <TextoError>{error}</TextoError>
      <Boton titulo={bloques.length ? 'Cambiar las horas' : 'Poner horas'} icono={bloques.length ? Pencil : Plus} desactivado={ocupado !== null} onPress={onEditar} />
      {bloques.length > 0 ? (
        <Boton titulo="No atiendo ese día" icono={CalendarOff} variante="secundario" cargando={ocupado === 'cerrar'} desactivado={ocupado !== null} onPress={() => void hacer('cerrar')} />
      ) : null}
      {ajustado ? (
        <Boton titulo="Volver a lo de siempre" icono={RotateCcw} variante="secundario" cargando={ocupado === 'volver'} desactivado={ocupado !== null} onPress={() => void hacer('volver')} />
      ) : null}
    </>
  );
}

/** Repite en la semana siguiente las horas de esta. Pregunta antes: puede cambiar varios días. */
function CopiarSemana({ fecha, copia, cal, onHecho }: { fecha: string; copia: ReturnType<typeof copiaDeSemana>; cal: ReturnType<typeof useCalendario>; onHecho: (t: string) => void }) {
  const [preguntando, setPreguntando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Si ya es igual, no hay nada que ofrecer.
  if (copia.length === 0 && !ocupado) return null;
  const lunes = fechaCorta(sumarDias(lunesDe(fecha), 7));
  const copiar = async () => {
    setOcupado(true);
    setError(null);
    let fallo: string | null = null;
    for (const d of copia) {
      fallo = await cal.ajustarDia(d.fecha, d.bloques);
      if (fallo) break;
    }
    setOcupado(false);
    if (fallo) return setError(fallo);
    setPreguntando(false);
    onHecho(`Listo: la semana del ${lunes} queda igual que esta.`);
  };
  if (!preguntando) return <Boton titulo="Copiar a la semana siguiente" icono={Copy} variante="secundario" onPress={() => setPreguntando(true)} />;
  return (
    <Tarjeta style={{ gap: 12 }}>
      <Texto variante="encabezado">¿Copiar estas horas a la semana del {lunes}?</Texto>
      <Texto variante="cuerpo" color={colores.tinta2}>
        {`Cambia: ${copia.map((d) => fechaLarga(d.fecha).split(' de ')[0].toLowerCase()).join(', ')}.`}
      </Texto>
      <TextoError>{error}</TextoError>
      <Boton titulo="Sí, copiar" cargando={ocupado} onPress={() => void copiar()} />
      <Boton titulo="Cancelar" variante="secundario" desactivado={ocupado} onPress={() => setPreguntando(false)} />
    </Tarjeta>
  );
}

const fechaCorta = (f: string) => fechaLarga(f).split(' ').slice(1).join(' ');

/** Las citas ya reservadas; si alguna queda fuera de las horas, lo dice. */
function CitasDelDia({ citas, bloques }: { citas: CitaDelDia[]; bloques: Tramo[] }) {
  if (citas.length === 0) return null;
  const fuera = citas.filter((c) => !citaCubierta(c, bloques)).length;
  return (
    <View style={{ gap: 10 }}>
      <Texto variante="encabezado">{citas.length === 1 ? '1 cita reservada' : `${citas.length} citas reservadas`}</Texto>
      {citas.map((c) => (
        <Texto key={c.id} variante="cuerpo" color={colores.tinta2}>
          <Texto style={{ fontFamily: fuentes.negrita }}>{horaLegible(hhmmCaracas(c.inicio))}</Texto> {c.pacienteNombre}
        </Texto>
      ))}
      {fuera > 0 ? (
        <>
          <Nota icono={CircleAlert} alerta>
            {fuera === 1
              ? 'Una cita queda fuera de tus horas y sigue en pie.'
              : `${fuera} citas quedan fuera de tus horas y siguen en pie.`}
          </Nota>
          <Boton titulo="Ir a la Agenda" icono={CalendarRange} variante="secundario" compacto onPress={() => router.navigate('/agenda')} />
        </>
      ) : null}
    </View>
  );
}

function Editor({
  fecha,
  ajustado,
  inicial,
  citas,
  consultorios,
  cal,
  recargarPlantilla,
  onListo,
}: {
  fecha: string;
  ajustado: boolean;
  inicial: Tramo[];
  citas: CitaDelDia[];
  /** Solo los activos. */
  consultorios: ConsultorioHorario[];
  cal: ReturnType<typeof useCalendario>;
  recargarPlantilla: () => Promise<void>;
  onListo: (texto: string) => void;
}) {
  const [bloques, setBloques] = useState<Tramo[]>(() => (inicial.length ? inicial : [tramoNuevo([], consultorios[0].medicoConsultorioId)]));
  const [ocupado, setOcupado] = useState<'dia' | 'todos' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dow = diaSemanaDe(fecha);
  const cambiado = !tramosIguales(bloques, inicial);
  const cambiar = (i: number, c: Partial<Tramo>) => {
    setBloques((bs) => bs.map((b, j) => (j === i ? { ...b, ...c } : b)));
    setError(null);
  };

  const guardar = async (cual: 'dia' | 'todos') => {
    if (bloques.some((b) => minutosBloque(b) < b.duracionMinutos)) return setError('Revisa las horas: no cabe ni una cita.');
    const ordenados = [...bloques].sort((a, b) => a.inicio.localeCompare(b.inicio));
    setOcupado(cual);
    setError(null);
    let fallo: string | null;
    if (cual === 'dia') fallo = await cal.ajustarDia(fecha, ordenados);
    else {
      fallo = await cal.cambiarPlantilla(dow, ordenados);
      if (!fallo) {
        await recargarPlantilla();
        if (ajustado) fallo = await cal.restaurarDia(fecha);
      }
    }
    setOcupado(null);
    if (fallo) setError(fallo);
    else onListo(cual === 'dia' ? 'Listo: cambiado solo ese día.' : `Listo: cambiado todos los ${PLURAL_DIA[dow]}.`);
  };

  return (
    <>
      {bloques.map((b, i) => (
        <Tarjeta key={i} style={{ gap: espacios.md }}>
          <SelectorHora etiqueta="Desde" valor={b.inicio} onCambio={(inicio) => cambiar(i, { inicio })} />
          <SelectorHora etiqueta="Hasta" valor={b.fin} onCambio={(fin) => cambiar(i, { fin })} />
          <Fichas
            etiqueta="Cada cita dura"
            opciones={DURACIONES.map((d) => ({ valor: d, texto: `${d} min` }))}
            elegida={b.duracionMinutos}
            onElegir={(duracionMinutos) => cambiar(i, { duracionMinutos })}
          />
          {consultorios.length > 1 ? (
            <Fichas
              etiqueta="Dónde"
              opciones={consultorios.map((c) => ({ valor: c.medicoConsultorioId, texto: c.nombre }))}
              elegida={b.medicoConsultorioId}
              onElegir={(medicoConsultorioId) => cambiar(i, { medicoConsultorioId })}
            />
          ) : null}
          {bloques.length > 1 ? (
            <Boton titulo="Quitar estas horas" icono={Trash2} variante="peligro" compacto onPress={() => setBloques((bs) => bs.filter((_, j) => j !== i))} />
          ) : null}
        </Tarjeta>
      ))}
      <Boton titulo="Añadir más horas" icono={Plus} variante="secundario" compacto onPress={() => setBloques((bs) => [...bs, tramoNuevo(bs, consultorios[0].medicoConsultorioId)])} />
      <CitasDelDia citas={citas} bloques={bloques} />
      <TextoError>{error}</TextoError>
      <Boton titulo="Guardar solo ese día" cargando={ocupado === 'dia'} desactivado={!cambiado || ocupado !== null} onPress={() => void guardar('dia')} />
      <Boton
        titulo={`Guardar todos los ${PLURAL_DIA[dow]}`}
        variante="secundario"
        cargando={ocupado === 'todos'}
        desactivado={(!cambiado && !ajustado) || ocupado !== null}
        onPress={() => void guardar('todos')}
      />
    </>
  );
}

const estilos = crearEstilos(() => ({
  mes: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  celda: { flex: 1, height: 58, padding: 2 },
  dia: { flex: 1, borderRadius: 16, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  punto: { position: 'absolute', bottom: 5, width: 9, height: 9, borderRadius: 5, backgroundColor: '#F2A33A' },
  muestra: { width: 40, height: 40, borderRadius: 14, borderWidth: 1.5, borderColor: colores.linea, alignItems: 'center' },
}));
