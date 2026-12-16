import { ArrowLeft, Monitor, Stethoscope, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { ConsultoriosMovil, Encabezado } from '@/componentes/medico/consultorios-movil';
import { EstadoCuentaMovil } from '@/componentes/medico/estado-cuenta';
import { PlantillaSemanalMovil } from '@/componentes/medico/plantilla-semanal';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { useHorarios } from '@/datos/horarios';
import { colores, espacios, radios } from '@/tema/tokens';

/**
 * Horarios del médico en el teléfono: sus consultorios (pausar, precio, datos) y su semana típica. Añadir
 * un consultorio, la zona a domicilio y los días sueltos del calendario se hacen en la web.
 */
export default function Horarios() {
  return (
    <RequiereSesion titulo="Horarios">
      {(token) => (
        <SoloMedicos titulo="Horarios">
          <Contenido token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

function Contenido({ token }: { token: string }) {
  const datos = useHorarios(token);
  const { consultorios, error, cargar } = datos;
  // Al cambiar consultorios, la plantilla y el aviso de la cuenta se vuelven a pedir.
  const [recarga, setRecarga] = useState(0);
  const cambio = () => {
    void cargar();
    setRecarga((n) => n + 1);
  };

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: espacios.sm }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/agenda'))}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={6}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.superficie2 }}>
          <ArrowLeft size={20} color={colores.tinta} strokeWidth={2.2} />
        </Pressable>
        <Texto variante="titulo" accessibilityRole="header">
          Horarios
        </Texto>
      </View>
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        Elige los días y las horas en que atiendes. Fuera de ellos nadie podrá reservarte.
      </Texto>

      <EstadoCuentaMovil key={recarga} token={token} />
      <ConsultoriosMovil token={token} onCambio={cambio} />

      <Encabezado titulo="Tu semana" texto="Toca un horario para cambiarlo, o «+» para añadir uno ese día." />
      {error && !consultorios ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tus horarios"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : !consultorios ? (
        <Cargando />
      ) : consultorios.length === 0 ? (
        <Aviso icono={Stethoscope} titulo="Aún no tienes consultorios" texto="Cuando tengas uno, aquí podrás ponerle horario." />
      ) : (
        <PlantillaSemanalMovil consultorios={consultorios} datos={datos} />
      )}

      <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: radios.md, backgroundColor: colores.superficie2 }}>
        <Monitor size={18} color={colores.tinta2} strokeWidth={2} />
        <Texto variante="cuerpoSm" color={colores.tinta2} style={{ flex: 1 }}>
          Añadir un consultorio, tu zona a domicilio y cambiar un día suelto del calendario se hacen en Sanu desde un computador.
        </Texto>
      </View>
    </Pantalla>
  );
}
