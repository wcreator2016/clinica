import { Tabs } from 'expo-router/js-tabs';
import { CalendarDays, CalendarRange, House, Inbox, type LucideIcon, Map as IconoMapa, Search, UserRound } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALTO_BARRA, BarraApp } from '@/componentes/barra-app';
import { EspacioBarra } from '@/componentes/base';
import { useNoLeidos } from '@/datos/mensajes';
import { useSesion } from '@/sesion/sesion';
import { colores } from '@/tema/tokens';

const PACIENTE = ['inicio', 'mapa', 'citas', 'perfil'] as const;
const MEDICO = ['agenda', 'buscar', 'avisos', 'perfil'] as const;
const NEGOCIO = ['buscar', 'avisos', 'perfil'] as const;

const icono = (Icono: LucideIcon) =>
  function IconoPestana({ color }: { color: unknown }) {
    return <Icono size={25} color={color as string} strokeWidth={2.1} />;
  };

/**
 * Barra de abajo: cuatro destinos para el paciente (DESIGN.md, App móvil). Los directorios y los mensajes
 * se abren desde Inicio, y la ayuda desde el Perfil. El médico y el negocio ven los suyos.
 */
export default function Pestanas() {
  const { usuario, token } = useSesion();
  const { bottom } = useSafeAreaInsets();
  const visibles = usuario?.rol === 'medico' ? MEDICO : usuario?.rol === 'negocio' ? NEGOCIO : PACIENTE;
  const noLeidos = useNoLeidos(token);
  const pendientes = noLeidos.mensajes + noLeidos.avisos;
  return (
    <EspacioBarra.Provider value={ALTO_BARRA + bottom}>
      <Tabs
        // «Atrás» vuelve a la pestaña anterior, no a la primera.
        backBehavior="history"
        tabBar={(p) => <BarraApp {...p} visibles={visibles} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colores.fondo } }}>
        <Tabs.Screen name="inicio" options={{ title: 'Inicio', tabBarIcon: icono(House) }} />
        <Tabs.Screen name="buscar" options={{ title: 'Buscar', tabBarIcon: icono(Search) }} />
        <Tabs.Screen name="citas" options={{ title: 'Citas', tabBarIcon: icono(CalendarDays) }} />
        <Tabs.Screen name="agenda" options={{ title: 'Agenda', tabBarIcon: icono(CalendarRange) }} />
        <Tabs.Screen name="ayuda" options={{ title: 'Ayuda' }} />
        <Tabs.Screen name="solicitudes" options={{ title: 'Agenda' }} />
        <Tabs.Screen name="mapa" options={{ title: 'Mapa', tabBarIcon: icono(IconoMapa) }} />
        <Tabs.Screen name="horarios" options={{ title: 'Horarios' }} />
        <Tabs.Screen name="avisos" options={{ title: 'Bandeja', tabBarIcon: icono(Inbox), tabBarBadge: pendientes || undefined }} />
        <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icono(UserRound) }} />
      </Tabs>
    </EspacioBarra.Provider>
  );
}
