import { Tabs } from 'expo-router/js-tabs';
import { Bell, CalendarDays, CalendarRange, Inbox, Search, Map, UserRound } from 'lucide-react-native';
import { useSesion } from '@/sesion/sesion';
import { colores, fuentes } from '@/tema/tokens';

/**
 * Barra inferior: 5 destinos como máximo (DESIGN.md, Layout). El médico ve Agenda y
 * Solicitudes en lugar de Mapa y Mis citas; el resto, al revés.
 */
export default function Pestanas() {
  const esMedico = useSesion().usuario?.rol === 'medico';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colores.tinta,
        tabBarInactiveTintColor: colores.tenue,
        tabBarActiveBackgroundColor: colores.aguaSuave,
        tabBarStyle: {
          backgroundColor: colores.superficie,
          borderTopColor: colores.linea,
          minHeight: 64,
        },
        tabBarItemStyle: { borderRadius: 14, marginHorizontal: 4, marginVertical: 6 },
        tabBarLabelStyle: { fontFamily: fuentes.semi, fontSize: 12.5 },
        sceneStyle: { backgroundColor: colores.fondo },
      }}>
      <Tabs.Screen
        name="buscar"
        options={{ title: 'Buscar', tabBarIcon: ({ color }) => <Search size={22} color={color} strokeWidth={1.9} /> }}
      />
      <Tabs.Screen
        name="mapa"
        options={{ href: esMedico ? null : undefined, title: 'Mapa', tabBarIcon: ({ color }) => <Map size={22} color={color} strokeWidth={1.9} /> }}
      />
      <Tabs.Screen
        name="citas"
        options={{
          href: esMedico ? null : undefined,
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
      <Tabs.Screen
        name="solicitudes"
        options={{
          href: esMedico ? undefined : null,
          title: 'Solicitudes',
          tabBarIcon: ({ color }) => <Inbox size={22} color={color} strokeWidth={1.9} />,
        }}
      />
      <Tabs.Screen name="horarios" options={{ href: null, title: 'Horarios' }} />
      <Tabs.Screen
        name="avisos"
        options={{ title: 'Avisos', tabBarIcon: ({ color }) => <Bell size={22} color={color} strokeWidth={1.9} /> }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Perfil', tabBarIcon: ({ color }) => <UserRound size={22} color={color} strokeWidth={1.9} /> }}
      />
    </Tabs>
  );
}
