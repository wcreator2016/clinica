import { router, useLocalSearchParams } from "expo-router";
import {
  Building2,
  CalendarX,
  ChevronLeft,
  CircleCheck,
  Clock,
  MapPin,
  Navigation,
  UserRoundX,
  WifiOff,
  Zap,
} from "lucide-react-native";
import { type ReactNode, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  type ConsultorioPerfil,
  ErrorApi,
  nuevaClave,
  type PerfilMedico,
  pedir,
  type Turno,
} from "@/api/cliente";
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  Pantalla,
  Tarjeta,
  Texto,
} from "@/componentes/base";
import { Iniciales } from "@/componentes/tarjeta-medico";
import { PaginaWeb } from "@/componentes/web/marco";
import { useDatos } from "@/datos/usar-datos";
import { useTasa } from "@/datos/tasa";
import { useSesion } from "@/sesion/sesion";
import { colores, espacios, fuentes, lavadoDe, radios } from "@/tema/tokens";
import {
  claveDia,
  formatoDiaMes,
  formatoDiaSemana,
  formatoFechaHora,
  formatoHora,
} from "@/util/fechas";
import { formatoPrecio } from "@/util/precio";
import { abrirRuta } from "@/util/ruta";

interface CitaCreada {
  id: string;
  estado: "confirmada" | "pendiente";
  inicio: string;
  venceEn: string | null;
}

const ES_WEB = Platform.OS === "web";

/** El consultorio con la hora libre más cercana, para empezar por él. */
function consultorioInicial(consultorios: ConsultorioPerfil[]) {
  const conHora = consultorios.filter((c) => c.proximaHora);
  conHora.sort((a, b) =>
    a.proximaHora!.inicio < b.proximaHora!.inicio ? -1 : 1,
  );
  return (conHora[0] ?? consultorios[0])?.medicoConsultorioId ?? null;
}

