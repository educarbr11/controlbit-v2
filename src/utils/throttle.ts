// Throttle com "leading + trailing": o primeiro valor sai na hora, os seguintes dentro da
// janela são fundidos e só o mais recente sai ao fim dela. Evita inundar o link Bluetooth.

export interface Throttled<T> {
  push: (value: T) => void;
  /** Envia já o valor pendente (ex.: ao soltar o dedo do slider). */
  flush: () => void;
  /** Descarta o pendente e para o timer. */
  cancel: () => void;
}

export function createThrottle<T>(fn: (value: T) => void, intervalMs: number): Throttled<T> {
  let pending: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const fire = () => {
    timer = null;
    if (!pending) return;
    const { value } = pending;
    pending = null;
    fn(value);
    timer = setTimeout(fire, intervalMs);
  };

  return {
    push(value) {
      pending = { value };
      if (!timer) fire();
    },
    flush() {
      if (!pending) return;
      if (timer) clearTimeout(timer);
      fire();
    },
    cancel() {
      pending = null;
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
