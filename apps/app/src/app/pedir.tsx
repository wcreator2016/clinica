import { router, useFocusEffect } from 'expo-router';
import {
  Accessibility, Activity, Apple, ArrowRight, Baby, BadgeCheck, Bone, Brain, ChevronDown, ChevronRight, ChevronUp, CircleHelp, Droplets, Ear, Eye, Flower2,
  Hand, HandHeart, HeartPulse, House, type LucideIcon, MapPin, ScanLine, Search, Smile, Soup, Sparkles, Stethoscope, Syringe, UserRound, UserRoundX, Wind, WifiOff,
} from 'lucide-react-native';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, type ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { Especialidad, MedicoListado, Profesion, TasaBcv } from '@/api/cliente';
import { Aviso, Boton, Pantalla, Texto } from '@/componentes/base';
import { CabezaPaso, Chip, FilaChips, Precio, Retrato } from '@/componentes/cristal';
import { HojaFiltros, Opcion } from '@/componentes/directorio/hoja-filtros';
import { ListaEsqueleto } from '@/componentes/esqueleto';
import { VerMas } from '@/componentes/ver-mas';
import { useCiudad } from '@/datos/ciudad';
import { simple } from '@/datos/ciudades';
import { conHoraLibre, filtrarOpciones } from '@/datos/pedir-logica';
import { useTasa } from '@/datos/tasa';
import { conParametros, useDatos } from '@/datos/usar-datos';
import { ambar, bordeVidrio, colores, fuentes, verde } from '@/tema/tokens';
import { cuandoBreve, diaBreve } from '@/util/fechas';

/** Nombre corto e icono de cada profesión; las que no están aquí salen con el suyo del catálogo. */
const PROFESIONES: Record<string, { corto: string; icono: LucideIcon }> = {
  medicina: { corto: 'Médicos', icono: Stethoscope },
  odontologia: { corto: 'Odontología', icono: Smile },
  psicologia: { corto: 'Psicología', icono: HandHeart },
  fisioterapia: { corto: 'Fisioterapia', icono: Activity },
  'terapia-ocupacional': { corto: 'Terapia ocupacional', icono: Hand },
  enfermeria: { corto: 'Enfermería', icono: Syringe },
  radiologia: { corto: 'Imagen', icono: ScanLine },
};

const ICONOS: Record<string, LucideIcon> = {
  Cardiología: HeartPulse,
  Dermatología: Sparkles,
  Endocrinología: Droplets,
  Gastroenterología: Soup,
  'Ginecología y obstetricia': Flower2,
  'Medicina general': Stethoscope,
  'Medicina interna': UserRound,
  Neumología: Wind,
  Neurología: Brain,
  Nutrición: Apple,
  Oftalmología: Eye,
  Otorrinolaringología: Ear,
  Pediatría: Baby,
  Psiquiatría: HandHeart,
  Traumatología: Bone,
  Urología: Droplets,
};

/** Las más pedidas, las primeras a la vista. «Medicina general» tiene su propio botón encima. */
const PRIMERAS = ['Cardiología', 'Pediatría', 'Ginecología y obstetricia', 'Traumatología', 'Dermatología', 'Oftalmología', 'Medicina interna', 'Nutrición'];
const CORTAS: Record<string, string> = { 'Ginecología y obstetricia': 'Ginecología' };

interface Servicio {
  profesion: string;
  /** Sin especialidad: todos los de la profesión. */
  id: string | null;
  nombre: string;
}

/** Pedir una cita en dos pasos: qué necesitas y con quién. La hora se elige en la ficha. */
export default function PedirCita() {
  const [servicio, setServicio] = useState<Servicio | null>(null);
  // Se conserva al volver de los resultados.
  const [profesion, setProfesion] = useState('medicina');
  const vista = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => vista.current?.scrollTo({ y: 0, animated: false }), [servicio]);

  const volver = useCallback(() => {
    if (servicio) setServicio(null);
    else if (router.canGoBack()) router.back();
    else router.replace('/inicio');
    return true;
  }, [servicio]);
  // El botón «atrás» del teléfono retrocede un paso, no sale de golpe.
  useFocusEffect(
    useCallback(() => {
      const s = BackHandler.addEventListener('hardwareBackPress', volver);
      return () => s.remove();
    }, [volver]),
  );

  return (
    <Pantalla refDesplazable={vista}>
      <CabezaPaso paso={servicio ? 2 : 1} onVolver={volver} />
      {servicio ? <Resultados servicio={servicio} /> : <QueNecesitas profesion={profesion} onProfesion={setProfesion} onElegir={setServicio} />}
    </Pantalla>
  );
}

