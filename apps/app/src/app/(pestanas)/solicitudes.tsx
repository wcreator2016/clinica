import { Inbox, WifiOff } from 'lucide-react-native';
import type { CitaMedico } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { SoloMedicos, TarjetaCitaMedico } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { useSolicitudes } from '@/datos/solicitudes';
import { espacios } from '@/tema/tokens';

/**
 * Solicitudes del médico (8.3): las horas flexibles que esperan su respuesta, los cambios
 * que esperan al paciente y las próximas citas.
 */
export default function Solicitudes() {
  return (
    <RequiereSesion titulo="Solicitudes">
      {(token) => (
        <SoloMedicos titulo="Solicitudes">
          <ListaSolicitudes token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

function ListaSolicitudes({ token }: { token: string }) {
  const { citas, error, cargar, accion, pendientes, enEspera, proximas } = useSolicitudes(token);
  const tarjeta = (c: CitaMedico) => <TarjetaCitaMedico key={c.id} cita={c} token={token} accion={accion} />;

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Solicitudes
      </Texto>
      {error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tus citas"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : citas === null ? (
        <Cargando />
      ) : (
        <>
          <Texto variante="subtitulo" accessibilityRole="header">
            Por responder
          </Texto>
          {pendientes.length === 0 ? (
            <Aviso icono={Inbox} titulo="No hay solicitudes pendientes" texto="Cuando un paciente pida una hora flexible, aparecerá aquí." />
          ) : (
            pendientes.map(tarjeta)
          )}

          {enEspera.length > 0 ? (
            <>
              <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
                Esperando al paciente
              </Texto>
              {enEspera.map(tarjeta)}
            </>
          ) : null}

          {proximas.length > 0 ? (
            <>
              <Texto variante="subtitulo" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
                Próximas citas
              </Texto>
              {proximas.map(tarjeta)}
            </>
          ) : null}
        </>
      )}
    </Pantalla>
  );
}
