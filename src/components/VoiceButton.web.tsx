import type { VoiceControl } from '../hooks/useVoiceControl';

/** O comando por voz não existe na web. */
export default function VoiceButton(_: { voice: VoiceControl; size?: number }) {
  return null;
}