function QueNecesitas({ profesion, onProfesion, onElegir }: { profesion: string; onProfesion: (slug: string) => void; onElegir: (s: Servicio) => void }) {
  const profesiones = useDatos<Profesion[]>('/profesiones', 'No pudimos cargar esta pantalla.');
  const especialidades = useDatos<Especialidad[]>('/especialidades', 'No pudimos cargar esta pantalla.');
  const [texto, setTexto] = useState('');
  const [todas, setTodas] = useState(false);

  const error = profesiones.error ?? especialidades.error;
  if (error) return <SinCargar texto={error} onReintentar={() => (profesiones.recargar(), especialidades.recargar())} />;

  const listas = profesiones.datos !== null && especialidades.datos !== null;
  const todasEsp = especialidades.datos ?? [];
  const de = (slug: string) => todasEsp.filter((e) => e.profesion === slug);
  const elegir = (e: Especialidad) => onElegir({ profesion: e.profesion, id: e.id, nombre: e.nombre });
  const entera = (p: Profesion) => onElegir({ profesion: p.slug, id: null, nombre: p.plural });

  const buscado = simple(texto);
  const encontradas = buscado ? todasEsp.filter((e) => simple(e.nombre).includes(buscado)) : [];
  // Con un solo servicio, la profesión y la especialidad son lo mismo: basta una.
  const profEncontradas = buscado
    ? (profesiones.datos ?? []).filter((p) => (simple(p.nombre).includes(buscado) || simple(p.plural).includes(buscado)) && !encontradas.some((e) => e.nombre === p.nombre))
    : [];

  const propias = de(profesion);
  const actual = profesiones.datos?.find((p) => p.slug === profesion);
  const general = propias.find((e) => e.nombre === 'Medicina general');
  const primeras = PRIMERAS.map((x) => propias.find((e) => e.nombre === x)).filter((e): e is Especialidad => !!e);
  const conCuadricula = profesion === 'medicina' && primeras.length >= 4;

  return (
    <>
      <Texto variante="display" accessibilityRole="header">
        ¿Qué necesitas?
      </Texto>
      <View style={estilos.buscador}>
        <Search size={24} color={colores.tinta} strokeWidth={2} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Buscar especialidad"
          placeholderTextColor={colores.tenue}
          accessibilityLabel="Buscar especialidad o servicio"
          returnKeyType="search"
          style={estilos.entrada}
        />
      </View>

      {!listas ? (
        <ListaEsqueleto filas={5} alto={92} />
      ) : buscado ? (
        encontradas.length + profEncontradas.length > 0 ? (
          <View style={{ gap: 10 }}>
            {profEncontradas.map((p) => (
              <Fila key={p.slug} nombre={p.plural} icono={PROFESIONES[p.slug]?.icono} onPress={() => entera(p)} />
            ))}
            {encontradas.map((e) => (
              <Fila key={e.id} nombre={e.nombre} icono={ICONOS[e.nombre] ?? PROFESIONES[e.profesion]?.icono} onPress={() => elegir(e)} />
            ))}
          </View>
        ) : (
          <Aviso
            icono={Search}
            titulo="Sin resultados"
            accion={
              <Boton
                titulo="Buscar por nombre"
                variante="secundario"
                onPress={() => router.navigate({ pathname: '/buscar', params: { ver: 'medicos', q: texto.trim(), domicilio: '', foco: '1', t: String(Date.now()) } })}
              />
            }
          />
        )
      ) : (
        <>
          <FilaChips>
            {profesiones.datos?.map((p) => (
              <Chip
                key={p.slug}
                texto={PROFESIONES[p.slug]?.corto ?? p.nombre}
                activo={p.slug === profesion}
                onPress={() => {
                  // Odontología o Psicología solo tienen un servicio: no hay nada más que elegir.
                  if (de(p.slug).length <= 1) entera(p);
                  else onProfesion(p.slug);
                }}
              />
            ))}
          </FilaChips>
          {actual ? (
            <Pressable
              onPress={() => (general ? elegir(general) : entera(actual))}
              accessibilityRole="button"
              accessibilityLabel={`¿No sabes cuál? ${general ? 'Medicina general' : 'Ver todos'}`}
              style={({ pressed }) => [estilos.guia, pressed && { opacity: 0.8 }]}>
              <CircleHelp size={26} color={ambar.punto} strokeWidth={2.2} />
              <View style={{ flex: 1 }}>
                <Texto variante="cuerpoSm" color={ambar.texto}>
                  ¿No sabes cuál?
                </Texto>
                <Texto variante="encabezado">{general ? 'Medicina general' : 'Ver todos'}</Texto>
              </View>
              <ArrowRight size={22} color={colores.tinta} strokeWidth={2.2} />
            </Pressable>
          ) : null}
          {conCuadricula ? (
            <>
              <View style={estilos.cuadricula}>
                {primeras.map((e) => {
                  const Icono = ICONOS[e.nombre] ?? Stethoscope;
                  return (
                    <Pressable
                      key={e.id}
                      onPress={() => elegir(e)}
                      accessibilityRole="button"
                      accessibilityLabel={e.nombre}
                      style={({ pressed }) => [estilos.celda, pressed && { opacity: 0.8 }]}>
                      <Icono size={28} color={colores.aguaTexto} strokeWidth={2} />
                      <Texto variante="cuerpo" numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fuentes.semi }}>
                        {CORTAS[e.nombre] ?? e.nombre}
                      </Texto>
                    </Pressable>
                  );
                })}
              </View>
              <Boton
                titulo={todas ? 'Ver menos' : `Ver todas (${propias.length})`}
                icono={todas ? ChevronUp : ChevronDown}
                variante="secundario"
                compacto
                style={{ flexDirection: 'row-reverse' }}
                onPress={() => setTodas(!todas)}
              />
            </>
          ) : null}
          {todas || !conCuadricula ? (
            <View style={{ gap: 10 }}>
              {propias.map((e) => (
                <Fila key={e.id} nombre={e.nombre} icono={ICONOS[e.nombre] ?? PROFESIONES[e.profesion]?.icono} onPress={() => elegir(e)} />
              ))}
            </View>
          ) : null}
        </>
      )}
    </>
  );
}

