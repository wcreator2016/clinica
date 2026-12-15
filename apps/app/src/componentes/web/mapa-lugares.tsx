import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapaMaplibre, Marker, Popup } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import { useEffect, useRef, useState } from 'react';
import type { Lugar, TipoLugar } from '@/datos/lugares';
import { colores, fuentes, sombrasWeb, tonoSombra } from '@/tema/tokens';

/**
 * Mapa de la web con MapLibre. Mientras llega el mapa de Venezuela servido desde nuestro VPS
 * (prueba técnica 2, docs/proyecto.md 9.4), usa el estilo público de OpenFreeMap: no pide clave
 * ni recibe datos de la persona, solo las teselas de la zona que se está viendo.
 * Se puede cambiar con EXPO_PUBLIC_ESTILO_MAPA.
 */
const ESTILO = process.env.EXPO_PUBLIC_ESTILO_MAPA || 'https://tiles.openfreemap.org/styles/positron';
const VENEZUELA = { centro: [-66.4, 7.6] as [number, number], zoom: 5.1 };

/**
 * Colores por tipo de lugar en el mapa: cuatro tonos bien separados (azul, bermellón, verde y ámbar,
 * de la paleta de Okabe e Ito, pensada para que también se distingan con daltonismo) y de claridad
 * distinta, para que un punto pequeño se reconozca de un vistazo.
 */
export const COLOR_TIPO: Record<TipoLugar, string> = {
  consultorio: '#0072B2',
  clinica: '#D55E00',
  farmacia: '#009E73',
  laboratorio: '#E69F00',
  imagen: '#CC79A7',
};

/** Los mismos tonos, más oscuros, para textos e iconos sobre blanco (contraste de 4,5:1 o más). */
export const TINTA_TIPO: Record<TipoLugar, string> = {
  consultorio: '#005A8C',
  clinica: '#B04A00',
  farmacia: '#007A59',
  laboratorio: '#8A5A00',
  imagen: '#8E3B6E',
};

/**
 * Colores del mapa base: un plano limpio al estilo de una ilustración, con la paleta de Sanu.
 * Tierra casi blanca con un toque azul, agua en azul suave, parques en verde muy claro, calles
 * blancas sin bordes y pocos nombres. Se aplica sobre el estilo de OpenFreeMap al cargarlo.
 */
const PLANO = {
  tierra: '#EEF2FB',
  agua: '#D3DEFC',
  verde: '#DCF0E8',
  zona: '#E6EBF7',
  calle: '#FFFFFF',
  borde: '#DCE2F1',
  frontera: colores.aguaBorde,
  estado: '#C9D2EC',
};

/** Capas del estilo base que sobran en un plano limpio: nombres de calles, escudos, vías de tren y otras etiquetas. */
const CAPAS_OCULTAS = /^(highway-name|highway-shield|road_shield|airport|label_other|waterway_line_label|water_name_line_label|railway|aeroway-taxiway|road_pier|road_area_pier|tunnel_)/;

