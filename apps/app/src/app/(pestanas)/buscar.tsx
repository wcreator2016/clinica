import { useLocalSearchParams } from 'expo-router';
import { Search, SlidersHorizontal, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { AreaSalud } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { GrupoFiltro, HojaFiltros, Opcion } from '@/componentes/directorio/hoja-filtros';
import { TarjetaClinica, TarjetaLugar } from '@/componentes/directorio/tarjetas';
import { FilaMedico } from '@/componentes/tarjeta-medico';
import { AREAS_BUSCADOR, esVista, resumenDirectorio, useDirectorio, type Vista, vistas } from '@/datos/directorio';
import { useTasa } from '@/datos/tasa';
import { colores, espacios, fuentes, tipografia } from '@/tema/tokens';

const DIAGNOSTICO = [
  ['laboratorio', 'Laboratorios'],
  ['imagen', 'Rayos X y ecografía'],
] as const;

/**
 * Directorio de la app: buscador, una fila de categorías y la lista. Los filtros van en una hoja
 * inferior y los que están puestos se ven encima de la lista, para quitarlos de un toque.
 */
export default function Buscar() {
  // Llegan desde los bloques de Inicio; `t` marca cada toque.
  const { ver, domicilio, foco, t } = useLocalSearchParams<{ ver?: string; domicilio?: string; foco?: string; t?: string }>();
  const [vista, setVista] = useState<Vista>('medicos');
  const [q, setQ] = useState('');
  const [area, setArea] = useState<AreaSalud | null>(null);
  const [profesion, setProfesion] = useState<string | null>(null);
  const [especialidad, setEspecialidad] = useState<string | null>(null);
  const [ciudad, setCiudad] = useState<string | null>(null);
  const [aDomicilio, setADomicilio] = useState(false);
  const [diagnostico, setDiagnostico] = useState<'laboratorio' | 'imagen' | null>(null);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);

  const d = useDirectorio(vista, { q, profesion, area, especialidad, ciudad, aDomicilio, diagnostico });
  const tasa = useTasa();
  const profesionElegida = d.profesiones.find((p) => p.slug === profesion) ?? null;
  const profesionesVisibles = area ? d.profesiones.filter((p) => p.area === area) : d.profesiones;
  const lista = vista === 'medicos' ? d.medicos : vista === 'clinicas' ? d.clinicas : d.lugares;

  const elegirProfesion = (p: string | null) => {
    setProfesion(p);
    setEspecialidad(null);
  };
  const elegirArea = (a: AreaSalud | null) => {
    setArea(a);
    elegirProfesion(null);
  };
  const limpiar = () => {
    elegirArea(null);
    setCiudad(null);
    setADomicilio(false);
    setDiagnostico(null);
  };
  const elegirVista = (v: Vista) => {
    setVista(v);
    // La ciudad vale para todas las categorías; lo demás, no.
    elegirArea(null);
    setADomicilio(false);
    setDiagnostico(null);
  };

  const [tocado, setTocado] = useState<string | undefined>(undefined);
  if (t !== tocado) {
    setTocado(t);
    setVista(esVista(ver) ? ver : 'medicos');
    setQ('');
    limpiar();
    setADomicilio(domicilio === '1');
  }
  useEffect(() => {
    if (foco !== '1') return;
    // Espera a que la pestaña esté a la vista: antes, Android no abre el teclado.
    const espera = setTimeout(() => entrada.current?.focus(), 250);
    return () => clearTimeout(espera);
  }, [foco, t]);

  const nombreEspecialidad = d.especialidades.find((e) => e.id === especialidad)?.nombre;
  const puestos: { texto: string; quitar: () => void }[] = [];
  if (aDomicilio) puestos.push({ texto: 'A domicilio', quitar: () => setADomicilio(false) });
  if (ciudad) puestos.push({ texto: ciudad, quitar: () => setCiudad(null) });
  if (area) puestos.push({ texto: AREAS_BUSCADOR[area] ?? area, quitar: () => elegirArea(null) });
  if (profesionElegida) puestos.push({ texto: profesionElegida.plural, quitar: () => elegirProfesion(null) });
  if (nombreEspecialidad) puestos.push({ texto: nombreEspecialidad, quitar: () => setEspecialidad(null) });
  if (diagnostico) {
    puestos.push({ texto: diagnostico === 'imagen' ? 'Rayos X y ecografía' : 'Laboratorios', quitar: () => setDiagnostico(null) });
  }
  const conFiltros = puestos.length > 0 || !!d.busquedaAplicada;
  const resumen = resumenDirectorio(vista, lista?.length ?? null, 0, profesionElegida, diagnostico);

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Buscar
      </Texto>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={estilos.buscador}>
          <Search size={20} color={colores.tenue} strokeWidth={2} />
          <TextInput
            ref={entrada}
            value={q}
            onChangeText={setQ}
            placeholder={vista === 'medicos' ? 'Nombre o servicio' : 'Nombre'}
            placeholderTextColor={colores.tenue}
            accessibilityLabel="Buscar en el directorio"
            returnKeyType="search"
            style={estilos.entrada}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={14}>
              <X size={20} color={colores.tenue} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => {
            Keyboard.dismiss();
            setFiltrosAbiertos(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={puestos.length > 0 ? `Filtros, ${puestos.length} puestos` : 'Filtros'}
          style={({ pressed }) => [estilos.filtros, puestos.length > 0 && { backgroundColor: colores.tinta }, pressed && { opacity: 0.75 }]}>
          <SlidersHorizontal size={21} color={puestos.length > 0 ? colores.sobreTinta : colores.tinta} strokeWidth={2} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={estilos.aSangre} contentContainerStyle={estilos.categorias}>
        {vistas.map((v) => {
          const activa = v.id === vista;
          return (
            <Pressable
              key={v.id}
              onPress={() => elegirVista(v.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              style={[estilos.categoria, activa && { borderBottomColor: colores.tinta }]}>
              <Texto variante="encabezado" color={activa ? colores.tinta : colores.tenue}>
                {v.titulo}
              </Texto>
            </Pressable>
          );
        })}
      </ScrollView>

      {puestos.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacios.sm }}>
          {puestos.map((p) => (
            <Pressable
              key={p.texto}
              onPress={p.quitar}
              accessibilityRole="button"
              accessibilityLabel={`Quitar el filtro ${p.texto}`}
              hitSlop={4}
              style={estilos.puesto}>
              <Texto variante="cuerpoSm" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }}>
                {p.texto}
              </Texto>
              <X size={16} color={colores.aguaTexto} strokeWidth={2.2} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {d.error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar el directorio"
          texto={d.error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void d.recargar()} />}
        />
      ) : d.cargando || lista === null ? (
        <Cargando />
      ) : lista.length === 0 ? (
        <Aviso
          icono={Stethoscope}
          titulo={conFiltros ? 'Sin resultados' : 'Todavía no hay resultados aquí'}
          texto={conFiltros ? 'Prueba con otro nombre o quita algún filtro.' : 'Aquí aparecerán los perfiles aprobados del directorio.'}
          accion={puestos.length > 0 ? <Boton titulo="Quitar los filtros" variante="secundario" onPress={limpiar} /> : undefined}
        />
      ) : (
        <View>
          <Texto variante="cuerpoSm" color={colores.tenue} style={{ marginBottom: 4 }}>
            {resumen}
          </Texto>
          {vista === 'medicos'
            ? d.medicos?.map((m) => <FilaMedico key={m.medicoId} medico={m} tasa={tasa} />)
            : vista === 'clinicas'
              ? d.clinicas?.map((c) => <TarjetaClinica key={c.slug} clinica={c} compacta />)
              : d.lugares?.map((l) => <TarjetaLugar key={l.slug} lugar={l} compacta />)}
        </View>
      )}

      <HojaFiltros
        visible={filtrosAbiertos}
        onCerrar={() => setFiltrosAbiertos(false)}
        onLimpiar={puestos.length > 0 ? limpiar : undefined}
        textoVer={resumen && !d.cargando ? `Ver ${resumen}` : 'Ver resultados'}>
        {vista === 'medicos' ? (
          <GrupoFiltro titulo="Dónde te atienden">
            <Opcion activo={!aDomicilio} texto="Cualquier lugar" onPress={() => setADomicilio(false)} />
            <Opcion activo={aDomicilio} texto="A domicilio" onPress={() => setADomicilio(true)} />
          </GrupoFiltro>
        ) : null}
        {vista === 'laboratorios' ? (
          <GrupoFiltro titulo="Tipo">
            {DIAGNOSTICO.map(([id, texto]) => (
              <Opcion key={id} activo={diagnostico === id} texto={texto} onPress={() => setDiagnostico(diagnostico === id ? null : id)} />
            ))}
          </GrupoFiltro>
        ) : null}
        {vista === 'medicos' ? (
          <>
            <GrupoFiltro titulo="Área">
              {(Object.keys(AREAS_BUSCADOR) as AreaSalud[]).map((a) => (
                <Opcion key={a} activo={area === a} texto={AREAS_BUSCADOR[a] as string} onPress={() => elegirArea(area === a ? null : a)} />
              ))}
            </GrupoFiltro>
            {profesionesVisibles.length > 1 ? (
              <GrupoFiltro titulo="Profesión">
                {profesionesVisibles.map((p) => (
                  <Opcion
                    key={p.slug}
                    activo={profesion === p.slug}
                    texto={p.plural}
                    onPress={() => elegirProfesion(profesion === p.slug ? null : p.slug)}
                  />
                ))}
              </GrupoFiltro>
            ) : null}
            {/* Los servicios, solo con una profesión elegida: sin ella serían demasiados. */}
            {profesion && d.especialidades.length > 0 ? (
              <GrupoFiltro titulo="Servicio">
                {d.especialidades.map((e) => (
                  <Opcion
                    key={e.id}
                    activo={especialidad === e.id}
                    texto={e.nombre}
                    onPress={() => setEspecialidad(especialidad === e.id ? null : e.id)}
                  />
                ))}
              </GrupoFiltro>
            ) : null}
          </>
        ) : null}
        {d.ciudades.length > 0 ? (
          <GrupoFiltro titulo="Ciudad">
            {d.ciudades.map((c) => (
              <Opcion key={c} activo={ciudad === c} texto={c} onPress={() => setCiudad(ciudad === c ? null : c)} />
            ))}
          </GrupoFiltro>
        ) : null}
      </HojaFiltros>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  buscador: {
    flex: 1,
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: colores.superficie2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: espacios.md,
  },
  entrada: { flex: 1, minHeight: 52, ...tipografia.cuerpo, lineHeight: undefined, color: colores.tinta },
  filtros: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Las categorías llegan hasta el borde de la pantalla al deslizarlas.
  aSangre: { marginHorizontal: -20 },
  categorias: { gap: 22, paddingHorizontal: 20 },
  categoria: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  puesto: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colores.aguaSuave,
  },
});
