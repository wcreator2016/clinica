import { router, useLocalSearchParams } from 'expo-router';
import { Building2, FlaskConical, Home, Pill, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { TarjetaClinica, TarjetaLugar } from '@/componentes/directorio/tarjetas';
import { TarjetaMedico } from '@/componentes/tarjeta-medico';
import { CabeceraDirectorio } from '@/componentes/web/cabecera-directorio';
import { FiltrosDirectorio } from '@/componentes/web/filtros-directorio';
import { PaginaWeb } from '@/componentes/web/marco';
import { AREAS_BUSCADOR, esAreaBuscador, esVista, resumenDirectorio, useDirectorio, type Vista } from '@/datos/directorio';
import { useInventario } from '@/datos/inventario';
import { useTasa } from '@/datos/tasa';
import { colores, fuentes } from '@/tema/tokens';
import { useVentana } from '@/componentes/web/use-ventana';

const ANCHO_MINIMO_TARJETA = 300;
const SEPARACION = 24;
const MAXIMO_COLUMNAS = 3;

const vacios: Record<Vista, { icono: typeof Stethoscope; titulo: string; texto: string }> = {
  medicos: {
    icono: Stethoscope,
    titulo: 'Todavía no hay profesionales con estos filtros',
    texto: 'Prueba con otra búsqueda.',
  },
  clinicas: {
    icono: Building2,
    titulo: 'Todavía no hay clínicas con estos filtros',
    texto: 'Prueba con otra búsqueda.',
  },
  farmacias: { icono: Pill, titulo: 'Todavía no hay farmacias con estos filtros', texto: 'Prueba con otra búsqueda.' },
  laboratorios: {
    icono: FlaskConical,
    titulo: 'Todavía no hay lugares de diagnóstico con estos filtros',
    texto: 'Prueba con otra búsqueda.',
  },
};

/** Directorio de la web, al estilo Curava (DESIGN.md): cabecera con botones grandes, buscador, desplegables y rejilla. */
export default function DirectorioWeb() {
  const params = useLocalSearchParams<{ ver?: string; q?: string; profesion?: string; casa?: string; area?: string; tipo?: string; ciudad?: string }>();
  // En «Diagnóstico»: ?tipo=laboratorio o ?tipo=imagen.
  const diagnostico = params.tipo === 'laboratorio' || params.tipo === 'imagen' ? params.tipo : null;
  // El área llega desde «¿Qué necesitas?» de la portada (?area=terapias).
  const area = esAreaBuscador(params.area) ? params.area : null;
  // «A domicilio» también va en la dirección (?casa=1).
  const aDomicilio = params.casa === '1';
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
  // La ciudad va en la dirección (?ciudad=Caracas): se conserva al recargar y se puede compartir.
  const ciudad = typeof params.ciudad === 'string' && params.ciudad.trim() ? params.ciudad.trim().slice(0, 80) : null;
  const setCiudad = (c: string | null) => router.setParams({ ciudad: c ?? undefined });
  const [ancho, setAncho] = useState(0);
  const d = useDirectorio(vista, { q, profesion, area, especialidad, ciudad, aDomicilio, diagnostico });
  // Con un área elegida, el desplegable solo ofrece sus profesiones.
  const profesionesVisibles = area ? d.profesiones.filter((p) => p.area === area) : d.profesiones;
  const profesionElegida = d.profesiones.find((p) => p.slug === profesion) ?? null;
  const elegirProfesion = (p: string | null) => {
    setEspecialidad(null);
    router.setParams({ profesion: p ?? undefined });
  };
  const tasa = useTasa();
  const anchoVentana = useVentana().width;
  const estrecho = anchoVentana < 720;

  // Como mucho tres por fila, para que cada tarjeta tenga espacio.
  const columnas = Math.min(MAXIMO_COLUMNAS, Math.max(1, Math.floor((ancho + SEPARACION) / (ANCHO_MINIMO_TARJETA + SEPARACION))));
  const anchoTarjeta = ancho > 0 ? (ancho - SEPARACION * (columnas - 1)) / columnas : undefined;

  const lista = vista === 'medicos' ? d.medicos : vista === 'clinicas' ? d.clinicas : d.lugares;
  const especialidadesEnLista = new Set((d.medicos ?? []).flatMap((m) => m.especialidades)).size;
  const vacio = vacios[vista];
  const inventario = useInventario();
  const conFiltros = !!(d.busquedaAplicada || q || ciudad || (vista === 'medicos' && (especialidad || profesion || area || aDomicilio)) || (vista === 'laboratorios' && diagnostico));
  const limpiar = () => {
    setQ('');
    setEspecialidad(null);
    router.setParams({ q: undefined, ciudad: undefined, profesion: undefined, area: undefined, casa: undefined, tipo: undefined });
  };

  return (
    <PaginaWeb>
      <CabeceraDirectorio
        vista={vista}
        estrecho={estrecho}
        cuatroColumnas={anchoVentana >= 1100}
        resumen={
          lista === null
            ? ''
            : `${resumenDirectorio(vista, lista.length, vista === 'medicos' ? especialidadesEnLista : 0, profesionElegida, diagnostico)}${ciudad ? ` en ${ciudad}` : ''}`
        }
        onVista={(v) =>
          router.setParams({ ver: v === 'medicos' ? undefined : v, profesion: undefined, area: undefined, tipo: undefined, casa: undefined })
        }
      />

      <FiltrosDirectorio
        q={q}
        onQ={setQ}
        placeholder={vista === 'medicos' ? 'Un nombre, una profesión o un servicio' : 'Busca por nombre'}
        profesiones={vista === 'medicos' ? profesionesVisibles.map((p) => ({ valor: p.slug, nombre: p.plural })) : null}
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

      {vista === 'medicos' ? (
        <div style={{ display: 'flex', justifyContent: 'flex-start', flexWrap: 'wrap', gap: 8, margin: '-4px 0 4px' }}>
          {area ? (
            <button
              type="button"
              className="bw-casa"
              aria-pressed
              aria-label={`Quitar el filtro ${AREAS_BUSCADOR[area]}`}
              onClick={() => router.setParams({ area: undefined, profesion: undefined })}>
              {AREAS_BUSCADOR[area]}
              <X size={16} color="currentColor" strokeWidth={2.4} />
            </button>
          ) : null}
          {inventario.domicilio || aDomicilio ? (
            <button
              type="button"
              className="bw-casa"
              aria-pressed={aDomicilio}
              onClick={() => router.setParams({ casa: aDomicilio ? undefined : '1' })}>
              <Home size={16} color="currentColor" strokeWidth={2.2} />
              Solo a domicilio
            </button>
          ) : null}
          <style>{CSS_CASA}</style>
        </div>
      ) : null}

      {vista === 'laboratorios' && (inventario.imagen || inventario.rayosDomicilio || diagnostico) ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '-4px 0 4px' }} role="group" aria-label="Tipo de diagnóstico">
          {(
            [
              [null, 'Todos'],
              ['laboratorio', 'Laboratorios'],
              ['imagen', 'Rayos X y ecografía'],
            ] as const
          ).filter(([t]) => t !== 'imagen' || inventario.imagen || diagnostico === 'imagen').map(([t, texto]) => (
            <button
              key={texto}
              type="button"
              className="bw-casa"
              aria-pressed={diagnostico === t}
              onClick={() => router.setParams({ tipo: t ?? undefined })}>
              {texto}
            </button>
          ))}
          {/* Los técnicos radiólogos con equipo portátil van a casa: están entre los profesionales. */}
          {inventario.rayosDomicilio ? (
            <button
              type="button"
              className="bw-casa"
              onClick={() => router.setParams({ ver: undefined, tipo: undefined, profesion: 'radiologia', casa: '1' })}>
              <Home size={16} color="currentColor" strokeWidth={2.2} />
              Rayos X a domicilio
            </button>
          ) : null}
          <style>{CSS_CASA}</style>
        </div>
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
            titulo={conFiltros ? 'Sin resultados' : vacio.titulo}
            texto={conFiltros ? 'Prueba con otra búsqueda.' : vacio.texto}
            accion={conFiltros ? <Boton titulo="Limpiar filtros" variante="secundario" onPress={limpiar} /> : undefined}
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

const CSS_CASA = `
.bw-casa {
  display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 16px; border-radius: 999px; cursor: pointer;
  border: 1.5px solid ${colores.linea}; background: ${colores.superficie}; color: ${colores.tinta};
  font-family: ${fuentes.semi}; font-size: 14px; transition: background-color 150ms ease, border-color 150ms ease;
}
.bw-casa:hover { border-color: ${colores.lineaFuerte}; }
.bw-casa[aria-pressed="true"] { background: ${colores.relleno}; border-color: ${colores.relleno}; color: ${colores.sobreTinta}; }
.bw-casa:focus-visible { outline: 3px solid ${colores.aguaBorde}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .bw-casa { transition: none; } }
`;

const estilos = StyleSheet.create({
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
});
