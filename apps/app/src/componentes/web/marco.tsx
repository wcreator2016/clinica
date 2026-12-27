import { router, usePathname } from 'expo-router';
import {
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  LocateFixed,
  MessagesSquare,
  ShieldCheck,
  Stethoscope,
  Store,
  Truck,
  UserRound,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNoLeidos } from '@/datos/mensajes';
import { rutaActual } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios } from '@/tema/tokens';
import { Texto } from '../base';
import { BarraLateral, type Destino } from './barra-lateral';
import { BotonCta, BotonEntrar, CSS_BOTONES_MENU } from './menu-portada';
import { useVentana } from '@/componentes/web/use-ventana';

/** `solo`: para quién es cada destino. «paciente» incluye a quien aún no ha entrado. */
type Rol = 'medico' | 'paciente' | 'admin' | 'negocio';
const todos: (Destino & { solo?: Rol | Rol[] })[] = [
  {
    ruta: '/buscar',
    etiqueta: 'Directorio',
    icono: Stethoscope,
    activoSi: (p) => p.startsWith('/buscar') || p.startsWith('/medico') || p.startsWith('/clinica') || p.startsWith('/lugar'),
  },
  { ruta: '/mapa', etiqueta: 'Cerca de mí', icono: LocateFixed, activoSi: (p) => p.startsWith('/mapa'), solo: ['paciente', 'medico'] },
  { ruta: '/agenda', etiqueta: 'Agenda', icono: CalendarRange, activoSi: (p) => p.startsWith('/agenda'), solo: 'medico' },
  { ruta: '/citas', etiqueta: 'Mis citas', icono: CalendarDays, activoSi: (p) => p.startsWith('/citas'), solo: 'paciente' },
  { ruta: '/horarios', etiqueta: 'Horarios', icono: CalendarClock, activoSi: (p) => p.startsWith('/horarios'), solo: 'medico' },
  { ruta: '/negocio', etiqueta: 'Mi negocio', icono: Store, activoSi: (p) => p.startsWith('/negocio'), solo: 'negocio' },
  {
    ruta: '/servicios',
    etiqueta: 'Servicios',
    icono: Truck,
    activoSi: (p) => p.startsWith('/servicios'),
    solo: ['paciente', 'medico'],
  },
  { ruta: '/admin', etiqueta: 'Revisión', icono: ShieldCheck, activoSi: (p) => p.startsWith('/admin'), solo: 'admin' },
  { ruta: '/avisos', etiqueta: 'Bandeja', icono: MessagesSquare, activoSi: (p) => p.startsWith('/avisos') },
  { ruta: '/perfil', etiqueta: 'Perfil', icono: UserRound, activoSi: (p) => p.startsWith('/perfil') },
];

