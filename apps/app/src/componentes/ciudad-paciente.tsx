import { MapPin } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ErrorApi, pedir, type PerfilCuenta } from '@/api/cliente';
import { Boton, Campo, Tarjeta, Texto } from '@/componentes/base';
import { colores, espacios, fuentes, radios, TOQUE_MINIMO } from '@/tema/tokens';

const normal = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/**
 * «Tu ciudad» en el Perfil del paciente en el teléfono: con ella le mostramos primero lo cercano y le
 * llegan los avisos del equipo de Sanu para su ciudad. Si no la dio, se toma la del lugar donde reserva.
 */
export function CiudadPacienteMovil({ token }: { token: string }) {
  const [ciudad, setCiudad] = useState<string | null | undefined>(undefined);
  const [ciudades, setCiudades] = useState<string[]>([]);
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      pedir<PerfilCuenta>('/perfil', { token }).then(
        (p) => vigente && setCiudad(p.ciudad ?? null),
        () => undefined,
      );
      pedir<string[]>('/ciudades').then(
        (c) => vigente && setCiudades(c),
        () => undefined,
      );
      return () => {
        vigente = false;
      };
    }, [token]),
  );

  if (ciudad === undefined) return null;

  const guardar = async (valor: string) => {
    const limpio = valor.trim();
    if (limpio.length < 2) {
      setError('Escribe el nombre de tu ciudad o municipio.');
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      const p = await pedir<PerfilCuenta>('/perfil', { metodo: 'PATCH', token, cuerpo: { ciudad: limpio } });
      setCiudad(p.ciudad ?? null);
      setEditando(false);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar tu ciudad. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const buscado = normal(texto);
  const sugerencias = (buscado ? ciudades.filter((c) => normal(c).includes(buscado)) : ciudades).slice(0, 6);

  return (
    <Tarjeta style={{ gap: espacios.sm }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <MapPin size={20} color={colores.tinta} strokeWidth={2.1} />
        <View style={{ flex: 1 }}>
          <Texto variante="cuerpo" style={{ fontFamily: fuentes.semi }}>
            {ciudad ? `Vives en ${ciudad}` : '¿En qué ciudad vives?'}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            Te mostramos primero lo que está cerca. No te pedimos tu dirección.
          </Texto>
        </View>
        {!editando ? (
          <Boton
            titulo={ciudad ? 'Cambiar' : 'Indicar'}
            variante="secundario"
            compacto
            etiquetaAccesible={ciudad ? 'Cambiar tu ciudad' : 'Indicar tu ciudad'}
            onPress={() => {
              setTexto(ciudad ?? '');
              setEditando(true);
            }}
          />
        ) : null}
      </View>
      {editando ? (
        <View style={{ gap: espacios.sm }}>
          <Campo etiqueta="Ciudad o municipio" value={texto} onChangeText={setTexto} placeholder="Por ejemplo, Maturín" autoComplete="postal-address-locality" />
          {sugerencias.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {sugerencias.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Elegir ${c}`}
                  disabled={guardando}
                  onPress={() => void guardar(c)}
                  style={({ pressed }) => ({
                    minHeight: TOQUE_MINIMO,
                    paddingHorizontal: 14,
                    justifyContent: 'center',
                    borderRadius: radios.completo,
                    borderWidth: 1,
                    borderColor: colores.linea,
                    backgroundColor: pressed ? colores.superficie2 : colores.superficie,
                  })}>
                  <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }}>
                    {c}
                  </Texto>
                </Pressable>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: espacios.sm, flexWrap: 'wrap' }}>
            <Boton titulo="Guardar" compacto cargando={guardando} onPress={() => void guardar(texto)} />
            <Boton titulo="Cancelar" variante="secundario" compacto desactivado={guardando} onPress={() => setEditando(false)} />
          </View>
          {error ? (
            <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
              {error}
            </Texto>
          ) : null}
        </View>
      ) : null}
    </Tarjeta>
  );
}
