import type { VoiceControl, VoiceControlOptions } from './useVoiceControl';

const nothing = () => {};

/** O comando por voz não existe na web. */
export function useVoiceControl(_: VoiceControlOptions): VoiceControl {
  return { status: 'missing', listening: false, message: '', press: nothing, release: nothing, cancel: nothing, run: nothing, reload: nothing };
}
