import { router, useFocusEffect } from 'expo-router';
import { Activity, Bone, CircleHelp, Hand, HandHeart, MapPin, Search, Smile, Stethoscope, Syringe, UserRoundX, WifiOff } from 'lucide-react-native';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, type ScrollView, StyleSheet, View } from 'react-native';
import { type Especialidad, type MedicoListado, pedir, type PerfilCuenta, type Profesion } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { OpcionGrande, Retrato, Volver } from '@/componentes/cristal';
import { conHoraLibre } from '@/datos/pedir-logica';
import { conParametros, useDatos } from '@/datos/usar-datos';
import { useTasa } from '@/datos/tasa';
import { useSesion } from '@/sesion/sesion';
import { bordeVidrio, colores } from '@/tema/tokens';
import { diaHablado, horaHablada } from '@/util/fechas';
import { precioHablado } from '@/util/precio';

/** Nombre sencillo e icono de cada profesión; las que no están aquí salen con el suyo del catálogo. */
const PROFESIONES: Record<string, { titulo: string; icono: typeof Stethoscope }> = {
  medicina: { titulo: 'Un médico', icono: Stethoscope },
  odontologia: { titulo: 'Un dentista', icono: Smile },
  psicologia: { titulo: 'Un psicólogo', icono: HandHeart },
  fisioterapia: { titulo: 'Fisioterapia', icono: Activity },
  'terapia-ocupacional': { titulo: 'Terapia ocupacional', icono: Hand },
  enfermeria: { titulo: 'Enfermería', icono: Syringe },
  radiologia: { titulo: 'Rayos X o ecografía', icono: Bone },
};

/** Qué atiende cada especialidad, sin palabras técnicas. */
const EN_SENCILLO: Record<string, string> = {
  Cardiología: 'El corazón y la tensión',
  Dermatología: 'La piel, el pelo y las uñas',
  Endocrinología: 'La diabetes y la tiroides',
  Gastroenterología: 'El estómago y la digestión',
  'Ginecología y obstetricia': 'La mujer y el embarazo',
  'Medicina general': 'Para empezar, si no sabes a cuál ir',
  'Medicina interna': 'Enfermedades de los adultos',
  Neumología: 'Los pulmones y la respiración',
  Neurología: 'El cerebro y los nervios',
  Nutrición: 'La alimentación y el peso',
  Oftalmología: 'Los ojos y la vista',
  Otorrinolaringología: 'Los oídos, la nariz y la garganta',
  Pediatría: 'Los niños',
  Psiquiatría: 'El ánimo y la mente',
  Traumatología: 'Los huesos y las articulaciones',
  Urología: 'Los riñones, la orina y la próstata',
};

type Servicio = { id: string | null; nombre: string };

