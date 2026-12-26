import { Monitor, Stethoscope, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { CabeceraVolver, Nota } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { ConsultoriosMovil, Encabezado } from '@/componentes/medico/consultorios-movil';
import { EstadoCuentaMovil } from '@/componentes/medico/estado-cuenta';
import { PlantillaSemanalMovil } from '@/componentes/medico/plantilla-semanal';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { useHorarios } from '@/datos/horarios';
import { colores } from '@/tema/tokens';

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
      <CabeceraVolver titulo="Horarios" siNoHay="/agenda" />
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        Elige los días y las horas en que atiendes. Fuera de ellos nadie podrá reservarte.
      </Texto>

      <EstadoCuentaMovil key={recarga} token={token} />
      <ConsultoriosMovil token={token} onCambio={cambio} />

      <Encabezado titulo="Tu semana" texto="Toca un horario para cambiarlo. Con el botón «+» añades otro ese día." />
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

      <Nota icono={Monitor}>
        Añadir un consultorio, tu zona a domicilio y cambiar un día suelto del calendario se hacen en Sanu desde un computador.
      </Nota>
    </Pantalla>
  );
}