function pintarPlano(m: MapaMaplibre) {
  const pintar = (capa: string, propiedad: string, valor: unknown) => {
    try {
      m.setPaintProperty(capa, propiedad, valor);
    } catch {
      // Si el estilo cambia y falta la capa, el mapa sigue con su color original.
    }
  };
  for (const capa of m.getStyle().layers ?? []) {
    const { id, type } = capa;
    if (CAPAS_OCULTAS.test(id)) {
      m.setLayoutProperty(id, 'visibility', 'none');
      continue;
    }
    if (type === 'background') pintar(id, 'background-color', PLANO.tierra);
    else if (type === 'fill') {
      if (id === 'water') pintar(id, 'fill-color', PLANO.agua);
      else if (id === 'park') {
        pintar(id, 'fill-color', PLANO.verde);
        pintar(id, 'fill-opacity', 1);
      } else if (id === 'landcover_wood') {
        // Los bosques cubren media Venezuela: apenas se notan de lejos y toman el verde al acercarse.
        pintar(id, 'fill-color', PLANO.verde);
        pintar(id, 'fill-opacity', ['interpolate', ['linear'], ['zoom'], 5, 0.12, 9, 0.35, 12, 0.7]);
      } else {
        pintar(id, 'fill-color', PLANO.zona);
        pintar(id, 'fill-outline-color', PLANO.zona);
      }
    } else if (type === 'line') {
      if (id === 'waterway') pintar(id, 'line-color', PLANO.agua);
      else if (id === 'boundary_2') pintar(id, 'line-color', PLANO.frontera);
      else if (id.startsWith('boundary')) pintar(id, 'line-color', PLANO.estado);
      else if (id.includes('casing')) pintar(id, 'line-color', PLANO.borde);
      else pintar(id, 'line-color', PLANO.calle);
    } else if (type === 'symbol') {
      const tenue = id.startsWith('label_state') || id.startsWith('label_country') || id.startsWith('water_name');
      pintar(id, 'text-color', id.startsWith('water_name') ? colores.aguaTexto : tenue ? colores.tenue : colores.tinta2);
      pintar(id, 'text-halo-color', PLANO.tierra);
      pintar(id, 'text-halo-width', 1.6);
    }
  }
}

const reducido = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Qué es cada tipo de lugar, para la leyenda y la pista al pasar el cursor. */
const NOMBRE_TIPO: Record<TipoLugar, string> = {
  consultorio: 'Médico',
  clinica: 'Clínica',
  farmacia: 'Farmacia',
  laboratorio: 'Laboratorio',
  imagen: 'Rayos X y ecografía',
};

/**
 * Lo que dice la pista de un punto: el nombre (en un consultorio, el del médico, que es a quien se
 * busca), debajo qué es (en un médico, su especialidad) y, en gris, el consultorio o la sede.
 */
function pista(l: Lugar): { nombre: string; detalle: string; lugar: string } {
  if (l.tipo === 'consultorio' && l.medicos.length > 0) {
    const [primero] = l.medicos;
    const otros = l.medicos.length - 1;
    const especialidades = primero.especialidades ?? [];
    const especialidad =
      especialidades.length === 0
        ? primero.profesion || NOMBRE_TIPO.consultorio
        : especialidades.length <= 2
          ? especialidades.join(' · ')
          : `${especialidades.slice(0, 2).join(' · ')} y más`;
    return {
      nombre: otros > 0 ? `${primero.nombre} y ${otros} más` : primero.nombre,
      detalle: especialidad,
      lugar: l.titulo,
    };
  }
  return { nombre: l.titulo, detalle: NOMBRE_TIPO[l.tipo], lugar: l.sede ?? '' };
}

function geojson(lugares: Lugar[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: lugares.map((l) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [l.lng, l.lat] },
      properties: { clave: l.clave, tipo: l.tipo, titulo: l.titulo, ciudad: l.ciudad ?? '', ...pista(l) },
    })),
  };
}

/**
 * Icono de cada tipo de lugar (viewBox 24×24), los mismos de Lucide que en el resto de la web:
 * Stethoscope para los médicos, Hospital, Pill y FlaskConical para los demás. Todos en trazo.
 */
