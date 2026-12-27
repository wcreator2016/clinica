import { router, useFocusEffect } from 'expo-router';
import { Ambulance, CircleAlert, WifiOff, Wrench } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { ErrorApi, pedir, type SolicitudResumen } from '@/api/cliente';
import { CabeceraVolver, Nota } from '@/componentes/app';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { OpcionGrande } from '@/componentes/cristal';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { categoria, ESTADO_SOLICITUD, fechaServicio } from '@/datos/servicios';
import { espacios } from '@/tema/tokens';

/** Traslados y técnicos en la app: pedir uno nuevo y ver los que ya se pidieron. */
export default function Servicios() {
  return <RequiereSesion titulo="Traslados y técnicos">{(token) => <Contenido token={token} />}</RequiereSesion>;
}

const estadoCorto = (s: SolicitudResumen) =>
  s.estado === 'abierta' ? (s.presupuestos === 0 ? 'Esperando precios' : s.presupuestos === 1 ? 'Te llegó 1 precio' : `Te llegaron ${s.presupuestos} precios`) : ESTADO_SOLICITUD[s.estado];

function Contenido({ token }: { token: string }) {
  const [lista, setLista] = useState<SolicitudResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    try {
      setLista(await pedir<SolicitudResumen[]>('/servicios/solicitudes', { token }));
      setError(null);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar lo que pediste.');
    }
  }, [token]);
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const enCurso = lista?.filter((s) => s.estado === 'abierta' || s.estado === 'asignada') ?? [];
  const pasadas = lista?.filter((s) => !enCurso.includes(s)) ?? [];
  const grupo = (titulo: string, solicitudes: SolicitudResumen[]) =>
    solicitudes.length ? (
      <View style={{ gap: 12, marginTop: espacios.sm }}>
        <Texto variante="subtitulo" accessibilityRole="header">
          {titulo}
        </Texto>
        {solicitudes.map((s) => (
          <OpcionGrande
            key={s.id}
            icono={s.linea === 'traslados' ? Ambulance : Wrench}
            titulo={categoria(s.linea, s.categoria)}
            detalle={[estadoCorto(s), s.destinoCiudad ? `De ${s.ciudad} a ${s.destinoCiudad}` : s.ciudad, s.fechaDeseada ? fechaServicio(s.fechaDeseada) : null].filter(Boolean).join('\n')}
            onPress={() => router.push({ pathname: '/servicios/[id]', params: { id: s.id } })}
          />
        ))}
      </View>
    ) : null;

  return (
    <Pantalla>
      <CabeceraVolver titulo="Traslados y técnicos" siNoHay="/perfil" />
      <Boton titulo="Pedir un traslado" icono={Ambulance} onPress={() => router.push({ pathname: '/servicios/nueva', params: { linea: 'traslados' } })} />
      <Boton titulo="Pedir un técnico" icono={Wrench} variante="secundario" onPress={() => router.push({ pathname: '/servicios/nueva', params: { linea: 'tecnica' } })} />
      <Nota icono={CircleAlert} alerta>
        ¿Es una emergencia? Llama al 911. Aquí se piden traslados con tiempo.
      </Nota>
      {lista ? (
        <>
          {grupo('Lo que pediste', enCurso)}
          {grupo('Ya cerrados', pasadas)}
        </>
      ) : error ? (
        <Aviso icono={WifiOff} titulo="No pudimos cargar lo que pediste" texto={error} accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />} />
      ) : (
        <Cargando />
      )}
    </Pantalla>
  );
}
