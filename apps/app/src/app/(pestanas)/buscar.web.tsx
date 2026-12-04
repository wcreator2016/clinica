import { router, useLocalSearchParams } from 'expo-router';
import { Building2, FlaskConical, Pill, Search, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Aviso, Boton, Cargando, Texto } from '@/componentes/base';
import { TarjetaClinica, TarjetaLugar } from '@/componentes/directorio/tarjetas';
import { TarjetaMedico } from '@/componentes/tarjeta-medico';
import { PaginaWeb } from '@/componentes/web/marco';
import { esVista, resumenDirectorio, useDirectorio, type Vista, vistas } from '@/datos/directorio';
import { useTasa } from '@/datos/tasa';
import { colores, espacios, fuentes, radios, tipografia } from '@/tema/tokens';

const ANCHO_MINIMO_TARJETA = 270;
const SEPARACION = 24;
const MAXIMO_COLUMNAS = 3;

const vacios: Record<Vista, { icono: typeof Stethoscope; titulo: string; texto: string }> = {
  medicos: {
    icono: Stethoscope,
    titulo: 'Todavía no hay médicos con estos filtros',
    texto: 'Aquí aparecen los médicos aprobados con su suscripción al día.',
  },
  clinicas: {
    icono: Building2,
    titulo: 'Todavía no hay clínicas con estos filtros',
    texto: 'Aquí aparecen las clínicas aprobadas y sus sedes.',
  },
  farmacias: { icono: Pill, titulo: 'Todavía no hay farmacias con estos filtros', texto: 'Aquí aparecen las farmacias aprobadas.' },
  laboratorios: {
    icono: FlaskConical,
    titulo: 'Todavía no hay laboratorios con estos filtros',
    texto: 'Aquí aparecen los laboratorios aprobados.',
  },
};

