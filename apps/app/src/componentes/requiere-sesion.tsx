import { router, usePathname } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { rutaActual } from '@/sesion/rutas';
import { useSesion } from '@/sesion/sesion';
import { ES_APP } from '@/tema/tokens';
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
      <Pantalla desplazable={!ES_APP}>
        <Texto variante="display" accessibilityRole="header" style={{ marginTop: 8 }}>
          {titulo}
        </Texto>
        <View style={ES_APP && { flex: 1, justifyContent: 'center' }}>
        <Aviso
          icono={LogIn}
          titulo={ES_APP ? 'Entra a tu cuenta' : 'Inicia sesión para continuar'}
          texto={ES_APP ? undefined : 'Necesitas una cuenta para pedir citas y recibir avisos.'}
          accion={<Boton titulo={ES_APP ? 'Entrar o crear cuenta' : 'Iniciar sesión o crear cuenta'} onPress={() => router.push({ pathname: '/entrar', params: { volver: rutaActual(ruta) } })} />}
        />
        </View>
      </Pantalla>
    );
  }
  return <>{children(token)}</>;
}
