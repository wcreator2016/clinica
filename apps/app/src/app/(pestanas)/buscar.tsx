import { useLocalSearchParams } from 'expo-router';
import { MapPin, Search, SlidersHorizontal, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Pestanas } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { GrupoFiltro, HojaFiltros, Opcion } from '@/componentes/directorio/hoja-filtros';
import { TarjetaClinica, TarjetaLugar } from '@/componentes/directorio/tarjetas';
import { FilaMedico } from '@/componentes/tarjeta-medico';
import { VerMas } from '@/componentes/ver-mas';
import { useCiudadPerfil } from '@/datos/ciudad-perfil';
import { esVista, resumenDirectorio, useDirectorio, type Vista, vistas } from '@/datos/directorio';
import { useTasa } from '@/datos/tasa';
import { useSesion } from '@/sesion/sesion';
import { bordeVidrio, colores, espacios, fuentes, tipografia } from '@/tema/tokens';

const DIAGNOSTICO = [
  ['laboratorio', 'Laboratorios'],
  ['imagen', 'Rayos X y ecografía'],
] as const;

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
  const [ciudadPerfil, setCiudadPerfil] = useState<string | null>(null);
  const [profesion, setProfesion] = useState<string | null>(null);
  const [especialidad, setEspecialidad] = useState<string | null>(null);
  const [ciudad, setCiudad] = useState<string | null>(null);
  const [aDomicilio, setADomicilio] = useState(false);
  const [diagnostico, setDiagnostico] = useState<'laboratorio' | 'imagen' | null>(null);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);

  const d = useDirectorio(vista, { q, profesion, especialidad, ciudad, aDomicilio, diagnostico });
  const tasa = useTasa();
  const { token, usuario } = useSesion();
  /** Se llegó a una lista concreta desde Inicio: no hay que elegir categoría. */
  const guiada = esVista(ver) && ver !== 'medicos';
  const enLaBarra = usuario?.rol === 'medico' || usuario?.rol === 'negocio';
  useCiudadPerfil(token, (suya) => {
    setCiudadPerfil(suya);
    if (guiada) setCiudad((antes) => antes ?? suya);
  });
  const profesionElegida = d.profesiones.find((p) => p.slug === profesion) ?? null;
  const lista = vista === 'medicos' ? d.medicos : vista === 'clinicas' ? d.clinicas : d.lugares;

  const elegirProfesion = (p: string | null) => {
    setProfesion(p);
    setEspecialidad(null);
  };
  const limpiar = () => {
    elegirProfesion(null);
    setCiudad(null);
    setADomicilio(false);
    setDiagnostico(null);
  };
  const elegirVista = (v: Vista) => {
    setVista(v);
    // La ciudad vale para todas las categorías; lo demás, no.
    elegirProfesion(null);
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
    if (esVista(ver) && ver !== 'medicos') setCiudad(ciudadPerfil);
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
  if (profesionElegida) puestos.push({ texto: profesionElegida.plural, quitar: () => elegirProfesion(null) });
  if (nombreEspecialidad) puestos.push({ texto: nombreEspecialidad, quitar: () => setEspecialidad(null) });
  if (diagnostico) {
    puestos.push({ texto: diagnostico === 'imagen' ? 'Rayos X y ecografía' : 'Laboratorios', quitar: () => setDiagnostico(null) });
  }
  const conFiltros = puestos.length > 0 || !!d.busquedaAplicada;
  /** En clínicas y farmacias solo se elige la ciudad. */
  const conFiltro = vista === 'medicos' || vista === 'laboratorios';
  const resumen = resumenDirectorio(vista, lista?.length ?? null, 0, profesionElegida, diagnostico);

  /** Otra búsqueda, otra lista: vuelve a empezar por las diez primeras. */
  const clave = [vista, q, profesion, especialidad, ciudad, aDomicilio, diagnostico].join('|');

  return (
    <Pantalla>
      {enLaBarra ? null : <Volver />}
      <Texto variante="display" accessibilityRole="header">
        {guiada ? TITULO[vista] : 'Buscar'}
      </Texto>

      {guiada ? null : (
        <Pestanas opciones={vistas.map((v) => ({ id: v.id, texto: TITULO[v.id] }))} activa={vista} onCambio={elegirVista} />
      )}

      <View style={estilos.buscador}>
        <Search size={28} color={colores.tinta} strokeWidth={2} />
        <TextInput
          ref={entrada}
          value={q}
          onChangeText={setQ}
          placeholder="Escribe el nombre"
          placeholderTextColor={colores.tenue}
          accessibilityLabel={`Buscar por nombre en ${TITULO[vista]}`}
          returnKeyType="search"
          style={estilos.entrada}
        />
        {q ? (
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar lo escrito" hitSlop={16}>
            <X size={28} color={colores.tinta} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
      <Boton
        titulo={conFiltro ? 'Filtrar' : ciudad ? `Ciudad: ${ciudad}` : 'Elegir ciudad'}
        etiquetaAccesible={conFiltro ? (puestos.length > 0 ? `Filtrar, ${puestos.length} puestos` : undefined) : ciudad ? `Ciudad: ${ciudad}. Cambiar` : undefined}
        icono={conFiltro ? SlidersHorizontal : MapPin}
        variante="secundario"
        compacto
        onPress={() => {
          Keyboard.dismiss();
          setFiltrosAbiertos(true);
        }}
      />

      {conFiltro && puestos.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacios.sm }}>
          {puestos.map((p) => (
            <Pressable
              key={p.texto}
              onPress={p.quitar}
              accessibilityRole="button"
              accessibilityLabel={`Quitar el filtro ${p.texto}`}
              style={estilos.puesto}>
              <Texto variante="cuerpo" color={colores.aguaTexto} style={{ fontFamily: fuentes.semi }}>
                {p.texto}
              </Texto>
              <X size={24} color={colores.aguaTexto} strokeWidth={2.2} />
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
          titulo={ciudad && !q ? `No encontramos nada en ${ciudad}` : conFiltros ? 'No encontramos nada' : 'Todavía no hay nada aquí'}
          texto={conFiltros ? q ? 'Revisa el nombre o escribe solo una parte.' : 'Prueba en otra ciudad.' : 'Aquí aparecerán los perfiles aprobados del directorio.'}
          accion={puestos.length > 0 ? <Boton titulo="Ver todo" variante="secundario" onPress={limpiar} /> : undefined}
        />
      ) : (
        <View style={{ gap: 12 }}>
          <Texto variante="cuerpo" color={colores.tenue} accessibilityLiveRegion="polite">
            {resumen}
          </Texto>
          {vista === 'medicos' ? (
            <VerMas key={clave} lista={d.medicos ?? []} dibujar={(m) => <FilaMedico key={m.medicoConsultorioId} medico={m} tasa={tasa} />} />
          ) : vista === 'clinicas' ? (
            <VerMas key={clave} lista={d.clinicas ?? []} dibujar={(x) => <TarjetaClinica key={x.slug} clinica={x} compacta />} />
          ) : (
            <VerMas key={clave} lista={d.lugares ?? []} dibujar={(l) => <TarjetaLugar key={l.slug} lugar={l} compacta />} />
          )}
        </View>
      )}

      <HojaFiltros
        titulo={conFiltro ? 'Filtrar' : '¿En qué ciudad?'}
        visible={filtrosAbiertos}
        onCerrar={() => setFiltrosAbiertos(false)}
        onLimpiar={puestos.length > 0 ? limpiar : undefined}
        textoLimpiar={conFiltro ? undefined : 'Todas las ciudades'}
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
            {d.profesiones.length > 1 ? (
              <GrupoFiltro titulo="Profesión">
                {d.profesiones.map((p) => (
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
          <GrupoFiltro titulo={conFiltro ? 'Ciudad' : undefined}>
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
    minHeight: 70,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
  },
  entrada: { flex: 1, minHeight: 66, ...tipografia.cuerpo, lineHeight: undefined, color: colores.tinta },
  puesto: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 26,
    backgroundColor: colores.aguaSuave,
  },
});
