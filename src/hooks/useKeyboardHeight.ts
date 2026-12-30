import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Para o paddingBottom de um Modal: com statusBarTranslucent ele não redimensiona com o teclado no Android. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height;
}
