import { useEffect, useRef } from 'react';
import { EffectMode, Rgb, effectCycleMs, effectFrame } from '../utils/color';

export const EFFECT_TICK_MS = 66; // ~15 quadros/s

interface Options {
  mode: EffectMode | null;
  speed: number;
  /** Lidos a cada quadro (sempre o valor atual). */
  getInputs: () => { base: Rgb; fadeColors: Rgb[] };
  onFrame: (rgb: Rgb) => void;
}

/**
 * Roda o efeito enquanto `mode` não for null. A fase é acumulada (não é `agora - início`),
 * então mexer na velocidade muda só o ritmo, sem pular de cor.
 */
export function useRgbEffect({ mode, speed, getInputs, onFrame }: Options) {
  const live = useRef({ speed, getInputs, onFrame });
  live.current = { speed, getInputs, onFrame };

  useEffect(() => {
    if (!mode) return;
    let cycles = 0;
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      const { base, fadeColors } = live.current.getInputs();
      cycles += (now - last) / effectCycleMs(mode, live.current.speed);
      last = now;
      live.current.onFrame(effectFrame(mode, base, fadeColors, cycles));
    };
    tick();
    const id = setInterval(tick, EFFECT_TICK_MS);
    return () => clearInterval(id);
  }, [mode]);
}
