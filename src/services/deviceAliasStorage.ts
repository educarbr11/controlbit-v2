import AsyncStorage from '@react-native-async-storage/async-storage';

export type DeviceAliases = Record<string, string>;

export const MAX_ALIAS_LENGTH = 24;

const STORAGE_KEY = '@dogo_maker_device_aliases';

export const DeviceAliasStorage = {
  getAliases: async (): Promise<DeviceAliases> => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw == null) return {};
      const parsed = JSON.parse(raw);
      if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const valid: DeviceAliases = {};
      for (const [id, alias] of Object.entries(parsed)) {
        if (typeof alias === 'string' && alias.trim()) valid[id] = alias.trim().slice(0, MAX_ALIAS_LENGTH);
      }
      return valid;
    } catch (e) {
      console.error('Failed to load device aliases', e);
      return {};
    }
  },

  /** Apelido vazio (só espaços) apaga o apelido e volta ao nome original. */
  setAlias: async (id: string, alias: string): Promise<DeviceAliases> => {
    const next = { ...(await DeviceAliasStorage.getAliases()) };
    const clean = alias.trim().slice(0, MAX_ALIAS_LENGTH);
    if (clean) next[id] = clean;
    else delete next[id];
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error('Failed to save device aliases', e);
    }
    return next;
  },
};
