import { router } from 'expo-router';
import { CalendarOff, Stethoscope, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { CabeceraVolver, FilaMenu } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla } from '@/componentes/base';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { ConsultoriosMovil, Encabezado } from '@/componentes/medico/consultorios-movil';
import { EstadoCuentaMovil } from '@/componentes/medico/estado-cuenta';
import { PlantillaSemanalMovil } from '@/componentes/medico/plantilla-semanal';
import { ZonaDomicilioMovil } from '@/componentes/medico/zona-domicilio-movil';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { useHorarios } from '@/datos/horarios';

/**
 * Horarios del médico en el teléfono: sus consultorios, su atención a domicilio, su semana típica y la
 * entrada al calendario, donde cambia un día suelto.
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
      <CabeceraVolver titulo="Horarios" siNoHay="/agenda" />
      <EstadoCuentaMovil key={recarga} token={token} />
      <FilaMenu icono={CalendarOff} titulo="Cambiar un día suelto" detalle="Feriados y viajes" onPress={() => router.push('/calendario')} />
      <ConsultoriosMovil token={token} onCambio={cambio} />

      <Encabezado titulo="A domicilio" />
      <ZonaDomicilioMovil token={token} onGuardada={cambio} />

      <Encabezado titulo="Tu semana" />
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
    </Pantalla>
  );
}
