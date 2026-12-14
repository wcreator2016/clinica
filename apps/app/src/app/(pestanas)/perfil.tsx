import { Redirect, router } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Boton, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios } from '@/tema/tokens';

const ROLES = { paciente: 'Paciente', medico: 'Médico', admin: 'Administrador', negocio: 'Negocio' } as const;

export default function Perfil() {
  const sesion = useSesion();
  if (sesion.cargando) {
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  }
  if (!sesion.usuario) return <Redirect href="/entrar" />;
  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Perfil
      </Texto>
      <Tarjeta style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={estilos.avatar}>
          <UserRound size={26} color={colores.tinta2} strokeWidth={1.9} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="encabezado">{sesion.usuario.nombre}</Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {ROLES[sesion.usuario.rol]}
          </Texto>
        </View>
      </Tarjeta>
      <Boton
        titulo="Cerrar sesión"
        variante="secundario"
        onPress={() => void sesion.cerrar().then(() => router.replace('/'))}
      />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