const ICONO_TIPO: Record<TipoLugar, { trazos: string[]; relleno: boolean }> = {
  consultorio: {
    relleno: false,
    trazos: [
      'M11 2v2',
      'M5 2v2',
      'M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1',
      'M8 15a6 6 0 0 0 12 0v-3',
      'M22 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    ],
  },
  clinica: {
    relleno: false,
    trazos: [
      'M12 6v4',
      'M14 14h-4',
      'M14 18h-4',
      'M14 8h-4',
      'M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2',
      'M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18',
    ],
  },
  farmacia: {
    relleno: false,
    trazos: ['m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z', 'm8.5 8.5 7 7'],
  },
  laboratorio: {
    relleno: false,
    trazos: [
      'M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2',
      'M6.453 15h11.094',
      'M8.5 2h7',
    ],
  },
  imagen: {
    relleno: false,
    trazos: ['M3 7V5a2 2 0 0 1 2-2h2', 'M17 3h2a2 2 0 0 1 2 2v2', 'M21 17v2a2 2 0 0 1-2 2h-2', 'M7 21H5a2 2 0 0 1-2-2v-2', 'M7 12h10'],
  },
};

/** Color del icono sobre el círculo: blanco, salvo en el ámbar, donde el blanco apenas se ve. */
const TRAZO_TIPO: Record<TipoLugar, string> = {
  consultorio: '#FFFFFF',
  clinica: '#FFFFFF',
  farmacia: '#FFFFFF',
  laboratorio: colores.tinta,
  imagen: '#FFFFFF',
};

/** El icono como SVG (para el alfiler y la leyenda). */
function svgIcono(tipo: TipoLugar, color: string, grosor = 2.2) {
  const { trazos, relleno } = ICONO_TIPO[tipo];
  return trazos
    .map((d) =>
      relleno
        ? `<path d="${d}" fill="${color}"/>`
        : `<path d="${d}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('');
}

/** La silueta de gota del alfiler (punta en 0,0; círculo de radio 17 centrado en 0,-31). */
const GOTA = 'M0 0 C-5 -9 -17 -17 -17 -31 A17 17 0 1 1 17 -31 C17 -17 5 -9 0 0Z';

/**
 * Marcador de un tipo para la capa del mapa: gota blanca con el icono de su color, como un alfiler
 * de papel sobre el plano. Dibujado a 2× para pantallas nítidas; se ancla por la punta.
 */
function imagenPunto(tipo: TipoLugar): ImageData {
  const ancho = 64;
  const alto = 84;
  const escalaGota = 1.3;
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d')!;
  ctx.save();
  ctx.translate(32, alto - 8);
  ctx.scale(escalaGota, escalaGota);
  ctx.shadowColor = `rgba(${tonoSombra},0.32)`;
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#FFFFFF';
  ctx.fill(new Path2D(GOTA));
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = `rgba(${tonoSombra},0.12)`;
  ctx.lineWidth = 1;
  ctx.stroke(new Path2D(GOTA));
  ctx.restore();
  const centroY = alto - 8 - 31 * escalaGota;
  const { trazos, relleno } = ICONO_TIPO[tipo];
  const escala = relleno ? 1.2 : 1.05;
  ctx.save();
  ctx.translate(32 - 12 * escala, centroY - 12 * escala);
  ctx.scale(escala, escala);
  ctx.strokeStyle = TINTA_TIPO[tipo];
  ctx.fillStyle = TINTA_TIPO[tipo];
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of trazos) {
    const trazo = new Path2D(d);
    if (relleno) ctx.fill(trazo);
    else ctx.stroke(trazo);
  }
  ctx.restore();
  return ctx.getImageData(0, 0, ancho, alto);
}

/** El alfiler del lugar elegido: el del logo, del color de su tipo y con su icono. */
function elementoAlfiler(tipo: TipoLugar) {
  const el = document.createElement('div');
  el.className = 'ml-alfiler';
  el.innerHTML = `<svg width="40" height="50" viewBox="-20 -48 40 50" aria-hidden="true">
    <path d="${GOTA}" fill="${COLOR_TIPO[tipo]}" stroke="#fff" stroke-width="3"/>
    <g transform="translate(-10.5 -41.5) scale(0.875)">${svgIcono(tipo, TRAZO_TIPO[tipo], 2.4)}</g>
  </svg>`;
  return el;
}

/** Lo que guarda cada punto del mapa (las propiedades de su GeoJSON). */
type DatosPunto = { clave: string; tipo: TipoLugar; nombre: string; ciudad: string };

const PLURAL_TIPO: Record<TipoLugar, [string, string]> = {
  consultorio: ['médico', 'médicos'],
  clinica: ['clínica', 'clínicas'],
  farmacia: ['farmacia', 'farmacias'],
  laboratorio: ['laboratorio', 'laboratorios'],
  imagen: ['centro de imagen', 'centros de imagen'],
};

/** Clases de nombre del mapa que sirven para decir en qué sector está un grupo. */
const CLASES_SECTOR = new Set(['suburb', 'neighbourhood', 'quarter', 'village', 'hamlet', 'town']);

/**
 * El nombre de la zona de un grupo. De cerca, el sector o la urbanización más cercana según el propio
 * mapa (sin pedir nada a otro servicio), con su ciudad; de lejos, o si no hay sector cerca, las ciudades
 * de los lugares del grupo.
 */
function zonaDelGrupo(m: MapaMaplibre, [lng, lat]: [number, number], puntos: DatosPunto[]): string {
  const cuenta = new Map<string, number>();
  for (const p of puntos) if (p.ciudad) cuenta.set(p.ciudad, (cuenta.get(p.ciudad) ?? 0) + 1);
  const ciudades = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const textoCiudades =
    ciudades.length <= 1
      ? (ciudades[0] ?? '')
      : ciudades.length === 2
        ? `${ciudades[0]} y ${ciudades[1]}`
        : `${ciudades[0]}, ${ciudades[1]} y ${ciudades.length - 2} más`;

  if (m.getZoom() >= 9) {
    let sector: string | null = null;
    let distancia = Infinity;
    const coseno = Math.cos((lat * Math.PI) / 180);
    for (const f of m.querySourceFeatures('openmaptiles', { sourceLayer: 'place' })) {
      if (f.geometry.type !== 'Point' || !CLASES_SECTOR.has(String(f.properties.class))) continue;
      const nombre = (f.properties['name:es'] ?? f.properties.name) as string | undefined;
      if (!nombre) continue;
      const [x, y] = f.geometry.coordinates;
      const d = Math.hypot((x - lng) * coseno, y - lat);
      if (d < distancia) {
        distancia = d;
        sector = nombre;
      }
    }
    // Unos 3 km: más lejos, el sector ya no describe dónde está el grupo.
    if (sector && distancia < 0.028) {
      return ciudades.length === 1 && ciudades[0] !== sector ? `${sector} · ${ciudades[0]}` : sector;
    }
  }
  return textoCiudades || 'Esta zona';
}

/** La ficha de un grupo: su zona y, en grande, cuántos lugares hay de cada tipo. */
function fichaDeGrupo(zona: string, puntos: DatosPunto[]) {
  const caja = document.createElement('div');
  const titulo = document.createElement('b');
  titulo.textContent = zona;
  const tipos = document.createElement('div');
  tipos.className = 'ml-grupo-tipos';
  const porTipo = new Map<TipoLugar, number>();
  for (const p of puntos) porTipo.set(p.tipo, (porTipo.get(p.tipo) ?? 0) + 1);
  for (const [tipo, n] of [...porTipo.entries()].sort((a, b) => b[1] - a[1])) {
    const item = document.createElement('div');
    item.className = 'ml-grupo-tipo';
    item.style.setProperty('--ml-tono', COLOR_TIPO[tipo]);
    const icono = document.createElement('i');
    icono.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24">${svgIcono(tipo, TINTA_TIPO[tipo], 2.2)}</svg>`;
    const cifra = document.createElement('strong');
    cifra.textContent = String(n);
    const nombre = document.createElement('small');
    nombre.textContent = PLURAL_TIPO[tipo][n === 1 ? 0 : 1];
    const textos = document.createElement('div');
    textos.append(cifra, nombre);
    item.append(icono, textos);
    tipos.append(item);
  }
  const pie = document.createElement('p');
  pie.className = 'ml-grupo-pie';
  pie.textContent = 'Haz clic para acercarte';
  caja.append(titulo, tipos, pie);
  return caja;
}

export function MapaLugares({
  lugares,
  seleccionado,
  resaltado,
  onSeleccionar,
}: {
  lugares: Lugar[];
  seleccionado: string | null;
  resaltado: string | null;
  onSeleccionar: (clave: string | null) => void;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaMaplibre | null>(null);
  const alfiler = useRef<Marker | null>(null);
  const globo = useRef<Popup | null>(null);
  const pistaGlobo = useRef<Popup | null>(null);
  const elegido = useRef(seleccionado);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const alSeleccionar = useRef(onSeleccionar);
  const datos = useRef(lugares);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    alSeleccionar.current = onSeleccionar;
    datos.current = lugares;
    elegido.current = seleccionado;
  });

  // Crear el mapa una sola vez; la librería se carga aparte para no pesar en el resto de la web.
  useEffect(() => {
    let cancelado = false;
    void import('maplibre-gl').then((m) => {
      const maplibregl = (m as unknown as { default?: typeof m }).default ?? m;
      if (cancelado || !contenedor.current) return;
      lib.current = maplibregl;
      const mapaNuevo = new maplibregl.Map({
        container: contenedor.current,
        style: ESTILO,
        center: VENEZUELA.centro,
        zoom: VENEZUELA.zoom,
        attributionControl: { compact: true },
        cooperativeGestures: false,
      });
      mapa.current = mapaNuevo;
      mapaNuevo.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
      // «Dónde estoy»: la ubicación se queda en el navegador, no se envía a nuestra API.
      mapaNuevo.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: false } }), 'bottom-right');

      mapaNuevo.on('error', (e) => {
        if (!mapaNuevo.isStyleLoaded() && String(e.error?.message ?? '').length) setFallo(true);
      });

      mapaNuevo.on('load', () => {
        pintarPlano(mapaNuevo);
        mapaNuevo.addSource('lugares', {
          type: 'geojson',
          data: geojson(datos.current),
          cluster: true,
          clusterRadius: 46,
          clusterMaxZoom: 13,
        });
        mapaNuevo.addSource('foco', { type: 'geojson', data: geojson([]) });

        mapaNuevo.addLayer({
          id: 'grupos-halo',
          type: 'circle',
          source: 'lugares',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': colores.agua,
            'circle-opacity': 0.16,
            'circle-radius': ['step', ['get', 'point_count'], 25, 10, 30, 40, 36],
          },
        });
        mapaNuevo.addLayer({
          id: 'grupos',
          type: 'circle',
          source: 'lugares',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': colores.relleno,
            'circle-radius': ['step', ['get', 'point_count'], 17, 10, 21, 40, 26],
            'circle-stroke-width': 3,
            'circle-stroke-color': '#FFFFFF',
          },
        });
        mapaNuevo.addLayer({
          id: 'grupos-numero',
          type: 'symbol',
          source: 'lugares',
          filter: ['has', 'point_count'],
          layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13 },
          paint: { 'text-color': '#ffffff' },
        });
        mapaNuevo.addLayer({
          id: 'foco-halo',
          type: 'circle',
          source: 'foco',
          paint: {
            'circle-radius': 20,
            'circle-color': colores.agua,
            'circle-opacity': 0.28,
            // Detrás de la cabeza de la gota, no de su punta.
            'circle-translate': [0, -18],
          },
        });
        for (const tipo of Object.keys(ICONO_TIPO) as TipoLugar[]) {
          mapaNuevo.addImage(`punto-${tipo}`, imagenPunto(tipo), { pixelRatio: 2 });
        }
        mapaNuevo.addLayer({
          id: 'puntos',
          type: 'symbol',
          source: 'lugares',
          filter: ['!', ['has', 'point_count']],
          layout: {
            'icon-image': ['concat', 'punto-', ['get', 'tipo']],
            'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.8, 12, 1.05, 15, 1.2],
            'icon-anchor': 'bottom',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
        });

        mapaNuevo.on('click', 'grupos', (e) => {
          const grupo = e.features?.[0];
          if (!grupo) return;
          const fuente = mapaNuevo.getSource('lugares') as GeoJSONSource;
          void fuente.getClusterExpansionZoom(grupo.properties.cluster_id as number).then((zoom) => {
            mapaNuevo.easeTo({
              center: (grupo.geometry as Point).coordinates as [number, number],
              zoom,
              duration: reducido() ? 0 : 600,
            });
          });
        });
        mapaNuevo.on('click', 'puntos', (e) => {
          const clave = e.features?.[0]?.properties.clave as string | undefined;
          if (clave) alSeleccionar.current(clave);
        });
        // Al pasar el cursor por un punto: su nombre y qué es (médico, clínica, farmacia o laboratorio).
        const pistaFlotante = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: [0, -40],
          className: 'ml-globo ml-pista',
        });
        pistaGlobo.current = pistaFlotante;
        let pistaDe: string | null = null;
        mapaNuevo.on('mousemove', 'puntos', (e) => {
          const punto = e.features?.[0];
          if (!punto) return;
          const { clave, nombre, detalle, lugar, tipo } = punto.properties as {
            clave: string;
            nombre: string;
            detalle: string;
            lugar: string;
            tipo: TipoLugar;
          };
          // El elegido ya muestra su nombre en el globo.
          if (clave === elegido.current) {
            pistaFlotante.remove();
            pistaDe = null;
            return;
          }
          if (clave === pistaDe && pistaFlotante.isOpen()) return;
          pistaDe = clave;
          const caja = document.createElement('div');
          const titulo = document.createElement('b');
          titulo.textContent = nombre;
          const linea = document.createElement('span');
          linea.textContent = detalle;
          linea.style.color = TINTA_TIPO[tipo];
          caja.append(titulo, linea);
          if (lugar) {
            const donde = document.createElement('em');
            donde.textContent = lugar;
            caja.append(donde);
          }
          pistaFlotante
            .setLngLat((punto.geometry as Point).coordinates as [number, number])
            .setDOMContent(caja)
            .addTo(mapaNuevo);
        });
        mapaNuevo.on('mouseleave', 'puntos', () => {
          pistaFlotante.remove();
          pistaDe = null;
        });
        // Al pasar el cursor por un grupo: en qué zona está y qué hay dentro, sin tener que acercarse.
        const fichaGrupo = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 30,
          maxWidth: '320px',
          className: 'ml-globo ml-pista ml-grupo',
        });
        let grupoDe: number | null = null;
        let turno = 0;
        const cerrarFichaGrupo = () => {
          turno += 1;
          grupoDe = null;
          fichaGrupo.remove();
        };
        mapaNuevo.on('mousemove', 'grupos', (e) => {
          const grupo = e.features?.[0];
          if (!grupo) return;
          const id = grupo.properties.cluster_id as number;
          if (id === grupoDe) return;
          grupoDe = id;
          const mio = ++turno;
          const centro = (grupo.geometry as Point).coordinates as [number, number];
          const total = grupo.properties.point_count as number;
          const fuente = mapaNuevo.getSource('lugares') as GeoJSONSource;
          void fuente
            .getClusterLeaves(id, Math.min(total, 500), 0)
            .then((hojas) => {
              if (mio !== turno) return;
              const puntos = hojas.map((h) => h.properties as DatosPunto);
              fichaGrupo
                .setLngLat(centro)
                .setDOMContent(fichaDeGrupo(zonaDelGrupo(mapaNuevo, centro, puntos), puntos))
                .addTo(mapaNuevo);
            })
            .catch(() => undefined);
        });
        mapaNuevo.on('mouseleave', 'grupos', cerrarFichaGrupo);
        mapaNuevo.on('movestart', cerrarFichaGrupo);
        for (const capa of ['grupos', 'puntos']) {
          mapaNuevo.on('mouseenter', capa, () => (mapaNuevo.getCanvas().style.cursor = 'pointer'));
          mapaNuevo.on('mouseleave', capa, () => (mapaNuevo.getCanvas().style.cursor = ''));
        }
        setListo(true);
      });
    });
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
      // Si el mapa se vuelve a crear (recarga en caliente), espera a que cargue antes de usarlo.
      setListo(false);
    };
  }, []);

  // Datos nuevos (filtros): se cambian los puntos y se encuadran.
  useEffect(() => {
    const m = mapa.current;
    const ml = lib.current;
    if (!listo || !m || !ml) return;
    (m.getSource('lugares') as GeoJSONSource).setData(geojson(lugares));
    if (lugares.length === 0) return;
    const caja = new ml.LngLatBounds();
    for (const l of lugares) caja.extend([l.lng, l.lat]);
    m.fitBounds(caja, { padding: 70, maxZoom: 13, duration: reducido() ? 0 : 700 });
  }, [listo, lugares]);

  // El que señala la lista con el ratón: un halo.
  useEffect(() => {
    const m = mapa.current;
    if (!listo || !m) return;
    // El elegido ya se ve con su alfiler: el halo solo marca a los demás.
    const lugar = resaltado === seleccionado ? undefined : lugares.find((l) => l.clave === resaltado);
    (m.getSource('foco') as GeoJSONSource).setData(geojson(lugar ? [lugar] : []));
  }, [listo, resaltado, seleccionado, lugares]);

  // El elegido: alfiler con su icono, globo con el nombre y vuelo hasta él.
  useEffect(() => {
    const m = mapa.current;
    const ml = lib.current;
    if (!listo || !m || !ml) return;
    alfiler.current?.remove();
    globo.current?.remove();
    pistaGlobo.current?.remove();
    const lugar = lugares.find((l) => l.clave === seleccionado);
    // La gota blanca del elegido se esconde: en su sitio va el alfiler de color.
    m.setFilter('puntos', ['all', ['!', ['has', 'point_count']], ['!=', ['get', 'clave'], lugar?.clave ?? '']]);
    if (!lugar) return;
    alfiler.current = new ml.Marker({ element: elementoAlfiler(lugar.tipo), anchor: 'bottom' })
      .setLngLat([lugar.lng, lugar.lat])
      .addTo(m);
    const texto = document.createElement('div');
    texto.className = 'ml-globo-texto';
    texto.textContent = lugar.sede ? `${lugar.titulo} · ${lugar.sede}` : lugar.titulo;
    globo.current = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 52, className: 'ml-globo' })
      .setLngLat([lugar.lng, lugar.lat])
      .setDOMContent(texto)
      .addTo(m);
    m.flyTo({
      center: [lugar.lng, lugar.lat],
      zoom: Math.max(m.getZoom(), 14),
      duration: reducido() ? 0 : 900,
      essential: false,
    });
  }, [listo, seleccionado, lugares]);

  return (
    <div className="ml-marco">
      <style>{CSS}</style>
      <div ref={contenedor} className="ml-mapa" role="region" aria-label="Mapa de los lugares" />
      {fallo ? (
        <div className="ml-aviso" role="status">
          No pudimos cargar el mapa. La lista sigue funcionando y «Cómo llegar» abre la ruta en tu app de mapas.
        </div>
      ) : null}
      <div className="ml-leyenda" aria-hidden="true">
        {(
          [
            ['consultorio', NOMBRE_TIPO.consultorio],
            ['clinica', NOMBRE_TIPO.clinica],
            ['farmacia', NOMBRE_TIPO.farmacia],
            ['laboratorio', NOMBRE_TIPO.laboratorio],
            ['imagen', NOMBRE_TIPO.imagen],
          ] as const
        ).map(([tipo, texto]) => (
          <span key={tipo}>
            <i>
              <svg width="12" height="12" viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: svgIcono(tipo, TINTA_TIPO[tipo], 2.6) }} />
            </i>
            {texto}
          </span>
        ))}
      </div>
    </div>
  );
}

