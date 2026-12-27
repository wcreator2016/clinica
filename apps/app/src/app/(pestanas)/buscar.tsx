import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, Map as IconoMapa, MapPin, Search, SearchX, SlidersHorizontal, WifiOff, X } from 'lucide-react-native';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, TextInput, View } from 'react-native';
import { Pestanas } from '@/componentes/app';
import { Aviso, Boton, Pantalla, Texto } from '@/componentes/base';
import { BotonRedondo, Chip, FilaChips, Volver } from '@/componentes/cristal';
import { GrupoFiltro, HojaFiltros, Opcion } from '@/componentes/directorio/hoja-filtros';
import { ListaEsqueleto } from '@/componentes/esqueleto';
import { abrirClinica, abrirLugar, TarjetaLugarApp } from '@/componentes/lugar-app';
import { TarjetaMedicoApp } from '@/componentes/tarjeta-medico-app';
import { VerMas } from '@/componentes/ver-mas';
import { useCiudad } from '@/datos/ciudad';
import { esVista, useDirectorio, type Vista, vistas } from '@/datos/directorio';
import { estadoHorario, metrosEntre, porCercania } from '@/datos/horario-texto';
import { useInventario } from '@/datos/inventario';
import { useTasa } from '@/datos/tasa';
import { useUbicacion } from '@/datos/ubicacion';
import { useSesion } from '@/sesion/sesion';
import { crearEstilos } from '@/tema/estilos';
import { ambar, bordeVidrio, colores, fuentes, verde } from '@/tema/tokens';

const DIAGNOSTICO = [
  ['laboratorio', 'Laboratorios'],
  ['imagen', 'Rayos X'],
] as const;

/** Con qué filtro se abre el mapa desde cada lista. */
const EN_MAPA: Record<Vista, string> = { medicos: 'consultorio', clinicas: 'clinica', farmacias: 'farmacia', laboratorios: 'laboratorio' };

const TITULO: Record<Vista, string> = { medicos: 'Profesionales', clinicas: 'Clínicas', farmacias: 'Farmacias', laboratorios: 'Exámenes' };

/**
 * Directorio de la app. Desde los accesos de Inicio («Farmacias», «Clínicas»…) enseña solo esa lista,
 * empezando por la ciudad de la persona; para buscar por nombre, deja elegir la categoría.
 */
