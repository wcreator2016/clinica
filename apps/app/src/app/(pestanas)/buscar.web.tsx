import { router, useLocalSearchParams } from 'expo-router';
import { Building2, FlaskConical, Pill, Stethoscope, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { TarjetaClinica, TarjetaLugar } from '@/componentes/directorio/tarjetas';
import { TarjetaMedico } from '@/componentes/tarjeta-medico';
import { CabeceraDirectorio } from '@/componentes/web/cabecera-directorio';
import { FiltrosDirectorio } from '@/componentes/web/filtros-directorio';
import { PaginaWeb } from '@/componentes/web/marco';
import { esVista, resumenDirectorio, useDirectorio, type Vista } from '@/datos/directorio';
import { useTasa } from '@/datos/tasa';

const ANCHO_MINIMO_TARJETA = 300;
const SEPARACION = 24;
const MAXIMO_COLUMNAS = 3;

const vacios: Record<Vista, { icono: typeof Stethoscope; titulo: string; texto: string }> = {
  medicos: {
    icono: Stethoscope,
    titulo: 'Todavía no hay profesionales con estos filtros',
    texto: 'Aquí aparecen los profesionales aprobados con su suscripción al día.',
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
  const params = useLocalSearchParams<{ ver?: string; q?: string; profesion?: string }>();
  const vista: Vista = esVista(params.ver) ? params.ver : 'medicos';
  // La profesión va en la dirección (?profesion=fisioterapia) para poder enlazarla desde la portada.
  const profesion = typeof params.profesion === 'string' && /^[a-z-]{1,40}$/.test(params.profesion) ? params.profesion : null;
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
  const d = useDirectorio(vista, { q, profesion, especialidad, ciudad });
  const profesionElegida = d.profesiones.find((p) => p.slug === profesion) ?? null;
  const elegirProfesion = (p: string | null) => {
    setEspecialidad(null);
    router.setParams({ profesion: p ?? undefined });
  };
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
            : `${resumenDirectorio(vista, lista.length, vista === 'medicos' ? especialidadesEnLista : 0, profesionElegida)}${ciudad ? ` en ${ciudad}` : ''}`
        }
        onVista={(v) => router.setParams({ ver: v === 'medicos' ? undefined : v, profesion: undefined })}
      />

      <FiltrosDirectorio
        q={q}
        onQ={setQ}
        placeholder={vista === 'medicos' ? 'Un nombre, una profesión o un servicio' : 'Busca por nombre'}
        profesiones={vista === 'medicos' ? d.profesiones.map((p) => ({ valor: p.slug, nombre: p.plural })) : null}
        profesion={profesion}
        onProfesion={elegirProfesion}
        etiquetaEspecialidad={!profesion || profesion === 'medicina' ? 'Especialidad' : 'Servicio'}
        especialidades={vista === 'medicos' ? d.especialidades.map((e) => ({ valor: e.id, nombre: e.nombre })) : null}
        especialidad={especialidad}
        onEspecialidad={setEspecialidad}
        ciudades={d.ciudades}
        ciudad={ciudad}
        onCiudad={setCiudad}
        // Con cuatro segmentos (profesionales) la cápsula se apila antes para no cortar los textos.
        estrecho={vista === 'medicos' ? anchoVentana < 1000 : estrecho}
      />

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
            titulo={d.busquedaAplicada || ciudad || especialidad || profesion ? 'Sin resultados' : vacio.titulo}
            texto={
              d.busquedaAplicada || ciudad || especialidad || profesion
                ? 'Prueba con otro nombre, profesión, ciudad o especialidad.'
                : vacio.texto
            }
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
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
});
