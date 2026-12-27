import { View } from 'react-native';
import { Pantalla, Texto } from '@/componentes/base';
import { Volver } from '@/componentes/cristal';
import { ACTUALIZADO, type DocumentoLegal } from '@/datos/legal';
import { colores, espacios } from '@/tema/tokens';

/** Términos o privacidad en la app: el mismo texto que en la web. */
export function LegalMovil({ documento }: { documento: DocumentoLegal }) {
  return (
    <Pantalla>
      <Volver />
      <Texto variante="display" accessibilityRole="header">
        {documento.titulo}
      </Texto>
      <Texto variante="cuerpo" color={colores.tinta2}>
        {documento.entradilla}
      </Texto>
      {documento.secciones.map((s) => (
        <View key={s.titulo} style={{ gap: espacios.sm, marginTop: espacios.sm }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            {s.titulo}
          </Texto>
          {s.parrafos.map((p) => (
            <Texto key={p} variante="cuerpo">
              {p}
            </Texto>
          ))}
          {s.lista?.map((l) => (
            <Texto key={l} variante="cuerpo">
              {`• ${l}`}
            </Texto>
          ))}
        </View>
      ))}
      <Texto variante="cuerpoSm" color={colores.tenue}>
        Última actualización: {ACTUALIZADO}
      </Texto>
    </Pantalla>
  );
}
