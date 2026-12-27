import { router } from 'expo-router';
import { ArrowRight, BadgeCheck, House } from 'lucide-react-native';
import { View } from 'react-native';
import type { MedicoListado, TasaBcv } from '@/api/cliente';
import { Boton, Texto } from '@/componentes/base';
import { Precio, Retrato } from '@/componentes/cristal';
import { Tocable } from '@/componentes/tocable';
import { crearEstilos } from '@/tema/estilos';
import { ambar, bordeVidrio, colores, fuentes, verde } from '@/tema/tokens';
import { cuandoBreve, diaBreve } from '@/util/fechas';

/** Un profesional en las listas de la app: quién es, dónde, cuándo y cuánto. */
export function TarjetaMedicoApp({ m, tasa, conServicio = false }: { m: MedicoListado; tasa: TasaBcv | null; /** Dice a qué se dedica: en las listas que mezclan especialidades. */ conServicio?: boolean }) {
  const inicio = m.proximaHora?.inicio ?? null;
  const cuando = inicio ? cuandoBreve(inicio) : 'Sin horas libres';
  const hoy = !!inicio && diaBreve(inicio) === 'Hoy';
  const casa = m.modalidad === 'domicilio';
  return (
    <Tocable
      onPress={() => router.push({ pathname: '/medico/[id]', params: { id: m.medicoId, mc: m.medicoConsultorioId } })}
      accessibilityRole="button"
      accessibilityLabel={`${m.nombre}. ${casa ? 'A domicilio' : m.consultorioNombre}. ${cuando}`}
      style={[estilos.tarjeta]}>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View>
          <Retrato nombre={m.nombre} fotoUrl={m.fotoUrl} tamano={60} />
          <View style={estilos.sello}>
            <BadgeCheck size={22} color={colores.superficie} fill={verde.punto} strokeWidth={2} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="encabezado">{m.nombre}</Texto>
          {conServicio ? (
            <Texto variante="cuerpoSm" color={colores.tinta2}>
              {m.especialidades.join(', ') || m.profesion}
            </Texto>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {casa ? <House size={18} color={ambar.punto} strokeWidth={2.2} /> : null}
            <Texto variante="cuerpoSm" color={colores.tenue} style={{ flex: 1 }}>
              {casa ? `A domicilio${m.ciudad ? ` · ${m.ciudad}` : ''}` : m.consultorioNombre}
            </Texto>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: hoy ? verde.punto : colores.tenue }} />
        <Texto variante="cuerpo" color={hoy ? verde.texto : colores.tinta} style={{ fontFamily: fuentes.semi }}>
          {cuando}
        </Texto>
      </View>
      <Precio usd={m.precioUsd} tasa={tasa} />
      <Boton titulo={inicio ? 'Ver horarios' : 'Ver ficha'} icono={ArrowRight} variante="secundario" compacto soloVisual style={{ flexDirection: 'row-reverse' }} onPress={() => undefined} />
    </Tocable>
  );
}

const estilos = crearEstilos(() => ({
  tarjeta: { gap: 12, padding: 18, borderRadius: 24, borderWidth: 1, borderColor: bordeVidrio, backgroundColor: colores.superficie },
  sello: { position: 'absolute', right: -4, bottom: -2 },
}));
