import { Redirect, useLocalSearchParams } from 'expo-router';

/** En la web la conversación se abre dentro de la Bandeja, con la lista al lado. */
export default function ConversacionWeb() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: '/avisos', params: { con: id } }} />;
}
