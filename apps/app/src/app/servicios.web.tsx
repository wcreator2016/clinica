import { router } from 'expo-router';
import { Ambulance, ChevronRight, Truck, Wrench } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ErrorApi, pedir, type SolicitudResumen } from '@/api/cliente';
import { Cargando } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { PaginaWeb } from '@/componentes/web/marco';
import { CSS_SERVICIOS } from '@/componentes/web/servicios-estilos';
import { categoria, ESTADO_SOLICITUD, fechaServicio } from '@/datos/servicios';
import { colores } from '@/tema/tokens';

/** Las solicitudes de Traslados y Técnica de quien pide: la lista y el acceso a pedir una nueva. */
export default function ServiciosWeb() {
  return <RequiereSesion titulo="Traslados y técnicos">{(token) => <Lista token={token} />}</RequiereSesion>;
}

function Lista({ token }: { token: string }) {
  const [lista, setLista] = useState<SolicitudResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    pedir<SolicitudResumen[]>('/servicios/solicitudes', { token }).then(
      (r) => vigente && setLista(r),
      (e: unknown) => vigente && setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus solicitudes.'),
    );
    return () => {
      vigente = false;
    };
  }, [token]);

  const nueva = (linea: 'traslados' | 'tecnica') => router.push({ pathname: '/servicios/nueva', params: { linea } });

  return (
    <PaginaWeb ancho={980}>
      <style>{CSS_SERVICIOS}</style>
      <div className="sv">
        <header className="sv-cabeza">
          <span className="sv-sello">
            <Truck size={14} color={colores.agua} strokeWidth={2.4} />
            Sanu Traslados y Sanu Técnica
          </span>
          <h1>Traslados y técnicos</h1>
          <p>
            Pide un traslado programado o el servicio de un equipo médico. Los proveedores verificados de la zona te envían su presupuesto y
            tú eliges con quién. Sanu no cobra por el servicio.
          </p>
          <p className="sv-aviso" role="note">
            Los traslados son programados o no urgentes. <strong>Ante una emergencia, llama al 911.</strong>
          </p>
          <div className="sv-botones">
            <button type="button" className="sv-claro" onClick={() => nueva('traslados')}>
              <Ambulance size={18} color={colores.sobreAgua} strokeWidth={2.2} />
              Pedir un traslado
            </button>
            <button type="button" className="sv-borde" onClick={() => nueva('tecnica')}>
              <Wrench size={18} color={colores.tinta} strokeWidth={2.2} />
              Pedir un técnico
            </button>
          </div>
        </header>

        <h2 className="sv-titulo">Tus solicitudes</h2>
        {error ? (
          <p className="rp-error" role="alert">
            {error}
          </p>
        ) : !lista ? (
          <Cargando />
        ) : lista.length === 0 ? (
          <p className="sv-vacio">Aún no has pedido ningún servicio. Cuando lo hagas, aquí verás los presupuestos que te lleguen.</p>
        ) : (
          <ul className="sv-lista">
            {lista.map((s) => {
              const Icono = s.linea === 'traslados' ? Ambulance : Wrench;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    className="sv-fila"
                    onClick={() => router.push({ pathname: '/servicios/[id]', params: { id: s.id } })}>
                    <span className="sv-fila-icono" aria-hidden>
                      <Icono size={20} color={colores.tinta} strokeWidth={2} />
                    </span>
                    <span className="sv-fila-texto">
                      <strong>{categoria(s.linea, s.categoria)}</strong>
                      <span>
                        {s.destinoCiudad ? `${s.ciudad} → ${s.destinoCiudad}` : s.ciudad}
                        {s.fechaDeseada ? ` · ${fechaServicio(s.fechaDeseada)}` : ''}
                        {s.estado === 'abierta' || s.estado === 'asignada'
                          ? ` · ${s.presupuestos === 1 ? '1 presupuesto' : `${s.presupuestos} presupuestos`}`
                          : ''}
                      </span>
                    </span>
                    <span className={`sv-estado sv-estado-${s.estado}`}>{ESTADO_SOLICITUD[s.estado]}</span>
                    <ChevronRight size={18} color={colores.tenue} strokeWidth={2.2} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PaginaWeb>
  );
}