const fechaLarga = new Intl.DateTimeFormat('es-VE', {
  timeZone: 'America/Caracas',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Nombres para la barra de abajo del teléfono, donde no caben los de la barra lateral. */
const ETIQUETA_CORTA: Record<string, string> = { '/buscar': 'Inicio', '/mapa': 'Mapa' };

/** En el teléfono, el médico abre estos desde su Perfil: siete botones no caben en 360 px. */
const DESDE_PERFIL_MEDICO = ['/mapa', '/servicios'] as const;
const vaEnPerfil = (r: string) => DESDE_PERFIL_MEDICO.some((d) => r.startsWith(d));

/** Por debajo de este ancho, la web usa barra inferior como el móvil. */
export const ESTRECHO = 768;

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Marco de la app web: barra lateral estrecha, cabecera con fecha y acción principal. */
export function MarcoWeb({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { usuario, token, cerrar } = useSesion();
  const esMedico = usuario?.rol === 'medico';
  const sinLeer = useNoLeidos(token);
  const destinos: Destino[] = todos
    .filter((d) => {
      const rol: Rol = esMedico ? 'medico' : usuario?.rol === 'admin' || usuario?.rol === 'negocio' ? usuario.rol : 'paciente';
      return !d.solo || (Array.isArray(d.solo) ? d.solo.includes(rol) : d.solo === rol);
    })
    .map((d) => (d.ruta === '/avisos' ? { ...d, insignia: sinLeer.mensajes + sinLeer.avisos } : d));
  const entrar = () => router.push({ pathname: '/entrar', params: { volver: rutaActual(ruta) } });
  const { width } = useVentana();
  const angosta = width < 1000;

  // En el navegador del teléfono, la barra lateral se come el ancho: barra inferior.
  if (width < ESTRECHO) {
    const enBarra = esMedico ? destinos.filter((d) => !vaEnPerfil(d.ruta)) : destinos;
    return (
      <View style={[estilos.marco, { flexDirection: 'column' }]}>
        <View style={{ flex: 1 }}>{children}</View>
        <View style={estilos.barraInferior} accessibilityRole="tablist">
          {enBarra.map((d) => {
            const activo = d.activoSi(ruta) || (esMedico && d.ruta === '/perfil' && vaEnPerfil(ruta));
            const Icono = d.icono;
            return (
              <Pressable
                key={d.ruta}
                onPress={() => router.push(d.ruta as never)}
                accessibilityRole="tab"
                accessibilityLabel={d.etiqueta}
                accessibilityState={{ selected: activo }}
                aria-selected={activo}
                style={[estilos.botonInferior, activo && { backgroundColor: colores.aguaSuave }]}
              >
                <View>
                  <Icono size={21} color={activo ? colores.tinta : colores.tenue} strokeWidth={1.9} />
                  {d.insignia && !activo ? <View style={estilos.puntoInsignia} accessibilityLabel={`${d.insignia} sin leer`} /> : null}
                </View>
                {/* Una sola línea en 360 px: los nombres largos llevan aquí una versión corta. */}
                <Texto variante="etiqueta" numberOfLines={1} color={activo ? colores.tinta : colores.tenue} style={{ fontSize: 12 }}>
                  {ETIQUETA_CORTA[d.ruta] ?? d.etiqueta}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={estilos.marco}>
      <View style={[estilos.lateral, angosta && { width: 100, paddingHorizontal: 14 }]}>
        <BarraLateral
          destinos={destinos}
          ruta={ruta}
          angosta={angosta}
          usuario={usuario}
          onEntrar={entrar}
          onSalir={() => void cerrar().then(() => router.replace('/'))}
        />
      </View>

      <View style={{ flex: 1 }}>
        <View style={estilos.cabecera}>
          <View style={estilos.cabeceraInterior}>
            <View style={estilos.fecha}>
              <View style={estilos.punto} />
              <Texto variante="cuerpoSm" color={colores.tinta2}>
                {mayuscula(fechaLarga.format(new Date()))}
              </Texto>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacios.sm }}>
              <style>{CSS_BOTONES_MENU}</style>
              {!token ? <BotonEntrar onClick={entrar} /> : null}
              {esMedico || usuario?.rol === 'admin' || usuario?.rol === 'negocio' ? null : <BotonCta texto="Reservar cita" icono={CalendarPlus} onClick={() => router.push('/buscar')} />}
            </View>
          </View>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
}

/** Página de la web: desplazamiento propio y columna de hasta 1200 px. */
export function PaginaWeb({ children, ancho = 1200 }: { children: ReactNode; ancho?: number }) {
  const { width } = useVentana();
  const estrecho = width < ESTRECHO;
  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: estrecho ? espacios.md : espacios.xl,
        paddingTop: estrecho ? espacios.md : 0,
        paddingBottom: espacios.xxl,
      }}
    >
      <View style={{ width: '100%', maxWidth: ancho, alignSelf: 'center', gap: espacios.lg }}>{children}</View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  puntoInsignia: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colores.agua,
    borderWidth: 1.5,
    borderColor: colores.superficie,
  },
  marco: { flex: 1, flexDirection: 'row', backgroundColor: colores.fondo, minHeight: '100%' as never },
  // Por encima del contenido: si no, la página tapa la burbuja con el nombre de cada botón.
  // Como la referencia: 80 px de barra a 22 px del borde y 18 px arriba y abajo.
  lateral: { width: 124, paddingVertical: 18, paddingHorizontal: 22, zIndex: 20 },
  cabecera: { minHeight: 76, paddingHorizontal: espacios.xl, justifyContent: 'center' },
  cabeceraInterior: {
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fecha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barraInferior: {
    flexDirection: 'row',
    backgroundColor: colores.superficie,
    borderTopWidth: 1,
    borderTopColor: colores.linea,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  botonInferior: { flex: 1, minHeight: 52, borderRadius: radios.md, alignItems: 'center', justifyContent: 'center', gap: 2 },
  punto: { width: 9, height: 9, borderRadius: 5, backgroundColor: colores.agua },
});
