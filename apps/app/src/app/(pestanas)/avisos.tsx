import { router, useFocusEffect } from 'expo-router';
import { Bell, BellOff, WifiOff } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { type AvisoBandeja, ErrorApi, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { RequiereSesion } from '@/componentes/requiere-sesion';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios, radios } from '@/tema/tokens';
import { formatoFechaHora } from '@/util/fechas';

export default function Avisos() {
  return <RequiereSesion titulo="Avisos">{(token) => <Bandeja token={token} />}</RequiereSesion>;
}

/** La bandeja es la fuente de verdad de los avisos en las tres plataformas (4.4). */
function Bandeja({ token }: { token: string }) {
  const [avisos, setAvisos] = useState<AvisoBandeja[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const esMedico = useSesion().usuario?.rol === 'medico';

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setAvisos(await pedir<AvisoBandeja[]>('/avisos', { token }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar tus avisos.');
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const abrir = async (a: AvisoBandeja) => {
    if (!a.leidoEn) {
      setAvisos((lista) => lista?.map((x) => (x.id === a.id ? { ...x, leidoEn: new Date().toISOString() } : x)) ?? null);
      void pedir(`/avisos/${a.id}/leido`, { metodo: 'POST', token }).catch(() => undefined);
    }
    if (a.destino === 'cita') router.push(esMedico ? '/solicitudes' : '/citas');
  };

  const nuevos = (avisos ?? []).filter((a) => !a.leidoEn);
  const leidos = (avisos ?? []).filter((a) => a.leidoEn);

  const fila = (a: AvisoBandeja) => (
    <Pressable
      key={a.id}
      onPress={() => void abrir(a)}
      accessibilityRole="button"
      accessibilityLabel={`${a.leidoEn ? '' : 'Nuevo. '}${a.titulo}. ${a.cuerpo}`}
      style={[estilos.aviso, !a.leidoEn && estilos.avisoNuevo]}>
      <View style={estilos.icono}>
        <Bell size={20} color={colores.tinta2} strokeWidth={1.9} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
          <Texto variante="encabezado" style={{ flex: 1, fontSize: 16 }}>
            {a.titulo}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue} style={{ fontSize: 13 }}>
            {formatoFechaHora(a.creadoEn)}
          </Texto>
        </View>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {a.cuerpo}
        </Texto>
      </View>
    </Pressable>
  );

  return (
    <Pantalla>
      <Texto variante="display" accessibilityRole="header" style={{ marginTop: espacios.sm }}>
        Avisos
      </Texto>
      {error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar tus avisos"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar()} />}
        />
      ) : avisos === null ? (
        <Cargando />
      ) : avisos.length === 0 ? (
        <Aviso icono={BellOff} titulo="No tienes avisos" texto="Aquí verás las confirmaciones y cambios de tus citas." />
      ) : (
        <View style={{ gap: espacios.sm }}>
          {nuevos.length > 0 ? (
            <Texto variante="cuerpoSm" color={colores.tinta2} style={{ fontFamily: 'Urbanist_600SemiBold' }}>
              Nuevos
            </Texto>
          ) : null}
          {nuevos.map(fila)}
          {leidos.length > 0 ? (
            <Texto variante="cuerpoSm" color={colores.tinta2} style={{ fontFamily: 'Urbanist_600SemiBold', marginTop: 6 }}>
              Anteriores
            </Texto>
          ) : null}
          {leidos.map(fila)}
        </View>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  aviso: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
  },
  avisoNuevo: { backgroundColor: colores.aguaSuave, borderColor: colores.aguaBorde },
  icono: {
    width: 40,
    height: 40,
    borderRadius: radios.completo,
    backgroundColor: colores.superficie2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