/** Perfil público del médico: datos, consultorios y horas libres, sin iniciar sesión. */
export default function PerfilMedicoPantalla() {
  // `mc` y `hora` llegan al volver del acceso: la hora que la persona eligió antes de entrar.
  const { id, mc, hora } = useLocalSearchParams<{
    id: string;
    mc?: string;
    hora?: string;
  }>();
  const perfil = useDatos<PerfilMedico>(
    `/medicos/${id}`,
    "No pudimos cargar el perfil.",
  );
  const tasa = useTasa();
  const { token } = useSesion();
  const { width } = useWindowDimensions();
  const dosColumnas = ES_WEB && width >= 1100;

  const [mcElegido, setMcId] = useState<string | null>(null);
  const [diaElegido, setDia] = useState<string | null>(null);
  const [horaElegida, setElegido] = useState<Turno | null>(null);
  // Mientras la persona no toque nada, se respeta lo que eligió antes de iniciar sesión.
  const [usarPedido, setUsarPedido] = useState(true);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecha, setHecha] = useState<CitaCreada | null>(null);
  // Una clave por intento de reserva: si se reintenta por mala conexión, no se duplica.
  const [clave, setClave] = useState(nuevaClave);
  // Mientras el paciente no elija, se usa el consultorio con la hora más próxima.
  const mcPedido =
    usarPedido &&
    mc &&
    perfil.datos?.consultorios.some((c) => c.medicoConsultorioId === mc)
      ? mc
      : null;
  const mcId =
    mcElegido ??
    mcPedido ??
    (perfil.datos ? consultorioInicial(perfil.datos.consultorios) : null);

  // Horas del consultorio vigente; mientras cambian de consultorio no se muestran las anteriores.
  const consultaHoras = useDatos<Turno[]>(
    mcId ? `/consultorios-medico/${mcId}/disponibilidad?dias=14` : null,
    "No pudimos cargar las horas.",
  );
  const turnos = consultaHoras.cargando ? null : consultaHoras.datos;
  const errorHoras = consultaHoras.error;
  const cargarHoras = consultaHoras.recargar;
  const horaPedida =
    usarPedido && hora
      ? (turnos?.find((t) => t.inicio === hora) ?? null)
      : null;
  const elegido = horaElegida ?? horaPedida;
  // La hora elegida antes de entrar ya no está libre (otra persona la tomó mientras tanto).
  const horaPerdida =
    usarPedido && !!hora && !horaElegida && turnos !== null && !horaPedida;

  const dias = useMemo(() => {
    const mapa = new Map<string, Turno[]>();
    for (const t of turnos ?? []) {
      const k = claveDia(t.inicio);
      mapa.set(k, [...(mapa.get(k) ?? []), t]);
    }
    return [...mapa.entries()];
  }, [turnos]);
  // Si el día elegido ya no tiene horas (u otro consultorio), se muestra el primero disponible.
  const diaBuscado = diaElegido ?? (elegido ? claveDia(elegido.inicio) : null);
  const dia =
    diaBuscado && dias.some(([k]) => k === diaBuscado)
      ? diaBuscado
      : (dias[0]?.[0] ?? null);
  const delDia = dias.find(([k]) => k === dia)?.[1] ?? [];

  const consultorio =
    perfil.datos?.consultorios.find((c) => c.medicoConsultorioId === mcId) ??
    null;

  const reservar = async () => {
    if (!elegido || !mcId) return;
    if (!token) {
      // Se pide la cuenta al reservar y se vuelve a esta misma hora (el motivo no viaja en la dirección).
      const volver = `/medico/${id}?${new URLSearchParams({ mc: mcId, hora: elegido.inicio })}`;
      router.push({ pathname: "/entrar", params: { volver } });
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const cita = await pedir<CitaCreada>("/citas", {
        metodo: "POST",
        token,
        clave,
        cuerpo: {
          medicoConsultorioId: mcId,
          inicio: elegido.inicio,
          motivoConsulta: motivo.trim() || undefined,
        },
      });
      setHecha(cita);
    } catch (e) {
      setError(
        e instanceof ErrorApi
          ? e.message
          : "No pudimos reservar. Inténtalo de nuevo.",
      );
      if (e instanceof ErrorApi && e.codigo === "turno_ocupado") {
        setElegido(null);
        setUsarPedido(false);
        void cargarHoras();
      }
    } finally {
      setEnviando(false);
    }
  };

  if (perfil.error) {
    return (
      <Envoltura>
        <BotonVolver />
        <Aviso
          icono={perfil.error.includes("directorio") ? UserRoundX : WifiOff}
          titulo={
            perfil.error.includes("directorio")
              ? "Perfil no disponible"
              : "No pudimos cargar el perfil"
          }
          texto={perfil.error}
          accion={
            <Boton
              titulo="Volver al directorio"
              variante="secundario"
              onPress={() => router.replace("/buscar")}
            />
          }
        />
      </Envoltura>
    );
  }
  if (!perfil.datos) {
    return (
      <Envoltura>
        <Cargando />
      </Envoltura>
    );
  }
  const medico = perfil.datos;

  if (hecha) {
    return (
      <Envoltura>
        <Aviso
          icono={hecha.estado === "confirmada" ? CircleCheck : Clock}
          titulo={
            hecha.estado === "confirmada"
              ? "Tu cita está confirmada"
              : "Solicitud enviada"
          }
          texto={
            hecha.estado === "confirmada"
              ? `${formatoFechaHora(hecha.inicio)} con ${medico.nombre} en ${consultorio?.nombre ?? "su consultorio"}.`
              : `El médico confirmará antes del ${formatoFechaHora(hecha.venceEn as string)}. Te avisaremos en la bandeja.`
          }
          accion={
            <View
              style={{
                gap: espacios.sm,
                alignSelf: "center",
                maxWidth: 420,
                width: "100%",
                marginTop: espacios.md,
              }}
            >
              <Boton
                titulo="Ver mis citas"
                onPress={() => router.replace("/citas")}
              />
              <Boton
                titulo="Volver al directorio"
                variante="secundario"
                onPress={() => router.replace("/buscar")}
              />
            </View>
          }
        />
      </Envoltura>
    );
  }

  const textoBoton = !token
    ? "Inicia sesión para reservar"
    : elegido?.tipo === "flexible"
      ? "Solicitar cita"
      : "Reservar cita";

  const resumen = (
    <View style={{ gap: espacios.sm }}>
      {elegido ? (
        <View style={estilos.resumen}>
          {elegido.tipo === "automatica" ? (
            <Zap size={16} color={colores.aguaTexto} strokeWidth={2} />
          ) : (
            <Clock size={16} color={colores.aguaTexto} strokeWidth={2} />
          )}
          <Texto
            variante="cuerpoSm"
            color={colores.tinta2}
            style={{ flexShrink: 1 }}
          >
            {formatoFechaHora(elegido.inicio)} ·{" "}
            {elegido.tipo === "automatica"
              ? "se confirma al instante"
              : "la confirma el médico"}
          </Texto>
        </View>
      ) : null}
      {horaPerdida ? (
        <Texto
          variante="cuerpoSm"
          color={colores.error}
          accessibilityLiveRegion="polite"
        >
          La hora que habías elegido ya no está libre. Elige otra, por favor.
        </Texto>
      ) : null}
      {error ? (
        <Texto
          variante="cuerpoSm"
          color={colores.error}
          accessibilityLiveRegion="polite"
        >
          {error}
        </Texto>
      ) : null}
      <Boton
        titulo={textoBoton}
        onPress={reservar}
        cargando={enviando}
        desactivado={!elegido}
      />
    </View>
  );

  const cabecera = <CabeceraPerfil medico={medico} />;
  const lugares = (
    <ListaConsultorios
      consultorios={medico.consultorios}
      elegido={mcId}
      tasa={tasa}
      onElegir={(nuevo) => {
        if (nuevo !== mcId) {
          setUsarPedido(false);
          setMcId(nuevo);
          setElegido(null);
          setClave(nuevaClave());
        }
      }}
    />
  );
  const horas = (
    <SelectorHoras
      turnos={turnos}
      error={errorHoras}
      onReintentar={() => void cargarHoras()}
      dias={dias}
      dia={dia}
      delDia={delDia}
      elegido={elegido}
      onDia={(k) => {
        setUsarPedido(false);
        setDia(k);
        setElegido(null);
      }}
      onHora={(t) => {
        setUsarPedido(false);
        setElegido(t);
        setError(null);
        setClave(nuevaClave());
      }}
    />
  );
  const campoMotivo =
    turnos && turnos.length > 0 ? (
      <Campo
        etiqueta="Motivo de la consulta (opcional)"
        placeholder="Cuéntale brevemente al médico"
        value={motivo}
        onChangeText={setMotivo}
        maxLength={500}
        multiline
      />
    ) : null;

  if (dosColumnas) {
    return (
      <PaginaWeb>
        <BotonVolver />
        <View
          style={{
            flexDirection: "row",
            gap: espacios.lg,
            alignItems: "flex-start",
          }}
        >
          <View style={{ flex: 1, gap: espacios.lg }}>
            {cabecera}
            {lugares}
          </View>
          <Tarjeta
            style={{
              width: 440,
              gap: espacios.md,
              position: "sticky" as never,
              top: 0,
            }}
          >
            <Texto variante="subtitulo" accessibilityRole="header">
              Elige tu hora
            </Texto>
            {consultorio ? (
              <Texto variante="cuerpoSm" color={colores.tenue}>
                {consultorio.nombre}
              </Texto>
            ) : null}
            {horas}
            {campoMotivo}
            {resumen}
          </Tarjeta>
        </View>
      </PaginaWeb>
    );
  }

  return (
    <Envoltura
      pie={
        <View style={{ width: "100%", maxWidth: 720, alignSelf: "center" }}>
          {resumen}
        </View>
      }
    >
      <BotonVolver />
      {cabecera}
      {lugares}
      <Texto variante="subtitulo" accessibilityRole="header">
        Elige tu hora
      </Texto>
      {horas}
      {campoMotivo ? <Tarjeta>{campoMotivo}</Tarjeta> : null}
      {ES_WEB ? <Tarjeta>{resumen}</Tarjeta> : null}
    </Envoltura>
  );
}

