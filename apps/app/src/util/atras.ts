import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler } from 'react-native';

/** El botón «atrás» del teléfono hace `atras`; si devuelve `false`, sale de la pantalla como siempre. */
export function useAtras(atras: () => boolean) {
  useFocusEffect(
    useCallback(() => {
      const s = BackHandler.addEventListener('hardwareBackPress', atras);
      return () => s.remove();
    }, [atras]),
  );
}
