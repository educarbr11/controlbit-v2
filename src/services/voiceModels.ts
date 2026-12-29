import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { unzip } from 'react-native-zip-archive';
import type { Language } from '../i18n/translations';

const RELEASE = 'https://github.com/educarbr11/controlbit-v2/releases/download/voz-modelos-1';

/** Modelos do Vosk (Apache 2.0). O MD5 é o publicado pelo autor em alphacephei.com. */
export const VOICE_MODELS: Record<Language, { name: string; bytes: number; md5: string }> = {
  pt: { name: 'vosk-model-small-pt-0.3', bytes: 32453112, md5: '458c69371c5a0b9ab6ee8fa417bf89da' },
  es: { name: 'vosk-model-small-es-0.42', bytes: 39817833, md5: '2d5c94f9859a84881a0ef744738ebd31' },
  en: { name: 'vosk-model-small-en-us-0.15', bytes: 41205931, md5: '09ab50ccd62b674cbaa231b825f9c1cb' },
};

// iOS: a Apple não aceita conteúdo que pode ser baixado de novo no backup do iCloud, que inclui
// documentos. No Android, plugins/withVoiceBackupRules.js tira esta pasta do backup.
const folder = (language: Language) =>
  new Directory(Platform.OS === 'ios' ? Paths.cache : Paths.document, 'voz', language);

const modelFolder = (language: Language) => new Directory(folder(language), VOICE_MODELS[language].name);

/** Gravado por último, com o tamanho do modelo: sem ele, a pasta é sobra de uma instalação interrompida. */
const marker = (language: Language) => new File(folder(language), 'instalado');

// O tamanho é conferido porque o iOS pode limpar só parte do cache e deixar o arquivo-marca
export const isVoiceModelInstalled = (language: Language) =>
  marker(language).exists && marker(language).textSync() === String(modelFolder(language).size);

/** Caminho sem file://, como o Vosk espera. */
export const voiceModelPath = (language: Language) =>
  decodeURIComponent(modelFolder(language).uri).replace(/^file:\/\//, '').replace(/\/$/, '');

export function removeVoiceModel(language: Language) {
  if (marker(language).exists) marker(language).delete();
  if (folder(language).exists) folder(language).delete();
}

/** Rejeita com `name === 'NoSpaceError'` se faltar espaço; se `signal` for abortado, também rejeita. */
export async function downloadVoiceModel(language: Language, onProgress: (ratio: number) => void, signal: AbortSignal) {
  const { name, bytes, md5 } = VOICE_MODELS[language];
  // ZIP + modelo extraído (até 1,75x o ZIP)
  if (Paths.availableDiskSpace < bytes * 3) throw Object.assign(new Error('Sem espaço'), { name: 'NoSpaceError' });

  const zip = new File(Paths.cache, `${name}.zip`);
  if (zip.exists) zip.delete();
  removeVoiceModel(language);
  try {
    const task = File.createDownloadTask(`${RELEASE}/${name}.zip`, zip, {
      signal,
      onProgress: ({ bytesWritten }) => onProgress(Math.min(1, bytesWritten / bytes)),
    });
    // No Android, cancelar no meio deixa a promessa do expo-file-system pendente para sempre
    const aborted = new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new Error('Cancelado'))));
    await Promise.race([task.downloadAsync(), aborted]);
    if (zip.md5 !== md5) throw new Error('MD5 diferente do esperado');
    folder(language).create({ intermediates: true });
    await unzip(zip.uri, folder(language).uri, { signal });
    if (signal.aborted) throw new Error('Cancelado');
    marker(language).write(String(modelFolder(language).size));
  } catch (e) {
    removeVoiceModel(language);
    throw e;
  } finally {
    if (zip.exists) zip.delete();
  }
}
