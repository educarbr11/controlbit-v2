import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_TURN_SECONDS } from '../utils/voiceCommand';

export interface BasicCommands {
  up: string;
  down: string;
  left: string;
  right: string;
  horn: string;
  stop: string;
}

export const DEFAULT_BASIC_COMMANDS: BasicCommands = {
  up: 'F',
  down: 'T',
  left: 'E',
  right: 'D',
  horn: 'B',
  stop: 'P',
};

const STORAGE_KEY = '@dogo_maker_basic_commands';
const TURN_KEY = '@dogo_maker_turn_seconds';

export const MIN_TURN_SECONDS = 0.2;
export const MAX_TURN_SECONDS = 3;

export const BasicCommandStorage = {
  getCommands: async (): Promise<BasicCommands> => {
    try {
      const jsonValue = await AsyncStorage.getItem(STORAGE_KEY);
      if (jsonValue != null) {
        const stored = JSON.parse(jsonValue) as BasicCommands;
        return { ...DEFAULT_BASIC_COMMANDS, ...stored };
      }
    } catch (e) {
      console.error('Failed to load basic commands', e);
    }
    return DEFAULT_BASIC_COMMANDS;
  },

  saveCommands: async (commands: BasicCommands): Promise<void> => {
    try {
      const jsonValue = JSON.stringify(commands);
      await AsyncStorage.setItem(STORAGE_KEY, jsonValue);
    } catch (e) {
      console.error('Failed to save basic commands', e);
    }
  },

  /** Tempo que o robô leva para girar 90°, usado nas figuras por voz. */
  getTurnSeconds: async (): Promise<number> => {
    try {
      const seconds = Number(await AsyncStorage.getItem(TURN_KEY));
      if (seconds >= MIN_TURN_SECONDS && seconds <= MAX_TURN_SECONDS) return seconds;
    } catch (e) {
      console.error('Failed to load turn time', e);
    }
    return DEFAULT_TURN_SECONDS;
  },

  saveTurnSeconds: async (seconds: number): Promise<void> => {
    try {
      await AsyncStorage.setItem(TURN_KEY, String(seconds));
    } catch (e) {
      console.error('Failed to save turn time', e);
    }
  },
};
