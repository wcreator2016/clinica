import { router } from 'expo-router';
import { CalendarClock, CalendarRange, Hourglass, Inbox, Repeat2, Stethoscope, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';
import type { CitaMedico } from '@/api/cliente';
import { Aviso, Boton, Cargando } from '@/componentes/base';
import { BotonTarjeta } from '@/componentes/boton-tarjeta';
import { SoloMedicos } from '@/componentes/medico/cita-medico';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { Cifra, CSS_CITAS } from '@/componentes/web/citas-web';
import { PaginaWeb } from '@/componentes/web/marco';
import { CSS_TARJETA_MEDICO, TarjetaCitaMedicoWeb } from '@/componentes/web/tarjeta-cita-medico';
import { useSolicitudes } from '@/datos/solicitudes';
import { colores, fuentes } from '@/tema/tokens';

/**
 * Solicitudes del médico en la web (8.3): lo que espera su respuesta primero, luego los cambios
 * que esperan al paciente y las próximas citas. La app del teléfono usa `solicitudes.tsx`.
 */
export default function SolicitudesWeb() {
  return (
    <RequiereSesion titulo="Solicitudes">
      {(token) => (
        <SoloMedicos titulo="Solicitudes">
          <PaginaSolicitudes token={token} />
        </SoloMedicos>
      )}
    </RequiereSesion>
  );
}

function PaginaSolicitudes({ token }: { token: string }) {
  const datos = useSolicitudes(token);
  const { citas, error, cargar, pendientes, enEspera, proximas } = datos;
  const estrecho = useWindowDimensions().width < 760;
  // La hora de referencia para «ya empezó» se fija al abrir la página.
  const [ahora] = useState(() => Date.now());

  const seccion = (id: string, titulo: string, lista: CitaMedico[], nota?: string) => (
    <section className="mc-seccion" aria-labelledby={id}>
      <div className="sl-seccion-cabeza">
        <h2 id={id} className="mc-subtitulo">
          {titulo}
        </h2>
        {nota ? <span className="sl-seccion-nota">{nota}</span> : null}
      </div>
      <div className="mc-rejilla">
        {lista.map((c) => (
          <TarjetaCitaMedicoWeb key={c.id} cita={c} token={token} accion={datos.accion} estrecho={estrecho} ahora={ahora} />
        ))}
      </div>
    </section>
  );

  return (
    <PaginaWeb ancho={1080}>
      <style>{CSS_CITAS + CSS_TARJETA_MEDICO + CSS}</style>
      <header
        className="mc-cabeza"
        style={{ padding: estrecho ? '26px 20px 22px' : '36px 36px 30px', borderRadius: estrecho ? 24 : 32 }}>
        <div className="mc-cabeza-texto">
          <span className="mc-etiqueta">
            <Stethoscope size={14} color={colores.agua} strokeWidth={2.4} />
            Tu consulta
          </span>
          <h1 className="mc-titulo" style={{ fontSize: estrecho ? 34 : 46 }}>
            Solicitudes
          </h1>
          {citas ? (
            <p className="sl-resumen">
              {pendientes.length === 0
                ? 'Estás al día: no hay solicitudes por responder.'
                : pendientes.length === 1
                  ? 'Tienes 1 solicitud por responder.'
                  : `Tienes ${pendientes.length} solicitudes por responder.`}
            </p>
          ) : null}
        </div>
        <div className="mc-cabeza-lado">
          {citas ? (
            <div className="mc-cifras">
              <Cifra icono={Hourglass} valor={pendientes.length} texto="Por responder" resaltar={pendientes.length > 0} />
              <Cifra icono={Repeat2} valor={enEspera.length} texto="Esperando al paciente" />
              <Cifra icono={CalendarClock} valor={proximas.length} texto="Próximas" />
            </div>
          ) : null}
          <BotonTarjeta texto="Ver agenda" icono={CalendarRange} claro onPress={() => router.push('/agenda')} />
        </div>
      </header>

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
          {pendientes.length > 0 ? (
            seccion('sl-pendientes', 'Por responder', pendientes, 'Si no respondes a tiempo, la solicitud vence sola.')
          ) : (
            <section className="mc-seccion" aria-labelledby="sl-pendientes">
              <h2 id="sl-pendientes" className="mc-subtitulo">
                Por responder
              </h2>
              <div className="sl-al-dia">
                <span className="sl-al-dia-icono">
                  <Inbox size={22} color={colores.tinta} strokeWidth={2} />
                </span>
                <span>
                  <b>No hay solicitudes pendientes.</b>
                  <br />
                  Cuando un paciente pida una hora flexible, aparecerá aquí.
                </span>
              </div>
            </section>
          )}
          {enEspera.length > 0 ? seccion('sl-espera', 'Esperando al paciente', enEspera) : null}
          {proximas.length > 0 ? seccion('sl-proximas', 'Próximas citas', proximas) : null}
        </>
      )}
    </PaginaWeb>
  );
}

const CSS = `
.sl-resumen { margin: 0; font-family: ${fuentes.media}; font-size: 15px; color: ${colores.sobreTintaSuave}; }
.sl-seccion-cabeza { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 6px 14px; }
.sl-seccion-nota { font-family: ${fuentes.media}; font-size: 13px; color: ${colores.tenue}; }
.sl-al-dia {
  display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 22px;
  background: ${colores.superficie}; border: 1px dashed ${colores.linea};
  font-family: ${fuentes.media}; font-size: 14px; line-height: 1.5; color: ${colores.tenue};
}
.sl-al-dia b { font-family: ${fuentes.semi}; font-weight: normal; color: ${colores.tinta}; }
.sl-al-dia-icono { width: 44px; height: 44px; flex-shrink: 0; border-radius: 15px; display: grid; place-items: center; background: linear-gradient(145deg, #FFFFFF, #8EC5FF); box-shadow: 0 10px 20px -12px #8EC5FF; }

`;
