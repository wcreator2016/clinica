import { router, useLocalSearchParams } from 'expo-router';
import { Building2, FlaskConical, Pill, Search, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { TarjetaClinica, TarjetaLugar } from '@/componentes/directorio/tarjetas';
import { TarjetaMedico } from '@/componentes/tarjeta-medico';
import { CabeceraDirectorio } from '@/componentes/web/cabecera-directorio';
import { PaginaWeb } from '@/componentes/web/marco';
import { esVista, resumenDirectorio, useDirectorio, type Vista } from '@/datos/directorio';
import { useTasa } from '@/datos/tasa';
import { colores, fuentes, radios, tipografia } from '@/tema/tokens';

const ANCHO_MINIMO_TARJETA = 300;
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

/** Directorio de la web, al estilo Curava (DESIGN.md): cabecera con botones grandes, buscador, desplegables y rejilla. */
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
  const anchoVentana = useWindowDimensions().width;
  const estrecho = anchoVentana < 720;

  // Como mucho tres por fila, para que cada tarjeta tenga espacio.
  const columnas = Math.min(MAXIMO_COLUMNAS, Math.max(1, Math.floor((ancho + SEPARACION) / (ANCHO_MINIMO_TARJETA + SEPARACION))));
  const anchoTarjeta = ancho > 0 ? (ancho - SEPARACION * (columnas - 1)) / columnas : undefined;

  const lista = vista === 'medicos' ? d.medicos : vista === 'clinicas' ? d.clinicas : d.lugares;
  const especialidadesEnLista = new Set((d.medicos ?? []).flatMap((m) => m.especialidades)).size;
  const vacio = vacios[vista];

  return (
    <PaginaWeb>
      <CabeceraDirectorio
        vista={vista}
        estrecho={estrecho}
        cuatroColumnas={anchoVentana >= 1100}
        resumen={
          lista === null
            ? ''
            : `${resumenDirectorio(vista, lista.length, vista === 'medicos' ? especialidadesEnLista : 0)}${ciudad ? ` en ${ciudad}` : ''}`
        }
        onVista={(v) => router.setParams({ ver: v === 'medicos' ? undefined : v })}
      />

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
        {vista === 'medicos' ? (
          <select
            aria-label="Especialidad"
            value={especialidad ?? ''}
            onChange={(e) => setEspecialidad(e.target.value || null)}
            style={estiloDesplegable}>
            <option value="">Todas las especialidades</option>
            {d.especialidades.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
        ) : null}
        <select aria-label="Ciudad" value={ciudad ?? ''} onChange={(e) => setCiudad(e.target.value || null)} style={estiloDesplegable}>
          <option value="">Todas las ciudades</option>
          {d.ciudades.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </View>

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

/** Desplegables de especialidad y ciudad: nativos del navegador, accesibles con teclado y lector de pantalla. */
const estiloDesplegable = {
  minHeight: 48,
  // En el teléfono ocupan todo el ancho; en pantallas anchas se reparten el espacio junto al buscador.
  flex: '1 1 200px',
  maxWidth: '100%',
  borderRadius: radios.completo,
  border: `1px solid ${colores.linea}`,
  backgroundColor: colores.superficie,
  color: colores.tinta,
  padding: '0 16px',
  fontFamily: fuentes.media,
  fontSize: 15,
  cursor: 'pointer',
} as const;

const estilos = StyleSheet.create({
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
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
});
