import { router } from 'expo-router';
import { CalendarRange } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useSesion } from '@/sesion/sesion';
import { espacios } from '@/tema/tokens';
import { Aviso, Boton, Pantalla, Texto } from './base';

/**
 * Pantallas del paciente (como Mis citas): a un médico se le explica que no son para él y se le
 * lleva a su Agenda, en lugar de pedir datos que la API no le da.
 */
export function SoloPacientes({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { usuario } = useSesion();
  if (usuario?.rol === 'medico') {
    return (
      <Pantalla>
        <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
          {titulo}
        </Texto>
        <Aviso
          icono={CalendarRange}
          titulo="Esta sección es para pacientes"
          texto="Las citas de tus pacientes están en tu Agenda."
          accion={<Boton titulo="Ir a mi agenda" onPress={() => router.replace('/agenda')} />}
        />
      </Pantalla>
    );
  }
  return <>{children}</>;
}
