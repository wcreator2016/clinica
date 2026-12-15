import { router, useLocalSearchParams } from "expo-router";
import {
  Building2,
  CalendarCheck2,
  CalendarX,
  ChevronLeft,
  CircleCheck,
  Clock,
  Home,
  MapPin,
  Navigation,
  UserRoundX,
  WifiOff,
  Zap,
} from "lucide-react-native";
import { type ComponentRef, type ReactNode, type RefObject, useRef } from "react";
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
  type PerfilMedico,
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
import { DireccionDomicilioNativa } from "@/componentes/medico/direccion-domicilio";
import { Iniciales } from "@/componentes/tarjeta-medico";
import { PaginaWeb } from "@/componentes/web/marco";
import { useReservaMedico } from "@/datos/reserva-medico";
import { useTasa } from "@/datos/tasa";
import { colores, espacios, fuentes, lavadoDe, radios } from "@/tema/tokens";
import {
  formatoDiaMes,
  formatoDiaSemana,
  formatoFechaHora,
  formatoHora,
} from "@/util/fechas";
import { formatoPrecio } from "@/util/precio";
import { abrirRuta } from "@/util/ruta";

const ES_WEB = Platform.OS === "web";

/** Perfil público del médico: datos, consultorios y horas libres, sin iniciar sesión. */
export default function PerfilMedicoPantalla() {
  // `mc` y `hora` llegan al volver del acceso: la hora que la persona eligió antes de entrar.
  const { id, mc, hora } = useLocalSearchParams<{
    id: string;
    mc?: string;
    hora?: string;
  }>();
  const r = useReservaMedico(id, mc, hora);
  const { perfil, tasa, mcId, consultorio, turnos, dias, dia, delDia, elegido } = r;
  const { horaPerdida, motivo, setMotivo, enviando, error, hecha, reservar, textoBoton } = r;
  const { width } = useWindowDimensions();
  const dosColumnas = ES_WEB && width >= 1100;
  // En el móvil el botón del pie, sin hora elegida, lleva hasta las horas.
  const desplazable = useRef<ComponentRef<typeof ScrollView>>(null);
  const yHoras = useRef(0);
  const irAHoras = () =>
    desplazable.current?.scrollTo({ y: Math.max(0, yHoras.current - 12), animated: true });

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
              ? `${formatoFechaHora(hecha.inicio)} con ${medico.nombre} ${r.aDomicilio ? `a domicilio, en ${r.direcciones?.find((d) => d.id === r.direccionId)?.nombre ?? "tu dirección"}` : `en ${consultorio?.nombre ?? "su consultorio"}`}.`
              : `El profesional confirmará antes del ${formatoFechaHora(hecha.venceEn as string)}. Te avisaremos en la bandeja.`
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
              : "la confirma el profesional"}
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
      {ES_WEB ? (
        <Boton
          titulo={r.fueraDeZona ? "Elige una dirección dentro de la zona" : textoBoton}
          onPress={reservar}
          cargando={enviando}
          desactivado={!elegido || r.fueraDeZona}
        />
      ) : (
        <Boton
          titulo={
            r.fueraDeZona
              ? "Elige una dirección dentro de la zona"
              : elegido
                ? textoBoton
                : "Reservar cita"
          }
          icono={CalendarCheck2}
          onPress={elegido ? reservar : irAHoras}
          cargando={enviando}
          desactivado={r.fueraDeZona}
          style={{ minHeight: 58, borderRadius: radios.completo }}
          etiquetaAccesible={
            elegido ? undefined : "Reservar cita: ir a los días y horas libres"
          }
        />
      )}
    </View>
  );

  const cabecera = <CabeceraPerfil medico={medico} />;
  const lugares = (
    <ListaConsultorios
      consultorios={medico.consultorios}
      elegido={mcId}
      tasa={tasa}
      onElegir={r.elegirConsultorio}
    />
  );
  const horas = (
    <SelectorHoras
      turnos={turnos}
      error={r.errorHoras}
      onReintentar={() => void r.cargarHoras()}
      dias={dias}
      dia={dia}
      delDia={delDia}
      elegido={elegido}
      onDia={r.elegirDia}
      onHora={r.elegirHora}
    />
  );
  // A domicilio: dónde atenderán al paciente.
  const pasoDireccion = r.aDomicilio ? (
    <View style={{ gap: espacios.sm }}>
      <Texto variante="subtitulo" accessibilityRole="header">
        ¿Dónde te atienden?
      </Texto>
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
    </View>
  ) : null;
  const campoMotivo =
    turnos && turnos.length > 0 ? (
      <Campo
        etiqueta="Motivo de la consulta (opcional)"
        placeholder="Cuéntale brevemente al profesional"
        ayuda="Si la cita es para otra persona, indica aquí su nombre."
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
            {pasoDireccion}
            {campoMotivo}
            {resumen}
          </Tarjeta>
        </View>
      </PaginaWeb>
    );
  }

  return (
    <Envoltura
      refDesplazable={desplazable}
      pie={
        <View style={{ width: "100%", maxWidth: 720, alignSelf: "center" }}>
          {resumen}
        </View>
      }
    >
      <BotonVolver />
      {cabecera}
      {lugares}
      <View onLayout={(e) => (yHoras.current = e.nativeEvent.layout.y)}>
        <Texto variante="subtitulo" accessibilityRole="header">
          Elige tu hora
        </Texto>
      </View>
      {horas}
      {pasoDireccion}
      {campoMotivo ? <Tarjeta>{campoMotivo}</Tarjeta> : null}
      {ES_WEB ? <Tarjeta>{resumen}</Tarjeta> : null}
    </Envoltura>
  );
}

