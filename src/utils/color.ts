// Funções puras de cor do Controle RGB (sem dependência de React Native, testáveis em node).

export interface Rgb { r: number; g: number; b: number }
export interface Hsv { h: number; s: number; v: number } // h: 0–360, s/v: 0–1

export const clamp255 = (n: number): number =>
  Number.isFinite(n) ? Math.min(255, Math.max(0, Math.round(n))) : 0;

export function hsvToRgb(h: number, s: number, v: number): Rgb {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] =
    hh < 60 ? [c, x, 0] :
    hh < 120 ? [x, c, 0] :
    hh < 180 ? [0, c, x] :
    hh < 240 ? [0, x, c] :
    hh < 300 ? [x, 0, c] : [c, 0, x];
  return { r: clamp255((r + m) * 255), g: clamp255((g + m) * 255), b: clamp255((b + m) * 255) };
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const d = max - Math.min(rn, gn, bn);
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

const hex2 = (n: number) => clamp255(n).toString(16).padStart(2, '0').toUpperCase();

export const rgbToHex = ({ r, g, b }: Rgb): string => `#${hex2(r)}${hex2(g)}${hex2(b)}`;

/** Aceita "#RRGGBB" ou "RRGGBB" (qualquer caixa). Retorna null se inválido. */
export function hexToRgb(hex: string): Rgb | null {
  if (typeof hex !== 'string') return null;
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

/** Escala a cor pelo brilho global (0–100). */
export function applyBrightness(rgb: Rgb, pct: number): Rgb {
  const k = Math.min(100, Math.max(0, Number.isFinite(pct) ? pct : 0)) / 100;
  return { r: clamp255(rgb.r * k), g: clamp255(rgb.g * k), b: clamp255(rgb.b * k) };
}

/** Para LEDs cujas pernas de verde e azul estão em ordem trocada. */
export const swapGreenBlue = ({ r, g, b }: Rgb): Rgb => ({ r, g: b, b: g });

/** Linha enviada à placa. O sendCommand acrescenta o "\n". */
export const formatRgbCommand = ({ r, g, b }: Rgb): string =>
  `RGB:${clamp255(r)},${clamp255(g)},${clamp255(b)}`;

// ─── Roda de cores ───────────────────────────────────────────────────────────
// (x, y) relativos ao centro, y para baixo (tela). Vermelho à direita, matiz
// crescendo no sentido anti-horário — mesma convenção da imagem color-wheel.png.

export function wheelPointToHsv(x: number, y: number, radius: number): Hsv {
  const h = (Math.atan2(-y, x) * 180) / Math.PI;
  const s = radius > 0 ? Math.min(1, Math.hypot(x, y) / radius) : 0;
  return { h: (h + 360) % 360, s, v: 1 };
}

export function hsvToWheelPoint(h: number, s: number, radius: number) {
  const a = (h * Math.PI) / 180;
  return { x: Math.cos(a) * s * radius, y: -Math.sin(a) * s * radius };
}

// ─── Frames de efeito (t em ms desde o início, period em ms) ────────────────

/** Fração do ciclo em [0,1). Período inválido ou t NaN/Infinity → 0 (nunca lança). */
const phase = (t: number, period: number): number =>
  period > 0 && Number.isFinite(t) ? (((t % period) + period) % period) / period : 0;

export const rainbowFrame = (t: number, period: number): Rgb =>
  hsvToRgb(phase(t, period) * 360, 1, 1);

const PULSE_MIN = 0.05;

/** "Respira" entre 5% e 100% do brilho; começa no mínimo. */
export function pulseFrame(rgb: Rgb, t: number, period: number): Rgb {
  const k = PULSE_MIN + (1 - PULSE_MIN) * (1 - Math.cos(2 * Math.PI * phase(t, period))) / 2;
  return { r: clamp255(rgb.r * k), g: clamp255(rgb.g * k), b: clamp255(rgb.b * k) };
}

/** Interpola em loop entre as cores; cada transição dura `period` ms. */
export function fadeFrame(colors: Rgb[], t: number, period: number): Rgb {
  const n = colors.length;
  if (n === 0) return { r: 0, g: 0, b: 0 };
  if (n === 1) return colors[0];
  const pos = phase(t, period * n) * n;
  const i = Math.min(n - 1, Math.floor(pos));
  const f = pos - i;
  const a = colors[i], b = colors[(i + 1) % n];
  return {
    r: clamp255(a.r + (b.r - a.r) * f),
    g: clamp255(a.g + (b.g - a.g) * f),
    b: clamp255(a.b + (b.b - a.b) * f),
  };
}

// ─── Efeitos ─────────────────────────────────────────────────────────────────

export type EffectMode = 'rainbow' | 'fade' | 'pulse';

/** Duração de um ciclo (ms): volta completa no arco-íris/pulso; uma transição de cor no fade.
 *  speed 1 (lento) – 10 (rápido), escala geométrica. */
export function effectCycleMs(mode: EffectMode, speed: number): number {
  const s = Math.min(10, Math.max(1, Number.isFinite(speed) ? speed : 5));
  const f = Math.pow(0.1, (s - 1) / 9); // 1 → 0,1
  if (mode === 'rainbow') return 10000 * f;
  if (mode === 'pulse') return 5000 * f;
  return 4000 * f; // fade: 4 s por transição no mais lento
}

/** Cor do efeito após `cycles` ciclos (fracionário; no fade, 1 ciclo = 1 transição). */
export function effectFrame(mode: EffectMode, base: Rgb, fadeColors: Rgb[], cycles: number): Rgb {
  if (mode === 'rainbow') return rainbowFrame(cycles, 1);
  if (mode === 'pulse') return pulseFrame(base, cycles, 1);
  return fadeFrame(fadeColors, cycles, 1);
}
