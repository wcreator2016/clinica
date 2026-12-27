import * as Location from 'expo-location';
import { router } from 'expo-router';
import { ArrowRight, Bell, LocateFixed } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Switch, View } from 'react-native';
import { ErrorApi } from '@/api/cliente';
import { Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { Opcion } from '@/componentes/directorio/hoja-filtros';
import { MarcaSanu } from '@/componentes/marca-sanu';
import { activar } from '@/componentes/notificaciones';
import { useCiudad } from '@/datos/ciudad';
import { ciudadCercana } from '@/datos/ciudades';
import { guardarPreferencia } from '@/datos/preferencias';
import { useDatos } from '@/datos/usar-datos';
import { useSesion } from '@/sesion/sesion';
import { crearEstilos } from '@/tema/estilos';
import { bordeVidrio, colores, fondoActivo } from '@/tema/tokens';

/** Una sola vez, tras crear la cuenta: la ciudad y los avisos. Todo se puede cambiar después en el Perfil. */
export default function Bienvenida() {
  const { token } = useSesion();
  const { ciudad: guardada, elegir } = useCiudad();
  const ciudades = useDatos<string[]>('/ciudades', 'No pudimos cargar las ciudades.');
  const [tocada, setTocada] = useState<string | null>(null);
  const [avisos, setAvisos] = useState(true);
  const [ubicando, setUbicando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const salido = useRef(false);
  const ciudad = tocada ?? guardada;

  // Verla cuenta como hecha: si se cierra la app aquí, no vuelve a salir.
  useEffect(() => guardarPreferencia('bienvenida', '1'), []);

  const salir = () => {
    if (salido.current) return;
    salido.current = true;
    router.replace('/inicio');
  };

  const ubicarme = async () => {
    setUbicando(true);
    setError(null);
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') return setError('Elige tu ciudad de la lista.');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const cerca = ciudadCercana({ lat: p.coords.latitude, lng: p.coords.longitude }, ciudades.datos ?? []);
      if (cerca) setTocada(cerca);
      else setError('Elige tu ciudad de la lista.');
    } catch {
      setError('No encontramos tu ubicación. Elige tu ciudad.');
    } finally {
      setUbicando(false);
    }
  };

  const continuar = async () => {
    setGuardando(true);
    setError(null);
    try {
      if (ciudad) await elegir(ciudad);
      if (avisos && token) await activar(token);
      salir();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar tu ciudad.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla pie={<Boton titulo="Continuar" variante="utilidad" icono={ArrowRight} cargando={guardando} desactivado={!ciudad} onPress={() => void continuar()} style={{ flexDirection: 'row-reverse' }} />}>
      <View style={estilos.cabecera}>
        <MarcaSanu tamano={30} />
        <Texto variante="subtitulo" style={{ flex: 1 }}>
          sanu
        </Texto>
        <Boton titulo="Omitir" variante="secundario" compacto onPress={salir} />
      </View>
      <Texto variante="display" accessibilityRole="header">
        ¿Dónde estás?
      </Texto>
      <Boton titulo="Usar mi ubicación" icono={LocateFixed} cargando={ubicando} desactivado={!ciudades.datos} onPress={() => void ubicarme()} />
      {ciudades.datos ? (
        <View style={estilos.rejilla}>
          {ciudades.datos.map((c) => (
            <Opcion key={c} activo={c === ciudad} texto={c} mitad onPress={() => setTocada(c)} />
          ))}
        </View>
      ) : ciudades.error ? (
        <Boton titulo="Reintentar" variante="secundario" onPress={ciudades.recargar} />
      ) : (
        <Cargando />
      )}
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
      {Platform.OS === 'android' ? (
        <View style={estilos.avisos}>
          <Bell size={24} color={colores.tinta} strokeWidth={2} />
          <Texto variante="encabezado" style={{ flex: 1 }}>
            Avisos de citas
          </Texto>
          <Switch
            value={avisos}
            onValueChange={setAvisos}
            accessibilityLabel="Avisos de citas"
            trackColor={{ true: fondoActivo, false: colores.lineaFuerte }}
            thumbColor={avisos ? colores.sobreTinta : '#FFFFFF'}
          />
        </View>
      ) : null}
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  avisos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 68,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: bordeVidrio,
    backgroundColor: colores.superficie,
  },
}));
