import { Tabs } from 'expo-router/js-tabs';
import { CalendarDays, CalendarRange, House, Inbox, Search, UserRound } from 'lucide-react-native';
import { useNoLeidos } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes } from '@/tema/tokens';

/**
 * Barra inferior: 5 destinos como máximo (DESIGN.md, Layout). El médico ve Agenda en lugar
 * de Inicio y Mis citas; un negocio no ve ninguna de las tres (lo suyo está en Mi negocio, desde
 * el Perfil); el resto, Inicio y Mis citas. `solicitudes` solo lleva a la Agenda.
 */
export default function Pestanas() {
  const { usuario, token } = useSesion();
  const esMedico = usuario?.rol === 'medico';
  const esNegocio = usuario?.rol === 'negocio';
  const noLeidos = useNoLeidos(token);
  const pendientes = noLeidos.mensajes + noLeidos.avisos;
  return (
    <Tabs
      // «Atrás» (la flecha de Horarios o el botón de Android) vuelve a la pestaña anterior, no a Buscar.
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colores.tinta,
        tabBarInactiveTintColor: colores.tenue,
        tabBarStyle: {
          backgroundColor: colores.superficie,
          borderTopWidth: 0,
          elevation: 0,
          minHeight: 64,
        },
        tabBarItemStyle: { marginVertical: 6 },
        tabBarLabelStyle: { fontFamily: fuentes.semi, fontSize: 12.5 },
        sceneStyle: { backgroundColor: colores.fondo },
      }}>
      <Tabs.Screen
        name="inicio"
        options={{
          href: esMedico || esNegocio ? null : undefined,
          title: 'Inicio',
          tabBarIcon: ({ color }) => <House size={22} color={color} strokeWidth={1.9} />,
        }}
      />
      <Tabs.Screen
        name="buscar"
        options={{ title: 'Buscar', tabBarIcon: ({ color }) => <Search size={22} color={color} strokeWidth={1.9} /> }}
      />
      <Tabs.Screen
        name="citas"
        options={{
          href: esMedico || esNegocio ? null : undefined,
          title: 'Mis citas',
          tabBarIcon: ({ color }) => <CalendarDays size={22} color={color} strokeWidth={1.9} />,
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          href: esMedico ? undefined : null,
          title: 'Agenda',
          tabBarIcon: ({ color }) => <CalendarRange size={22} color={color} strokeWidth={1.9} />,
        }}
      />
      <Tabs.Screen name="solicitudes" options={{ href: null, title: 'Agenda' }} />
      {/* Sin botón en la barra, pero navegables (Lugares desde Inicio; Horarios desde la Agenda y el Perfil): con `href: null` la pestaña
          queda oculta y expo-router redirige a otra al intentar abrirla. */}
      <Tabs.Screen name="mapa" options={{ title: 'Lugares', tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="horarios" options={{ title: 'Horarios', tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen
        name="avisos"
        options={{
          title: 'Bandeja',
          tabBarIcon: ({ color }) => <Inbox size={22} color={color} strokeWidth={1.9} />,
          tabBarBadge: pendientes > 0 ? (pendientes > 99 ? '99+' : pendientes) : undefined,
          tabBarBadgeStyle: { backgroundColor: colores.relleno, color: colores.sobreTinta, fontFamily: fuentes.negrita, fontSize: 11 },
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Perfil', tabBarIcon: ({ color }) => <UserRound size={22} color={color} strokeWidth={1.9} /> }}
      />
    </Tabs>
  );
}