/** Directorio de la web, al estilo Curava (DESIGN.md): pestañas, filtros, chips y rejilla. */
export default function DirectorioWeb() {
  const params = useLocalSearchParams<{ ver?: string; q?: string }>();
  const vista: Vista = esVista(params.ver) ? params.ver : 'medicos';
  const qPedida = typeof params.q === 'string' ? params.q.slice(0, 100) : '';
  const [q, setQ] = useState(qPedida);
  // Una búsqueda nueva desde fuera (p. ej. el asistente) reemplaza la del campo.
  const [qAnterior, setQAnterior] = useState(qPedida);
  if (qPedida !== qAnterior) {
    setQAnterior(qPedida);
    setQ(qPedida);
  }
  const [especialidad, setEspecialidad] = useState<string | null>(null);
  const [ciudad, setCiudad] = useState<string | null>(null);
  const [ancho, setAncho] = useState(0);
  const d = useDirectorio(vista, { q, especialidad, ciudad });
  const tasa = useTasa();

  // Como mucho tres por fila, para que cada tarjeta tenga espacio.
  const columnas = Math.min(MAXIMO_COLUMNAS, Math.max(1, Math.floor((ancho + SEPARACION) / (ANCHO_MINIMO_TARJETA + SEPARACION))));
  const anchoTarjeta = ancho > 0 ? (ancho - SEPARACION * (columnas - 1)) / columnas : undefined;

  const lista = vista === 'medicos' ? d.medicos : vista === 'clinicas' ? d.clinicas : d.lugares;
  const especialidadesEnLista = new Set((d.medicos ?? []).flatMap((m) => m.especialidades)).size;
  const titulo = vistas.find((v) => v.id === vista)?.titulo ?? 'Médicos';
  const vacio = vacios[vista];

  return (
    <PaginaWeb>
      <View style={{ gap: 4 }}>
        <Texto variante="display" accessibilityRole="header" style={{ fontSize: 36, lineHeight: 42 }}>
          {titulo}
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {resumenDirectorio(vista, lista?.length ?? null, vista === 'medicos' ? especialidadesEnLista : 0)}
          {ciudad ? ` en ${ciudad}` : ''}
        </Texto>
      </View>

      <View style={estilos.pestanas} accessibilityRole="tablist">
        {vistas.map((v) => {
          const activa = v.id === vista;
          return (
            <Pressable
              key={v.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              onPress={() => router.setParams({ ver: v.id === 'medicos' ? undefined : v.id })}
              style={({ hovered }) => [estilos.pestana, activa && estilos.pestanaActiva, hovered && !activa && { opacity: 0.75 }]}>
              <Texto
                variante="cuerpoSm"
                color={activa ? colores.tinta : colores.tenue}
                style={{ fontFamily: activa ? fuentes.semi : fuentes.media, fontSize: 15 }}>
                {v.titulo}
              </Texto>
            </Pressable>
          );
        })}
      </View>

      <View style={estilos.filtros}>
        <View style={estilos.buscador}>
          <Search size={18} color={colores.tenue} strokeWidth={1.9} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={vista === 'medicos' ? 'Busca un médico o especialidad' : `Busca por nombre`}
            placeholderTextColor={colores.tenue}
            accessibilityLabel="Buscar en el directorio"
            style={estilos.entrada}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={8}>
              <X size={18} color={colores.tenue} strokeWidth={1.9} />
            </Pressable>
          ) : null}
        </View>
        <select
          aria-label="Ciudad"
          value={ciudad ?? ''}
          onChange={(e) => setCiudad(e.target.value || null)}
          style={{
            minHeight: 48,
            minWidth: 200,
            borderRadius: radios.completo,
            border: `1px solid ${colores.linea}`,
            backgroundColor: colores.superficie,
            color: colores.tinta,
            padding: '0 14px',
            fontFamily: fuentes.media,
            fontSize: 15,
            cursor: 'pointer',
          }}>
          <option value="">Todas las ciudades</option>
          {d.ciudades.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </View>

      {vista === 'medicos' && d.especialidades.length > 0 ? (
        <View style={estilos.chips}>
          {[{ id: null, nombre: 'Todas' }, ...d.especialidades].map((e) => {
            const activo = especialidad === e.id;
            return (
              <Pressable
                key={e.id ?? 'todas'}
                onPress={() => setEspecialidad(e.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                style={({ hovered }) => [estilos.chip, activo && estilos.chipActivo, hovered && !activo && { borderColor: colores.tenue }]}>
                <Texto variante="cuerpoSm" color={activo ? colores.sobreTinta : colores.tinta} style={activo ? { fontFamily: fuentes.semi } : undefined}>
                  {e.nombre}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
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
            icono={vacio.icono}
            titulo={d.busquedaAplicada || ciudad || especialidad ? 'Sin resultados' : vacio.titulo}
            texto={d.busquedaAplicada || ciudad || especialidad ? 'Prueba con otro nombre, ciudad o especialidad.' : vacio.texto}
          />
        ) : (
          <View style={[estilos.rejilla, { gap: SEPARACION }]}>
            {vista === 'medicos'
              ? d.medicos?.map((m) => <TarjetaMedico key={m.medicoId} medico={m} tasa={tasa} ancho={anchoTarjeta} />)
              : vista === 'clinicas'
                ? d.clinicas?.map((c) => <TarjetaClinica key={c.slug} clinica={c} ancho={anchoTarjeta} />)
                : d.lugares?.map((l) => <TarjetaLugar key={l.slug} lugar={l} ancho={anchoTarjeta} />)}
          </View>
        )}
      </View>
    </PaginaWeb>
  );
}

const estilos = StyleSheet.create({
  pestanas: { flexDirection: 'row', gap: espacios.lg, borderBottomWidth: 1, borderBottomColor: colores.linea },
  pestana: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  pestanaActiva: { borderBottomColor: colores.agua },
  filtros: { flexDirection: 'row', gap: 12, alignItems: 'center', flexWrap: 'wrap' },
  buscador: {
    flexGrow: 1,
    flexBasis: 280,
    maxWidth: 460,
    minHeight: 48,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  entrada: { flex: 1, minHeight: 44, ...tipografia.cuerpoSm, fontSize: 15, color: colores.tinta, outlineStyle: 'none' as never },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: radios.completo,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    justifyContent: 'center',
  },
  chipActivo: { backgroundColor: colores.tinta, borderColor: colores.tinta },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
});