/** Fuera del componente para que no se vuelva a montar en cada tecla (perdería el foco). */
function Envoltura({
  children,
  pie,
}: {
  children: ReactNode;
  pie?: ReactNode;
}) {
  return ES_WEB ? (
    <PaginaWeb>{children}</PaginaWeb>
  ) : (
    <Pantalla pie={pie}>{children}</Pantalla>
  );
}

function BotonVolver() {
  return (
    <Pressable
      onPress={() =>
        router.canGoBack() ? router.back() : router.replace("/buscar")
      }
      accessibilityRole="button"
      accessibilityLabel="Volver"
      style={estilos.volver}
    >
      <ChevronLeft size={22} color={colores.tinta} strokeWidth={2} />
    </Pressable>
  );
}

function CabeceraPerfil({ medico }: { medico: PerfilMedico }) {
  return (
    <Tarjeta style={{ padding: 0, overflow: "hidden" }}>
      <View
        style={[estilos.lavado, { backgroundColor: lavadoDe(medico.medicoId) }]}
      />
      <View
        style={{
          paddingHorizontal: espacios.lg,
          paddingBottom: espacios.lg,
          marginTop: -48,
          gap: espacios.sm,
        }}
      >
        <Iniciales nombre={medico.nombre} id={medico.medicoId} tamano={96} />
        <View style={{ gap: 2 }}>
          <Texto variante="titulo" accessibilityRole="header">
            {medico.nombre}
          </Texto>
          <Texto variante="cuerpo" color={colores.tenue}>
            {medico.especialidades.length > 0
              ? medico.especialidades.join(" · ")
              : medico.profesion}
          </Texto>
        </View>
        {medico.presentacion ? (
          <Texto variante="cuerpo" color={colores.tinta2}>
            {medico.presentacion}
          </Texto>
        ) : null}
      </View>
    </Tarjeta>
  );
}

