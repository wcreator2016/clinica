import { useFocusEffect } from 'expo-router';
import { Inbox, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useAccionCita } from '@/api/acciones';
import { type CitaMedico, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { SoloMedicos, TarjetaCitaMedico } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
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
  const [citas, setCitas] = useState<CitaMedico[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setCitas(await pedir<CitaMedico[]>('/medico/citas', { token }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus citas.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const accion = useAccionCita(token, cargar);
  const tarjeta = (c: CitaMedico) => <TarjetaCitaMedico key={c.id} cita={c} token={token} accion={accion} />;

  const pendientes = (citas ?? []).filter((c) => c.estado === 'pendiente');
  const enEspera = (citas ?? []).filter((c) => c.estado === 'cambio_propuesto');
  const proximas = (citas ?? []).filter((c) => c.estado === 'confirmada');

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
