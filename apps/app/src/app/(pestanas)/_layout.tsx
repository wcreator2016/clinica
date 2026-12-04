import { Tabs } from 'expo-router/js-tabs';
import { Bell, CalendarDays, Search, Map, UserRound } from 'lucide-react-native';
import { colores, fuentes } from '@/tema/tokens';

/** Barra inferior del paciente: 5 destinos como máximo (DESIGN.md, Layout). */
export default function Pestanas() {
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
        options={{ title: 'Mapa', tabBarIcon: ({ color }) => <Map size={22} color={color} strokeWidth={1.9} /> }}
      />
      <Tabs.Screen
        name="citas"
        options={{
          title: 'Mis citas',
          tabBarIcon: ({ color }) => <CalendarDays size={22} color={color} strokeWidth={1.9} />,
        }}
      />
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