function Fila({ nombre, icono: Icono = Accessibility, onPress }: { nombre: string; icono?: LucideIcon; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={nombre} style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.8 }]}>
      <Icono size={26} color={colores.aguaTexto} strokeWidth={2} />
      <Texto variante="encabezado" style={{ flex: 1 }}>
        {nombre}
      </Texto>
      <ChevronRight size={22} color={colores.tenue} strokeWidth={2} />
    </Pressable>
  );
}

function SinCargar({ texto, onReintentar }: { texto: string; onReintentar: () => void }) {
  return <Aviso icono={WifiOff} titulo="Algo falló" texto={texto} accion={<Boton titulo="Reintentar" variante="secundario" onPress={onReintentar} />} />;
}

const esHoy = (iso: string) => diaBreve(iso) === 'Hoy';

function Resultados({ servicio }: { servicio: Servicio }) {
  const { ciudad: suya } = useCiudad();
  // Se empieza por su ciudad; aquí puede mirar otra, o todas (`''`), sin cambiar la suya.
  const [otra, setOtra] = useState<string | null>(null);
  const ciudad = otra ?? suya ?? '';
  const [eligiendo, setEligiendo] = useState(false);
  const [hoy, setHoy] = useState(false);
  const [barato, setBarato] = useState(false);
  const [domicilio, setDomicilio] = useState(false);
  const tasa = useTasa();
  const ciudades = useDatos<string[]>(eligiendo ? '/ciudades' : null, 'No pudimos cargar las ciudades.');
  const consulta = { profesion: servicio.profesion, especialidad: servicio.id, ciudad };
  const lista = useDatos<MedicoListado[]>(conParametros('/medicos', { ...consulta, modalidad: domicilio ? 'domicilio' : null }), 'No pudimos cargar los profesionales.');

  const datos = lista.cargando ? null : lista.datos;
  const opciones = datos ? filtrarOpciones(datos, { hoy, barato }, esHoy) : null;
  // Un filtro sin nada detrás no se ofrece.
  const hayHoy = hoy || (datos !== null && conHoraLibre(datos).some((m) => esHoy(m.proximaHora!.inicio)));
  const hayCasa = domicilio || !!datos?.some((m) => m.aDomicilio);
  const filtrado = hoy || domicilio;
  const limpiar = () => {
    setHoy(false);
    setBarato(false);
    setDomicilio(false);
  };

  return (
    <>
      <View style={{ gap: 2 }}>
        <Texto variante="titulo" accessibilityRole="header">
          {servicio.nombre}
        </Texto>
        <Texto variante="cuerpo" color={colores.tenue} accessibilityLiveRegion="polite">
          {[ciudad || 'Venezuela', opciones?.length].filter((x) => x !== undefined).join(' · ')}
        </Texto>
      </View>
      <FilaChips>
        <Chip texto={ciudad || 'Ciudad'} icono={ChevronDown} onPress={() => setEligiendo(true)} />
        <Chip texto="Todos" activo={!hoy && !barato && !domicilio} onPress={limpiar} />
        {hayHoy ? <Chip texto="Hoy" punto={verde.punto} activo={hoy} onPress={() => setHoy(!hoy)} /> : null}
        <Chip texto="Menor precio" activo={barato} onPress={() => setBarato(!barato)} />
        {hayCasa ? <Chip texto="A domicilio" punto={ambar.punto} activo={domicilio} onPress={() => setDomicilio(!domicilio)} /> : null}
      </FilaChips>

      {lista.error ? (
        <SinCargar texto={lista.error} onReintentar={lista.recargar} />
      ) : opciones === null ? (
        <ListaEsqueleto filas={3} alto={230} />
      ) : opciones.length === 0 ? (
        <Aviso
          icono={UserRoundX}
          titulo="Sin horas libres"
          accion={
            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8 }}>
              {filtrado ? <Boton titulo="Limpiar filtros" onPress={limpiar} variante="utilidad" /> : null}
              <Boton titulo="Cambiar ciudad" icono={MapPin} variante={filtrado ? 'secundario' : 'utilidad'} onPress={() => setEligiendo(true)} />
            </View>
          }
        />
      ) : (
        <VerMas key={[ciudad, hoy, barato, domicilio].join('|')} lista={opciones} dibujar={(m) => <Tarjeta key={m.medicoId} m={m} tasa={tasa} />} />
      )}

      <HojaFiltros titulo="Ciudad" visible={eligiendo} onCerrar={() => setEligiendo(false)} textoVer="Listo">
        {ciudades.error ? <SinCargar texto={ciudades.error} onReintentar={ciudades.recargar} /> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['', ...(ciudades.datos ?? [])].map((c) => (
            <Opcion
              key={c}
              activo={c === ciudad}
              texto={c || 'Todas'}
              onPress={() => {
                setOtra(c);
                setEligiendo(false);
              }}
            />
          ))}
        </View>
      </HojaFiltros>
    </>
  );
}