const CSS = `
.ml-marco { position: relative; width: 100%; height: 100%; border-radius: 26px; overflow: hidden; background: ${PLANO.tierra}; border: 1px solid ${colores.linea}; }
.ml-mapa { position: absolute; inset: 0; }
.ml-mapa .maplibregl-ctrl-group { border-radius: 14px; overflow: hidden; box-shadow: 0 6px 18px rgba(${tonoSombra},0.14); }
.ml-mapa .maplibregl-ctrl-group button { width: 36px; height: 36px; }
.ml-alfiler { filter: drop-shadow(0 6px 10px rgba(${tonoSombra},0.3)); }
.ml-alfiler svg { display: block; animation: ml-caer 520ms cubic-bezier(0.34, 1.56, 0.64, 1); }
.ml-globo .maplibregl-popup-content { border-radius: 999px; padding: 8px 14px; box-shadow: 0 10px 26px rgba(${tonoSombra},0.18); }
.ml-globo:not(.ml-pista) .maplibregl-popup-content { background: ${colores.relleno}; padding: 6px 13px; box-shadow: ${sombrasWeb.brillo}; }
.ml-globo:not(.ml-pista) .ml-globo-texto { color: ${colores.sobreAgua}; font-size: 12.5px; }
.ml-globo .maplibregl-popup-tip { display: none; }
.ml-pista { pointer-events: none; }
.ml-pista .maplibregl-popup-content { border-radius: 16px; padding: 8px 13px; max-width: 280px; }
.ml-pista b, .ml-pista span, .ml-pista em { display: block; }
.ml-pista em { font-style: normal; font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tenue}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ml-pista b { font-family: ${fuentes.semi}; font-weight: normal; font-size: 14px; color: ${colores.tinta}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ml-pista span { font-family: ${fuentes.media}; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ml-grupo .maplibregl-popup-content { max-width: 320px; padding: 12px 14px; }
.ml-grupo-tipos { display: grid; grid-template-columns: repeat(2, minmax(124px, 1fr)); gap: 8px; margin: 10px 0 8px; }
.ml-grupo-tipo { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 14px; background: ${colores.superficie2}; }
.ml-grupo-tipo i { width: 36px; height: 36px; flex-shrink: 0; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center;
  background: color-mix(in srgb, var(--ml-tono) 14%, #FFFFFF); }
.ml-grupo-tipo strong { display: block; font-family: ${fuentes.negrita}; font-weight: 700; font-size: 20px; line-height: 22px; color: ${colores.tinta}; }
.ml-grupo-tipo small { display: block; font-family: ${fuentes.media}; font-size: 12px; line-height: 15px; color: ${colores.tenue}; }
.ml-grupo-pie { margin: 0; font-family: ${fuentes.semi}; font-size: 11.5px; color: ${colores.aguaTexto}; }
.ml-globo-texto { font-family: ${fuentes.semi}; font-size: 13px; color: ${colores.tinta}; white-space: nowrap; max-width: 280px; overflow: hidden; text-overflow: ellipsis; }
.ml-leyenda { position: absolute; left: 14px; top: 14px; display: flex; gap: 12px; flex-wrap: wrap; padding: 8px 14px; border-radius: 999px;
  background: rgba(255,255,255,0.92); box-shadow: 0 6px 18px rgba(${tonoSombra},0.12); font-family: ${fuentes.media}; font-size: 12px; color: ${colores.tinta2}; }
.ml-leyenda span { display: inline-flex; align-items: center; gap: 6px; }
.ml-leyenda i { width: 20px; height: 20px; border-radius: 10px; background: #fff; border: 1px solid ${colores.linea}; box-shadow: 0 1px 3px rgba(${tonoSombra},0.2); display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; }
.ml-aviso { position: absolute; inset: auto 16px 16px 16px; padding: 12px 16px; border-radius: 14px; background: #fff; color: ${colores.tinta2};
  font-family: ${fuentes.media}; font-size: 14px; box-shadow: 0 6px 18px rgba(${tonoSombra},0.12); }
@keyframes ml-caer { from { opacity: 0; transform: translateY(-18px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .ml-alfiler svg { animation: none; } }
`;