/** Pedir una cita paso a paso: qué necesitas, en qué ciudad y con quién. La hora se elige en la ficha. */
export default function PedirCita() {
  const { token } = useSesion();
  const [profesion, setProfesion] = useState<Profesion | null>(null);
  const [servicioElegido, setServicio] = useState<Servicio | null>(null);
  const [ciudad, setCiudad] = useState<string | null>(null);
  const [cambiandoCiudad, setCambiandoCiudad] = useState(false);
  const [n, setN] = useState(0);
  const vista = useRef<ComponentRef<typeof ScrollView>>(null);

  const profesiones = useDatos<Profesion[]>('/profesiones', 'No pudimos cargar esta pantalla.');
  const ciudades = useDatos<string[]>('/ciudades', 'No pudimos cargar las ciudades.');
  const servicios = useDatos<Especialidad[]>(profesion ? conParametros('/especialidades', { profesion: profesion.slug }) : null);
  // Mientras cambia de profesión, `datos` aún puede ser de la anterior.
  const propios = servicios.cargando ? null : servicios.datos;
  // Con un solo servicio (Odontología, Psicología) no hay nada que elegir.
  const unico = !!profesion && !!propios && propios.length <= 1;
  const servicio: Servicio | null = servicioElegido ?? (unico && profesion ? { id: null, nombre: profesion.nombre } : null);
  const lista = useDatos<MedicoListado[]>(
    profesion && servicio && ciudad
      ? conParametros('/medicos', { profesion: profesion.slug, especialidad: servicio.id, ciudad })
      : null,
    'No pudimos cargar los profesionales.',
  );
  const tasa = useTasa();

  // Con cuenta, se empieza por la ciudad del perfil y no se pregunta.
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    pedir<PerfilCuenta>('/perfil', { token }).then(
      (p) => vigente && setCiudad((c) => c ?? p.ciudad ?? null),
      () => undefined,
    );
    return () => {
      vigente = false;
    };
  }, [token]);

  const paso = !profesion ? 'que' : !servicio ? 'servicio' : !ciudad || cambiandoCiudad ? 'ciudad' : 'quien';
  useEffect(() => vista.current?.scrollTo({ y: 0, animated: false }), [paso]);

  const volver = useCallback(() => {
    if (paso === 'que') {
      if (router.canGoBack()) router.back();
      else router.replace('/inicio');
    } else if (cambiandoCiudad) setCambiandoCiudad(false);
    else {
      if (paso === 'servicio' || unico) setProfesion(null);
      setServicio(null);
      setN(0);
    }
    return true;
  }, [paso, cambiandoCiudad, unico]);
  // El botón «atrás» del teléfono retrocede un paso, no sale de golpe.
  useFocusEffect(
    useCallback(() => {
      const s = BackHandler.addEventListener('hardwareBackPress', volver);
      return () => s.remove();
    }, [volver]),
  );

  const error = profesiones.error ?? (paso === 'servicio' ? servicios.error : paso === 'ciudad' ? ciudades.error : paso === 'quien' ? lista.error : null);
  if (error) {
    return (
      <Pantalla>
        <Volver onPress={volver} />
        <Aviso
          icono={WifiOff}
          titulo="Algo falló"
          texto={error}
          accion={
            <Boton
              titulo="Intentar otra vez"
              onPress={() => {
                profesiones.recargar();
                ciudades.recargar();
                servicios.recargar();
                lista.recargar();
              }}
            />
          }
        />
      </Pantalla>
    );
  }

  if (paso === 'que') {
    return (
      <Pantalla refDesplazable={vista}>
        <Volver onPress={volver} />
        <Titulo>¿Qué necesitas?</Titulo>
        {profesiones.datos === null ? <Cargando /> : null}
        {profesiones.datos?.map((p) => (
          <OpcionGrande key={p.slug} titulo={PROFESIONES[p.slug]?.titulo ?? p.nombre} icono={PROFESIONES[p.slug]?.icono ?? Stethoscope} onPress={() => setProfesion(p)} />
        ))}
        <Boton
          titulo="Buscar por nombre"
          icono={Search}
          variante="secundario"
          onPress={() => router.navigate({ pathname: '/buscar', params: { ver: 'medicos', domicilio: '', foco: '1', t: String(Date.now()) } })}
        />
      </Pantalla>
    );
  }

  if (paso === 'servicio') {
    const general = profesion?.slug === 'medicina' ? propios?.find((e) => e.nombre === 'Medicina general') : undefined;
    return (
      <Pantalla refDesplazable={vista}>
        <Volver onPress={volver} />
        <Titulo>{profesion?.slug === 'medicina' ? '¿Qué médico buscas?' : '¿Para qué lo necesitas?'}</Titulo>
        {propios === null ? (
          <Cargando />
        ) : (
          <>
            <OpcionGrande
              titulo="No estoy seguro"
              detalle={general ? 'Empieza por medicina general.' : 'Te mostramos a todos.'}
              icono={CircleHelp}
              onPress={() => setServicio(general ? { id: general.id, nombre: general.nombre } : { id: null, nombre: profesion?.nombre ?? '' })}
            />
            {propios.map((e) => (
              <OpcionGrande key={e.id} titulo={e.nombre} detalle={EN_SENCILLO[e.nombre]} onPress={() => setServicio({ id: e.id, nombre: e.nombre })} />
            ))}
          </>
        )}
      </Pantalla>
    );
  }

  if (paso === 'ciudad') {
    return (
      <Pantalla refDesplazable={vista}>
        <Volver onPress={volver} />
        <Titulo>¿En qué ciudad?</Titulo>
        {ciudades.datos === null ? <Cargando /> : null}
        {ciudades.datos?.map((c) => (
          <OpcionGrande
            key={c}
            titulo={c}
            icono={MapPin}
            elegida={c === ciudad}
            onPress={() => {
              setCiudad(c);
              setCambiandoCiudad(false);
              setN(0);
            }}
          />
        ))}
      </Pantalla>
    );
  }

  const medicos = lista.cargando || !lista.datos ? null : conHoraLibre(lista.datos);
  const botonCiudad = <Boton titulo={`Cambiar de ciudad (${ciudad})`} icono={MapPin} variante="secundario" compacto onPress={() => setCambiandoCiudad(true)} />;
  if (medicos === null) {
    return (
      <Pantalla>
        <Volver onPress={volver} />
        <Cargando />
      </Pantalla>
    );
  }
  if (medicos.length === 0) {
    return (
      <Pantalla>
        <Volver onPress={volver} />
        <Aviso icono={UserRoundX} titulo={`No hay horas libres en ${ciudad}`} texto={`${servicio?.nombre}. Prueba en otra ciudad.`} />
        <Boton titulo="Elegir otra ciudad" icono={MapPin} onPress={() => setCambiandoCiudad(true)} />
      </Pantalla>
    );
  }
  const m = medicos[n % medicos.length];
  const h = horaHablada(m.proximaHora!.inicio);
  const precio = precioHablado(m.precioUsd, tasa);
  const elegir = () => router.push({ pathname: '/medico/[id]', params: { id: m.medicoId, mc: m.medicoConsultorioId } });
  return (
    <Pantalla
      refDesplazable={vista}
      pie={
        <View style={{ gap: 12 }}>
          <Boton titulo={`Sí, con ${m.nombre.split(' ')[0]}`} onPress={elegir} />
          {medicos.length > 1 ? (
            <Boton titulo="Ver otro" variante="secundario" onPress={() => setN((v) => (v + 1) % medicos.length)} etiquetaAccesible="Ver otro profesional" />
          ) : null}
        </View>
      }>
      <Volver onPress={volver} />
      <Titulo>¿Te gusta esta opción?</Titulo>
      <View style={estilos.ficha} accessible accessibilityLiveRegion="polite">
        <Retrato nombre={m.nombre} tamano={104} />
        <Texto variante="titulo" style={estilos.centro}>
          {m.nombre}
        </Texto>
        <Texto variante="cuerpo" color={colores.tenue} style={estilos.centro}>
          {servicio?.id ? servicio.nombre : m.especialidades.slice(0, 2).join(' y ') || m.profesion}
        </Texto>
        <Texto variante="subtitulo" style={[estilos.centro, { marginTop: 6 }]}>
          {`${diaHablado(m.proximaHora!.inicio)}, ${h.reloj} ${h.parte}`}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue} style={estilos.centro}>
          {m.modalidad === 'domicilio' ? 'Va a tu casa' : m.consultorioNombre}
        </Texto>
        <Texto variante="cuerpo" style={estilos.centro}>
          {precio}
        </Texto>
      </View>
      {medicos.length > 1 ? (
        <Texto variante="cuerpoSm" color={colores.tenue} style={estilos.centro}>
          {`Opción ${(n % medicos.length) + 1} de ${medicos.length}`}
        </Texto>
      ) : null}
      {botonCiudad}
    </Pantalla>
  );
}

function Titulo({ children }: { children: string }) {
  return (
    <Texto variante="display" accessibilityRole="header">
      {children}
    </Texto>
  );
}

const estilos = StyleSheet.create({
  ficha: {
    alignItems: 'center',
    gap: 6,
    padding: 22,
    borderRadius: 36,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
  },
  centro: { textAlign: 'center' },
});