function Tarjeta({ m, tasa }: { m: MedicoListado; tasa: TasaBcv | null }) {
  const inicio = m.proximaHora!.inicio;
  const cuando = cuandoBreve(inicio);
  const casa = m.modalidad === 'domicilio';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/medico/[id]', params: { id: m.medicoId, mc: m.medicoConsultorioId } })}
      accessibilityRole="button"
      accessibilityLabel={`${m.nombre}. ${casa ? 'A domicilio' : m.consultorioNombre}. ${cuando}. Ver horarios`}
      style={({ pressed }) => [estilos.tarjeta, pressed && { opacity: 0.85 }]}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View>
          <Retrato nombre={m.nombre} fotoUrl={m.fotoUrl} tamano={60} />
          <View style={estilos.sello}>
            <BadgeCheck size={22} color={colores.superficie} fill={verde.punto} strokeWidth={2} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="encabezado">{m.nombre}</Texto>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {casa ? <House size={18} color={ambar.punto} strokeWidth={2.2} /> : null}
            <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
              {casa ? `A domicilio${m.ciudad ? ` · ${m.ciudad}` : ''}` : m.consultorioNombre}
            </Texto>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: esHoy(inicio) ? verde.punto : colores.tenue }} />
        <Texto variante="cuerpo" color={esHoy(inicio) ? verde.texto : colores.tinta} style={{ fontFamily: fuentes.semi }}>
          {cuando}
        </Texto>
      </View>
      <Precio usd={m.precioUsd} tasa={tasa} />
      <Boton titulo="Ver horarios" icono={ArrowRight} variante="secundario" compacto soloVisual style={{ flexDirection: 'row-reverse' }} onPress={() => undefined} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  buscador: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  entrada: { flex: 1, minHeight: 56, fontFamily: fuentes.media, fontSize: 18, color: colores.tinta },
  guia: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: ambar.borde,
    backgroundColor: ambar.fondo,
  },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  celda: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 100,
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  fila: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
  tarjeta: { gap: 12, padding: 18, borderRadius: 24, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  sello: { position: 'absolute', right: -4, bottom: -2 },
});
