import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import type { ScrollView } from 'react-native';
import { Boton, Pantalla, Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { TextoError } from '@/componentes/formularios';
import { colores } from '@/tema/tokens';

/** Una pregunta de un formulario por pasos: volver, título, lo que se responde y el botón para seguir. */
export function Paso({
  numero,
  de,
  titulo,
  texto,
  onVolver,
  error,
  boton = 'Seguir',
  ocupado = false,
  onSeguir,
  children,
}: {
  numero: number;
  de: number;
  titulo: string;
  texto?: string;
  onVolver: () => void;
  error?: string | null;
  boton?: string;
  ocupado?: boolean;
  /** Sin él, se avanza al tocar una opción. */
  onSeguir?: () => void;
  children: ReactNode;
}) {
  const vista = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => vista.current?.scrollTo({ y: 0, animated: false }), [numero]);
  return (
    <Pantalla refDesplazable={vista}>
      <Volver onPress={onVolver} />
      <Texto variante="cuerpoSm" color={colores.tenue}>
        Paso {numero} de {de}
      </Texto>
      <Texto variante="titulo" accessibilityRole="header">
        {titulo}
      </Texto>
      {texto ? (
        <Texto variante="cuerpo" color={colores.tinta2}>
          {texto}
        </Texto>
      ) : null}
      {children}
      <TextoError>{error}</TextoError>
      {onSeguir ? <Boton titulo={boton} cargando={ocupado} onPress={onSeguir} /> : null}
    </Pantalla>
  );
}

/** Lo mismo que exige la API para un teléfono. */
export const telefonoValido = (t: string) => /^\+?[0-9 ()-]{7,20}$/.test(t.trim());
export const rifValido = (t: string) => /^[JGVEPC]\d{9}$/.test(t.toUpperCase().replace(/[\s.-]/g, ''));
