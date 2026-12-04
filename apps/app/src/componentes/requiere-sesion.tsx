import { router, usePathname } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { rutaActual } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { Aviso, Boton, Cargando, Pantalla, Texto } from './base';

/** Muestra el contenido solo con sesión iniciada; si no, invita a iniciarla. */
export function RequiereSesion({ titulo, children }: { titulo: string; children: (token: string) => ReactNode }) {
  const { cargando, token } = useSesion();
  const ruta = usePathname();
  if (cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  if (!token) {
    return (
      <Pantalla>
        <Texto variante="display" accessibilityRole="header" style={{ marginTop: 8 }}>
          {titulo}
        </Texto>
        <Aviso
          icono={LogIn}
          titulo="Inicia sesión para continuar"
          texto="Necesitas una cuenta para pedir citas y recibir avisos."
          accion={<Boton titulo="Iniciar sesión o crear cuenta" onPress={() => router.push({ pathname: '/entrar', params: { volver: rutaActual(ruta) } })} />}
        />
      </Pantalla>
    );
  }
  return <>{children(token)}</>;
}