export default function Buscar() {
  // Llegan desde los bloques de Inicio; `t` marca cada toque.
  const { ver, domicilio, foco, t } = useLocalSearchParams<{ ver?: string; domicilio?: string; foco?: string; t?: string }>();
  const [vista, setVista] = useState<Vista>('medicos');
  const [q, setQ] = useState('');
  const { ciudad: ciudadPerfil } = useCiudad();
  const [profesion, setProfesion] = useState<string | null>(null);
  const [especialidad, setEspecialidad] = useState<string | null>(null);
  const [ciudad, setCiudad] = useState<string | null>(null);
  const [aDomicilio, setADomicilio] = useState(false);
  const [diagnostico, setDiagnostico] = useState<'laboratorio' | 'imagen' | null>(null);
  const [hoja, setHoja] = useState<'ciudad' | 'filtros' | null>(null);
  const [soloAbiertos, setSoloAbiertos] = useState(false);
  const [siempre, setSiempre] = useState(false);
  const [cerca, setCerca] = useState(false);
  const [avisoUbicacion, setAvisoUbicacion] = useState<string | null>(null);
  const { yo, ubicando, ubicar } = useUbicacion();
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);

  const d = useDirectorio(vista, { q, profesion, especialidad, ciudad, aDomicilio, diagnostico });
  const tasa = useTasa();
  const inventario = useInventario();
  const { usuario } = useSesion();
  /** Se llegó a una lista concreta desde Inicio: no hay que elegir categoría. */
  const guiada = (esVista(ver) && ver !== 'medicos') || domicilio === '1';
  const enLaBarra = usuario?.rol === 'medico' || usuario?.rol === 'negocio';
  const profesionElegida = d.profesiones.find((p) => p.slug === profesion) ?? null;
  const deLugares = vista === 'farmacias' || vista === 'laboratorios';
  // Abierto, 24 horas y cercanía se deciden en el teléfono: la ubicación no sale de él.
  const lugares = (() => {
    if (!d.lugares) return null;
    const con = d.lugares.filter((l) => {
      const e = estadoHorario(l.horario);
      return (!soloAbiertos || e === 'abierto' || e === '24h') && (!siempre || e === '24h');
    });
    return cerca && yo ? porCercania(con, yo) : con;
  })();
  const clinicas = (() => {
    if (!d.clinicas) return null;
    const con = d.clinicas.map((c) => {
      const puntos = yo ? porCercania(c.puntos ?? [], yo) : (c.puntos ?? []);
      // Con varias sedes y sin saber cuál le queda cerca, se elige en la ficha.
      const sede = puntos.length === 1 || yo ? (puntos[0] ?? null) : null;
      return { ...c, sede, metros: yo && sede ? metrosEntre(yo, sede) : null };
    });
    return cerca && yo ? con.sort((a, b) => (a.metros ?? Infinity) - (b.metros ?? Infinity)) : con;
  })();
  const lista = vista === 'medicos' ? d.medicos : vista === 'clinicas' ? clinicas : lugares;
  // Un filtro sin nada detrás no se ofrece.
  const hayHorarios = deLugares && (soloAbiertos || !!d.lugares?.some((l) => estadoHorario(l.horario) !== null));
  const haySiempre = deLugares && (siempre || !!d.lugares?.some((l) => estadoHorario(l.horario) === '24h'));

  const ponerCerca = async () => {
    setAvisoUbicacion(null);
    if (cerca || yo) {
      setCerca(!cerca);
      return;
    }
    const r = await ubicar();
    if ('error' in r) setAvisoUbicacion(r.error);
    else setCerca(true);
  };

  const elegirProfesion = (p: string | null) => {
    setProfesion(p);
    setEspecialidad(null);
  };
  /** Quita los filtros; la ciudad se cambia aparte. */
  const limpiar = () => {
    elegirProfesion(null);
    setADomicilio(false);
    setDiagnostico(null);
    setSoloAbiertos(false);
    setSiempre(false);
    setCerca(false);
    setAvisoUbicacion(null);
  };
  const elegirVista = (v: Vista) => {
    setVista(v);
    // La ciudad vale para todas las categorías; lo demás, no.
    limpiar();
  };

  const [tocado, setTocado] = useState<string | undefined>(undefined);
  if (t !== tocado) {
    setTocado(t);
    setVista(esVista(ver) ? ver : 'medicos');
    setQ('');
    limpiar();
    setADomicilio(domicilio === '1');
    setCiudad((esVista(ver) && ver !== 'medicos') || domicilio === '1' ? ciudadPerfil : null);
  }
  useEffect(() => {
    if (foco !== '1') return;
    // Espera a que la pestaña esté a la vista: antes, Android no abre el teclado.
    const espera = setTimeout(() => entrada.current?.focus(), 250);
    return () => clearTimeout(espera);
  }, [foco, t]);

  const nombreEspecialidad = d.especialidades.find((e) => e.id === especialidad)?.nombre;
  const filtrado = aDomicilio || !!profesionElegida || !!nombreEspecialidad || !!diagnostico || soloAbiertos || siempre;
  const titulo = domicilio === '1' && vista === 'medicos' ? 'A domicilio' : guiada ? TITULO[vista] : 'Buscar';

  /** Otra búsqueda, otra lista: vuelve a empezar por las diez primeras. */
  const clave = [vista, q, profesion, especialidad, ciudad, aDomicilio, diagnostico, soloAbiertos, siempre, cerca].join('|');

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {enLaBarra ? null : <Volver />}
        <View style={{ flex: 1 }}>
          <Texto variante="titulo" accessibilityRole="header">
            {titulo}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue} accessibilityLiveRegion="polite">
            {[ciudad ?? 'Venezuela', d.cargando || d.error ? null : lista?.length].filter((x) => x !== null && x !== undefined).join(' · ')}
          </Texto>
        </View>
        {aDomicilio || enLaBarra ? null : (
          <BotonRedondo
            icono={IconoMapa}
            etiqueta="Ver en el mapa"
            onPress={() =>
              router.navigate({
                pathname: '/mapa',
                params: { tipo: diagnostico === 'imagen' ? 'imagen' : EN_MAPA[vista], ciudad: ciudad ?? '', t: String(Date.now()) },
              })
            }
          />
        )}
      </View>

      {guiada ? null : <Pestanas opciones={vistas.map((v) => ({ id: v.id, texto: TITULO[v.id] }))} activa={vista} onCambio={elegirVista} />}

      <View style={estilos.buscador}>
        <Search size={24} color={colores.tinta} strokeWidth={2.1} />
        <TextInput
          ref={entrada}
          value={q}
          onChangeText={setQ}
          placeholder="Buscar por nombre"
          placeholderTextColor={colores.tenue}
          accessibilityLabel={`Buscar por nombre en ${TITULO[vista]}`}
          returnKeyType="search"
          style={estilos.entrada}
        />
        {q ? (
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar lo escrito" hitSlop={16}>
            <X size={24} color={colores.tinta} strokeWidth={2.1} />
          </Pressable>
        ) : null}
      </View>

      <FilaChips>
        <Chip
          texto={ciudad ?? 'Ciudad'}
          icono={ChevronDown}
          onPress={() => {
            Keyboard.dismiss();
            setHoja('ciudad');
          }}
        />
        {vista === 'medicos' ? (
          <>
            {inventario.domicilio && !guiada ? <Chip texto="A domicilio" punto={ambar.punto} activo={aDomicilio} icono={aDomicilio ? X : undefined} onPress={() => setADomicilio(!aDomicilio)} /> : null}
            <Chip
              texto={nombreEspecialidad ?? profesionElegida?.plural ?? 'Profesión'}
              icono={SlidersHorizontal}
              activo={!!profesionElegida}
              onPress={() => {
                Keyboard.dismiss();
                setHoja('filtros');
              }}
            />
          </>
        ) : null}
        {hayHorarios ? <Chip texto="Abiertas" punto={verde.punto} activo={soloAbiertos} icono={soloAbiertos ? X : undefined} onPress={() => setSoloAbiertos(!soloAbiertos)} /> : null}
        {haySiempre ? <Chip texto="24 horas" activo={siempre} icono={siempre ? X : undefined} onPress={() => setSiempre(!siempre)} /> : null}
        {vista === 'medicos' ? null : <Chip texto={ubicando ? 'Buscándote…' : 'Más cerca'} activo={cerca} icono={cerca ? X : undefined} onPress={() => void ponerCerca()} />}
        {vista === 'laboratorios' && (inventario.imagen || diagnostico)
          ? DIAGNOSTICO.map(([id, texto]) => <Chip key={id} texto={texto} activo={diagnostico === id} icono={diagnostico === id ? X : undefined} onPress={() => setDiagnostico(diagnostico === id ? null : id)} />)
          : null}
      </FilaChips>
      {avisoUbicacion ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {avisoUbicacion}
        </Texto>
      ) : null}

      {d.error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar la lista"
          texto={d.error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void d.recargar()} />}
        />
      ) : d.cargando || lista === null ? (
        <ListaEsqueleto filas={4} alto={vista === 'medicos' ? 200 : 104} />
      ) : lista.length === 0 ? (
        <Aviso
          icono={SearchX}
          titulo="Sin resultados"
          accion={
            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8 }}>
              {filtrado || q ? (
                <Boton
                  titulo="Limpiar filtros"
                  variante="utilidad"
                  onPress={() => {
                    limpiar();
                    setQ('');
                  }}
                />
              ) : null}
              <Boton titulo="Cambiar ciudad" icono={MapPin} variante={filtrado || q ? 'secundario' : 'utilidad'} onPress={() => setHoja('ciudad')} />
            </View>
          }
        />
      ) : vista === 'medicos' ? (
        <VerMas key={clave} lista={d.medicos ?? []} dibujar={(m) => <TarjetaMedicoApp key={m.medicoConsultorioId} m={m} tasa={tasa} conServicio />} />
      ) : vista === 'clinicas' ? (
        <VerMas
          key={clave}
          lista={clinicas ?? []}
          dibujar={(c) => (
            <TarjetaLugarApp
              key={c.slug}
              nombre={c.nombre}
              detalle={[c.sedes > 1 ? `${c.sedes} sedes` : null, `${c.medicos} ${c.medicos === 1 ? 'médico' : 'médicos'}`].filter(Boolean).join(' · ')}
              direccion={c.sede?.direccion ?? c.ciudades.join(', ')}
              metros={c.metros}
              destino={c.sede}
              onPress={() => abrirClinica(c.slug)}
            />
          )}
        />
      ) : (
        <VerMas
          key={clave}
          lista={lugares ?? []}
          dibujar={(l) => (
            <TarjetaLugarApp
              key={l.slug}
              nombre={l.nombre}
              direccion={l.direccion}
              horario={l.horario}
              metros={yo ? metrosEntre(yo, l) : null}
              destino={l}
              onPress={() => abrirLugar(l.slug)}
            />
          )}
        />
      )}

      <HojaFiltros titulo="Ciudad" visible={hoja === 'ciudad'} onCerrar={() => setHoja(null)} textoVer="Listo">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[null, ...d.ciudades].map((c) => (
            <Opcion
              key={c ?? ''}
              activo={ciudad === c}
              texto={c ?? 'Todas'}
              onPress={() => {
                setCiudad(c);
                setHoja(null);
              }}
            />
          ))}
        </View>
      </HojaFiltros>

      <HojaFiltros
        titulo="Profesión"
        visible={hoja === 'filtros'}
        onCerrar={() => setHoja(null)}
        onLimpiar={profesion ? () => elegirProfesion(null) : undefined}
        textoLimpiar="Todas"
        textoVer={lista && !d.cargando ? `Ver ${lista.length}` : 'Ver'}>
        <GrupoFiltro>
          {d.profesiones.map((p) => (
            <Opcion key={p.slug} activo={profesion === p.slug} texto={p.plural} onPress={() => elegirProfesion(profesion === p.slug ? null : p.slug)} />
          ))}
        </GrupoFiltro>
        {/* Los servicios, solo con una profesión elegida: sin ella serían demasiados. */}
        {profesion && d.especialidades.length > 1 ? (
          <GrupoFiltro titulo="Servicio">
            {d.especialidades.map((e) => (
              <Opcion key={e.id} activo={especialidad === e.id} texto={e.nombre} onPress={() => setEspecialidad(especialidad === e.id ? null : e.id)} />
            ))}
          </GrupoFiltro>
        ) : null}
      </HojaFiltros>
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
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
}));
