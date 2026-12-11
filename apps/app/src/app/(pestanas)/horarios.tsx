import { CalendarClock } from 'lucide-react-native';
import { Aviso, Pantalla, Texto } from '@/componentes/base';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { espacios } from '@/tema/tokens';

/** Horarios del médico: por ahora se configuran desde la web (`horarios.web.tsx`). */
export default function Horarios() {
  return (
    <RequiereSesion titulo="Horarios">
      {() => (
        <SoloMedicos titulo="Horarios">
          <Pantalla>
            <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
              Horarios
            </Texto>
            <Aviso
              icono={CalendarClock}
              titulo="Configúralos desde la web"
              texto="Entra en Sanu desde el navegador para elegir los días y las horas en que atiendes."
            />
          </Pantalla>
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}
