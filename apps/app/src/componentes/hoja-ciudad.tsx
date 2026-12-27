import { useState } from 'react';
import { View } from 'react-native';
import { ErrorApi } from '@/api/cliente';
import { Campo, Texto } from '@/componentes/base';
import { HojaFiltros, Opcion } from '@/componentes/directorio/hoja-filtros';
import { useCiudad } from '@/datos/ciudad';
import { nombreDeCiudad, simple } from '@/datos/ciudades';
import { useDatos } from '@/datos/usar-datos';
import { colores } from '@/tema/tokens';

/** Elegir la ciudad desde Inicio o el Perfil: se toca y se cierra. También se puede escribir otra. */
export function HojaCiudad({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  const { ciudad, elegir } = useCiudad();
  const ciudades = useDatos<string[]>(visible ? '/ciudades' : null);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const escrito = texto.trim();
  const lista = (ciudades.datos ?? []).filter((c) => simple(c).includes(simple(escrito)));
  const otra = escrito.length >= 2 && !lista.some((c) => simple(c) === simple(escrito)) ? nombreDeCiudad(escrito) : null;

  const cerrar = () => {
    setTexto('');
    setError(null);
    onCerrar();
  };
  const poner = async (c: string) => {
    setError(null);
    try {
      await elegir(c);
      cerrar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos guardar tu ciudad.');
    }
  };

  return (
    <HojaFiltros titulo="Tu ciudad" visible={visible} onCerrar={cerrar} textoVer="Listo">
      <Campo etiqueta="Buscar ciudad" value={texto} onChangeText={setTexto} placeholder="Ej. Maturín" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {lista.map((c) => (
          <Opcion key={c} activo={c === ciudad} texto={c} onPress={() => void poner(c)} />
        ))}
        {otra ? <Opcion activo={false} texto={`Usar «${otra}»`} onPress={() => void poner(otra)} /> : null}
      </View>
      {error ?? ciudades.error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error ?? ciudades.error}
        </Texto>
      ) : null}
    </HojaFiltros>
  );
}
