import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/** Intercepta o botão "voltar" do Android enquanto `active`, chamando `onRequestExit`. */
export function useConfirmExit(active: boolean, onRequestExit: () => void) {
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onRequestExit();
      return true;
    });
    return () => sub.remove();
  }, [active, onRequestExit]);
}
