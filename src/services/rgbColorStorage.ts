import AsyncStorage from '@react-native-async-storage/async-storage';
import { hexToRgb, rgbToHex } from '../utils/color';

export interface SavedColor {
  id: string;
  hex: string; // "#RRGGBB" maiúsculo
}

export const MAX_SAVED_COLORS = 24;

const STORAGE_KEY = '@dogo_maker_rgb_colors';
const SWAP_KEY = '@dogo_maker_rgb_swap_gb';

const persist = async (colors: SavedColor[]) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
  } catch (e) {
    console.error('Failed to save rgb colors', e);
  }
};

export const RgbColorStorage = {
  getColors: async (): Promise<SavedColor[]> => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw != null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const seen = new Set<string>();
          const valid: SavedColor[] = [];
          for (const c of parsed) {
            const rgb = typeof c?.id === 'string' ? hexToRgb(c?.hex) : null;
            if (!rgb) continue;
            const hex = rgbToHex(rgb);
            if (seen.has(hex)) continue;
            seen.add(hex);
            valid.push({ id: c.id, hex });
          }
          return valid.slice(-MAX_SAVED_COLORS);
        }
      }
    } catch (e) {
      console.error('Failed to load rgb colors', e);
    }
    return [];
  },

  /** Ignora hex inválido e duplicata; ao passar de MAX_SAVED_COLORS descarta a mais antiga. */
  addColor: async (hex: string): Promise<SavedColor[]> => {
    const current = await RgbColorStorage.getColors();
    const rgb = hexToRgb(hex);
    if (!rgb) return current;
    const normalized = rgbToHex(rgb);
    if (current.some((c) => c.hex === normalized)) return current;
    const next = [
      ...current,
      { id: `rgb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, hex: normalized },
    ].slice(-MAX_SAVED_COLORS);
    await persist(next);
    return next;
  },

  removeColor: async (id: string): Promise<SavedColor[]> => {
    const next = (await RgbColorStorage.getColors()).filter((c) => c.id !== id);
    await persist(next);
    return next;
  },

  /** Troca verde/azul no envio. Ligada por padrão. */
  getSwapGB: async (): Promise<boolean> => {
    try {
      return (await AsyncStorage.getItem(SWAP_KEY)) !== '0';
    } catch (e) {
      console.error('Failed to load rgb swap', e);
      return true;
    }
  },

  setSwapGB: async (on: boolean): Promise<void> => {
    try {
      await AsyncStorage.setItem(SWAP_KEY, on ? '1' : '0');
    } catch (e) {
      console.error('Failed to save rgb swap', e);
    }
  },
};