function ListaConsultorios({
  consultorios,
  elegido,
  tasa,
  onElegir,
}: {
  consultorios: ConsultorioPerfil[];
  elegido: string | null;
  tasa: ReturnType<typeof useTasa>;
  onElegir: (id: string) => void;
}) {
  return (
    <View style={{ gap: espacios.sm }}>
      <Texto variante="encabezado" accessibilityRole="header">
        {consultorios.length === 1
          ? "Dónde atiende"
          : `Dónde atiende · ${consultorios.length} consultorios`}
      </Texto>
      {consultorios.map((c) => {
        const activo = c.medicoConsultorioId === elegido;
        const precio = formatoPrecio(c.precioUsd, tasa);
        return (
          <Pressable
            key={c.medicoConsultorioId}
            onPress={() => onElegir(c.medicoConsultorioId)}
            accessibilityRole="radio"
            accessibilityState={{ checked: activo }}
            accessibilityLabel={`${c.nombre}, ${c.direccion}`}
            style={[estilos.consultorio, activo && estilos.consultorioActivo]}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <View style={[estilos.radio, activo && estilos.radioActivo]}>
                {activo ? <View style={estilos.radioPunto} /> : null}
              </View>
              <View
                style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200, gap: 4 }}
              >
                <Texto variante="encabezado">{c.nombre}</Texto>
                <View style={estilos.linea}>
                  <MapPin size={14} color={colores.tenue} strokeWidth={1.9} />
                  <Texto
                    variante="cuerpoSm"
                    color={colores.tenue}
                    style={{ flexShrink: 1 }}
                  >
                    {c.direccion}
                  </Texto>
                </View>
                {c.clinicaNombre && c.clinicaSlug ? (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/clinica/[slug]",
                        params: { slug: c.clinicaSlug as string },
                      })
                    }
                    accessibilityRole="link"
                    style={estilos.linea}
                  >
                    <Building2
                      size={14}
                      color={colores.aguaTexto}
                      strokeWidth={2}
                    />
                    <Texto
                      variante="cuerpoSm"
                      color={colores.aguaTexto}
                      style={{ fontFamily: fuentes.semi }}
                    >
                      {c.clinicaNombre}
                    </Texto>
                  </Pressable>
                ) : null}
                <Texto variante="cuerpoSm" color={colores.tinta2}>
                  {precio
                    ? `${precio.usd}${precio.bs ? ` · ${precio.bs}` : ""}`
                    : "Consultar precio"}
                </Texto>
              </View>
              <Boton
                titulo="Cómo llegar"
                icono={Navigation}
                variante="secundario"
                compacto
                onPress={() => abrirRuta(c.lat, c.lng)}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function SelectorHoras(props: {
  turnos: Turno[] | null;
  error: string | null;
  onReintentar: () => void;
  dias: [string, Turno[]][];
  dia: string | null;
  delDia: Turno[];
  elegido: Turno | null;
  onDia: (k: string) => void;
  onHora: (t: Turno) => void;
}) {
  if (props.error) {
    return (
      <Aviso
        icono={WifiOff}
        titulo="No pudimos cargar las horas"
        texto={props.error}
        accion={
          <Boton
            titulo="Reintentar"
            variante="secundario"
            onPress={props.onReintentar}
          />
        }
      />
    );
  }
  if (props.turnos === null) return <Cargando />;
  // En la beta solo hay horas automáticas: la leyenda y los iconos aparecen cuando hay de los dos tipos.
  const hayFlexibles = props.turnos.some((t) => t.tipo === "flexible");
  if (props.turnos.length === 0) {
    return (
      <Aviso
        icono={CalendarX}
        titulo="Sin horas disponibles"
        texto="No hay horas libres en este consultorio en las próximas dos semanas."
      />
    );
  }
  return (
    <View style={{ gap: espacios.md }}>
      <View style={estilos.fila}>
        <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
          Día
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          Hora de Caracas
        </Texto>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: espacios.sm }}
      >
        {props.dias.map(([k, lista]) => {
          const activo = k === props.dia;
          return (
            <Pressable
              key={k}
              onPress={() => props.onDia(k)}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={`${formatoDiaSemana(lista[0].inicio)} ${formatoDiaMes(lista[0].inicio)}, ${lista.length} horas`}
              style={[estilos.dia, activo && estilos.diaActivo]}
            >
              <Texto
                variante="cuerpoSm"
                color={activo ? colores.sobreTintaSuave : colores.tenue}
              >
                {formatoDiaSemana(lista[0].inicio)}
              </Texto>
              <Texto
                variante="subtitulo"
                color={activo ? colores.sobreTinta : colores.tinta}
              >
                {formatoDiaMes(lista[0].inicio)}
              </Texto>
            </Pressable>
          );
        })}
      </ScrollView>
      {hayFlexibles ? (
        <View style={estilos.leyenda}>
          <View style={estilos.linea}>
            <Zap size={15} color={colores.tenue} strokeWidth={1.9} />
            <Texto variante="cuerpoSm" color={colores.tenue}>
              Se confirma al instante
            </Texto>
          </View>
          <View style={estilos.linea}>
            <Clock size={15} color={colores.tenue} strokeWidth={1.9} />
            <Texto variante="cuerpoSm" color={colores.tenue}>
              La confirma el médico
            </Texto>
          </View>
        </View>
      ) : null}
      <View style={estilos.horas}>
        {props.delDia.map((t) => {
          const activo = props.elegido?.inicio === t.inicio;
          const Icono = t.tipo === "automatica" ? Zap : Clock;
          return (
            <Pressable
              key={t.inicio}
              onPress={() => props.onHora(t)}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={`${formatoHora(t.inicio)}, ${t.tipo === "automatica" ? "se confirma al instante" : "la confirma el médico"}`}
              style={[estilos.hora, activo && estilos.horaActiva]}
            >
              {hayFlexibles ? (
                <Icono
                  size={15}
                  color={activo ? colores.tinta : colores.tenue}
                  strokeWidth={2}
                />
              ) : null}
              <Texto variante="encabezado" style={{ fontSize: 15.5 }}>
                {formatoHora(t.inicio)}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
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
    alignItems: "center",
    justifyContent: "center",
  },
  lavado: { height: 96 },
  consultorio: {
    backgroundColor: colores.superficie,
    borderRadius: radios.lg,
    borderWidth: 1.5,
    borderColor: colores.linea,
    padding: espacios.md,
  },
  consultorioActivo: { borderColor: colores.tinta },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colores.tenue,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  radioActivo: { borderColor: colores.tinta },
  radioPunto: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colores.tinta,
  },
  linea: { flexDirection: "row", alignItems: "center", gap: 5 },
  fila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  dia: {
    width: 72,
    minHeight: 70,
    borderRadius: radios.md,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
    alignItems: "center",
    justifyContent: "center",
  },
  diaActivo: { backgroundColor: colores.tinta, borderColor: colores.tinta },
  leyenda: { flexDirection: "row", flexWrap: "wrap", gap: espacios.md },
  horas: { flexDirection: "row", flexWrap: "wrap", gap: espacios.sm },
  hora: {
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  horaActiva: {
    backgroundColor: colores.agua,
    borderColor: colores.tinta,
    borderWidth: 1.5,
  },
  resumen: { flexDirection: "row", alignItems: "center", gap: 6 },
});