/** Fuera del componente para que no se vuelva a montar en cada tecla (perdería el foco). */
function Envoltura({
  children,
  pie,
  refDesplazable,
}: {
  children: ReactNode;
  pie?: ReactNode;
  refDesplazable?: RefObject<ComponentRef<typeof ScrollView> | null>;
}) {
  return ES_WEB ? (
    <PaginaWeb>{children}</PaginaWeb>
  ) : (
    <Pantalla pie={pie} refDesplazable={refDesplazable}>
      {children}
    </Pantalla>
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
          : `Dónde atiende · ${consultorios.length} opciones`}
      </Texto>
      {consultorios.map((c) => {
        const activo = c.medicoConsultorioId === elegido;
        const casa = c.modalidad === "domicilio";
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
                  {casa ? (
                    <Home size={14} color={colores.tenue} strokeWidth={1.9} />
                  ) : (
                    <MapPin size={14} color={colores.tenue} strokeWidth={1.9} />
                  )}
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
              {/* A domicilio no hay a dónde ir: es el profesional quien llega. */}
              {!casa ? (
                <Boton
                  titulo="Cómo llegar"
                  icono={Navigation}
                  variante="secundario"
                  compacto
                  onPress={() => abrirRuta(c.lat, c.lng)}
                />
              ) : null}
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
        texto="No hay horas libres aquí en las próximas dos semanas."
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
                color={activo ? colores.sobreAgua : colores.tenue}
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
              La confirma el profesional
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
              accessibilityLabel={`${formatoHora(t.inicio)}, ${t.tipo === "automatica" ? "se confirma al instante" : "la confirma el profesional"}`}
              style={[estilos.hora, activo && estilos.horaActiva]}
            >
              {hayFlexibles ? (
                <Icono
                  size={15}
                  color={activo ? colores.sobreAgua : colores.tenue}
                  strokeWidth={2}
                />
              ) : null}
              <Texto variante="encabezado" color={activo ? colores.sobreAgua : undefined} style={{ fontSize: 15.5 }}>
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
  diaActivo: { backgroundColor: colores.relleno, borderColor: colores.relleno },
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
    borderColor: colores.agua,
    borderWidth: 1.5,
  },
  resumen: { flexDirection: "row", alignItems: "center", gap: 6 },
});
