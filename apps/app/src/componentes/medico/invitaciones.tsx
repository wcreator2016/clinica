import { Building2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ErrorApi, type InvitacionSede, pedir } from '@/api/cliente';
import { Boton, Tarjeta, Texto } from '@/componentes/base';
import { colores, espacios, fuentes } from '@/tema/tokens';

/**
 * Invitaciones de clínicas para atender en sus sedes, arriba de la Agenda del teléfono. Al aceptar, la
 * sede pasa a ser uno de sus consultorios; el horario se le pone desde la web.
 */
export function InvitacionesSedeMovil({ token }: { token: string }) {
  const [lista, setLista] = useState<InvitacionSede[]>([]);
  const [aceptadas, setAceptadas] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      pedir<InvitacionSede[]>('/medico/invitaciones', { token }).then(
        (r) => vigente && setLista(r),
        () => undefined,
      );
      return () => {
        vigente = false;
      };
    }, [token]),
  );

  if (lista.length === 0 && aceptadas.length === 0) return null;
  return (
    <View style={{ gap: espacios.sm }}>
      {lista.map((i) => (
        <Invitacion
          key={i.id}
          token={token}
          invitacion={i}
          onRespondida={(r, acepto) => {
            setLista(r);
            if (acepto) setAceptadas((a) => [...a, i.sede]);
          }}
        />
      ))}
      {aceptadas.length > 0 ? (
        <Tarjeta style={{ gap: 4, borderWidth: 1, borderColor: colores.aguaBorde, backgroundColor: colores.aguaSuave }}>
          <Texto variante="cuerpoSm" style={{ fontFamily: fuentes.semi }} accessibilityRole="alert">
            {aceptadas.length === 1 ? `${aceptadas[0]} ya es uno de tus consultorios.` : 'Las sedes ya son parte de tus consultorios.'}
          </Texto>
          <Texto variante="cuerpoSm" color={colores.tinta2}>
            Ponle horario en Horarios (botón arriba a la derecha) para que tus pacientes puedan reservar ahí.
          </Texto>
        </Tarjeta>
      ) : null}
    </View>
  );
}

function Invitacion({
  token,
  invitacion: i,
  onRespondida,
}: {
  token: string;
  invitacion: InvitacionSede;
  onRespondida: (r: InvitacionSede[], acepto: boolean) => void;
}) {
  const [enviando, setEnviando] = useState<'aceptar' | 'rechazar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const responder = async (accion: 'aceptar' | 'rechazar') => {
    setEnviando(accion);
    setError(null);
    try {
      onRespondida(await pedir<InvitacionSede[]>(`/medico/invitaciones/${i.id}/${accion}`, { metodo: 'POST', token }), accion === 'aceptar');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No pudimos responder. Inténtalo de nuevo.');
      setEnviando(null);
    }
  };
  return (
    <Tarjeta style={{ gap: espacios.sm, borderWidth: 1, borderColor: colores.aguaBorde }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Building2 size={20} color={colores.aguaTexto} strokeWidth={2.2} />
        <Texto variante="cuerpo" style={{ flex: 1, fontFamily: fuentes.semi }}>
          {i.clinica} te invita a atender en su sede
        </Texto>
      </View>
      <Texto variante="cuerpoSm" color={colores.tinta2}>
        {i.sede}: {i.direccion}
        {i.ciudad ? `, ${i.ciudad}` : ''}. Al aceptar, pasa a ser uno de tus consultorios.
      </Texto>
      <View style={{ flexDirection: 'row', gap: espacios.sm, flexWrap: 'wrap' }}>
        <Boton titulo="Aceptar" compacto cargando={enviando === 'aceptar'} desactivado={enviando !== null} onPress={() => void responder('aceptar')} />
        <Boton
          titulo="Rechazar"
          variante="secundario"
          compacto
          cargando={enviando === 'rechazar'}
          desactivado={enviando !== null}
          onPress={() => void responder('rechazar')}
        />
      </View>
      {error ? (
        <Texto variante="cuerpoSm" color={colores.error} accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
    </Tarjeta>
  );
}
