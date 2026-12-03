import { Search, Stethoscope, WifiOff } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { ErrorApi, type MedicoListado, pedir } from '@/api/cliente';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { TarjetaMedico } from '@/componentes/tarjeta-medico';
import { colores, espacios, radios, tipografia } from '@/tema/tokens';

export default function Inicio() {
  const [busqueda, setBusqueda] = useState('');
  const [medicos, setMedicos] = useState<MedicoListado[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async (texto: string) => {
    setError(null);
    try {
      const q = texto.trim();
      setMedicos(await pedir<MedicoListado[]>(`/medicos${q ? `?q=${encodeURIComponent(q)}` : ''}`));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos cargar los médicos.');
    }
  }, []);

  useEffect(() => {
    const espera = setTimeout(() => void cargar(busqueda), 350);
    return () => clearTimeout(espera);
  }, [busqueda, cargar]);

  return (
    <Pantalla>
      <View style={{ gap: 4, marginTop: espacios.sm }}>
        <Texto variante="display" accessibilityRole="header">
          Busca tu médico
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          Pide tu cita y llega con la ruta al consultorio.
        </Texto>
      </View>

      <View style={estilos.buscador}>
        <Search size={20} color={colores.tenue} strokeWidth={1.9} />
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Médico o especialidad"
          placeholderTextColor={colores.tenue}
          accessibilityLabel="Buscar médico o especialidad"
          returnKeyType="search"
          style={estilos.entrada}
        />
      </View>

      <Texto variante="subtitulo" accessibilityRole="header">
        Médicos disponibles
      </Texto>

      {error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar los médicos"
          texto={error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void cargar(busqueda)} />}
        />
      ) : medicos === null ? (
        <Cargando />
      ) : medicos.length === 0 ? (
        <Aviso
          icono={Stethoscope}
          titulo={busqueda ? 'Sin resultados' : 'Todavía no hay médicos disponibles'}
          texto={
            busqueda
              ? 'Prueba con otro nombre o especialidad.'
              : 'Aquí aparecerán los médicos aprobados con su suscripción al día.'
          }
        />
      ) : (
        medicos.map((m) => <TarjetaMedico key={m.medicoConsultorioId} medico={m} />)
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  buscador: {
    minHeight: 52,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: espacios.md,
  },
  entrada: { flex: 1, minHeight: 50, ...tipografia.cuerpo, color: colores.tinta },
});
