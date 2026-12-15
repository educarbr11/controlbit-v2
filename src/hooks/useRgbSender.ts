import { MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useBluetooth } from '../context/BluetoothContext';
import { createThrottle } from '../utils/throttle';
import { formatRgbCommand, swapGreenBlue, Rgb } from '../utils/color';

const SEND_INTERVAL_MS = 50; // ~20 envios/s; o HM-10 engasga acima disso

/** Envia cores `RGB:r,g,b` pelo Bluetooth com throttle (swapRef: troca verde/azul). Cancela o pendente ao desmontar. */
export function useRgbSender(swapRef: MutableRefObject<boolean>) {
  const { sendCommand } = useBluetooth();
  const sendRef = useRef(sendCommand);
  sendRef.current = sendCommand;

  const throttled = useMemo(
    () => createThrottle<Rgb>((rgb) => { sendRef.current(formatRgbCommand(swapRef.current ? swapGreenBlue(rgb) : rgb)); }, SEND_INTERVAL_MS),
    [],
  );
  useEffect(() => throttled.cancel, [throttled]);
  return throttled;
}
