import { ChevronDown } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { Boton } from '@/componentes/base';

const DE_CADA_VEZ = 10;

/** Una lista larga, de diez en diez: nadie se pierde bajando sin fin. Con otra `key` vuelve a empezar. */
export function VerMas<T>({ lista, dibujar }: { lista: readonly T[]; dibujar: (x: T) => ReactNode }) {
  const [cuantos, setCuantos] = useState(DE_CADA_VEZ);
  return (
    <View style={{ gap: 12 }}>
      {lista.slice(0, cuantos).map(dibujar)}
      {lista.length > cuantos ? (
        <Boton titulo="Ver más" icono={ChevronDown} variante="secundario" onPress={() => setCuantos((n) => n + DE_CADA_VEZ)} />
      ) : null}
    </View>
  );
}
