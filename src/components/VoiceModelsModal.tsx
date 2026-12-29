import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Colors, FontFamily } from '../constants/theme';
import { useLanguage } from '../context/LanguageContext';
import type { Language, TranslationKey } from '../i18n/translations';
import { VOICE_MODELS, downloadVoiceModel, isVoiceModelInstalled, removeVoiceModel } from '../services/voiceModels';

const LANGUAGES: [Language, string][] = [['pt', 'Português'], ['es', 'Español'], ['en', 'English']];

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function VoiceModelsModal({ visible, onClose }: Props) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [installed, setInstalled] = useState<Partial<Record<Language, boolean>>>({});
  const [active, setActive] = useState<{ language: Language; percent: number } | null>(null);
  const [error, setError] = useState<TranslationKey | ''>('');
  const abort = useRef<AbortController | null>(null);

  const refresh = () =>
    setInstalled(Object.fromEntries(LANGUAGES.map(([language]) => [language, isVoiceModelInstalled(language)])));

  useEffect(() => {
    // Limpa ao fechar, não ao abrir: uma falha com o modal fechado precisa aparecer na volta
    if (visible) refresh();
    else setError('');
  }, [visible]);

  useEffect(() => () => abort.current?.abort(), []);

  // Fechar o modal não cancela: o download segue enquanto o app estiver aberto
  const download = async (language: Language) => {
    const controller = new AbortController();
    abort.current = controller;
    setError('');
    setActive({ language, percent: 0 });
    try {
      await downloadVoiceModel(
        language,
        (ratio) => setActive({ language, percent: Math.floor(ratio * 100) }),
        controller.signal,
      );
    } catch (e) {
      console.warn('Falha ao baixar o modelo de voz', e);
      if (!controller.signal.aborted) {
        setError((e as Error).name === 'NoSpaceError' ? 'voice_error_space' : 'voice_error_download');
      }
    }
    setActive(null);
    refresh();
  };

  const confirmRemove = (language: Language, label: string) =>
    Alert.alert(label, t('voice_remove_msg'), [
      { text: t('custom_profile_cancel'), style: 'cancel' },
      { text: t('custom_form_delete'), style: 'destructive', onPress: () => { removeVoiceModel(language); refresh(); } },
    ]);

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('voice_title')}</Text>
            <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('voice_close')}>
              <X size={18} color={Colors.white} strokeWidth={3} />
            </TouchableOpacity>
          </View>
          <View style={styles.divider} />

          <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
            <Text style={styles.body}>{t('voice_models_intro')}</Text>

            {LANGUAGES.map(([language, label]) => {
              const downloading = active?.language === language;
              const action = downloading
                ? { text: t('custom_profile_cancel'), color: Colors.white, onPress: () => abort.current?.abort() }
                : installed[language]
                  ? { text: t('custom_form_delete'), color: Colors.white, onPress: () => confirmRemove(language, label) }
                  : { text: t('voice_download'), color: Colors.yellow, onPress: () => download(language) };
              const disabled = !!active && !downloading;
              return (
                <View key={language} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>{label}</Text>
                    <Text style={styles.body}>
                      {downloading
                        ? active.percent < 100 ? `${active.percent}%` : t('voice_installing')
                        : installed[language] ? t('voice_installed') : `${Math.round(VOICE_MODELS[language].bytes / 1e6)} MB`}
                    </Text>
                    {downloading && (
                      <View style={styles.track}>
                        <View style={[styles.bar, { width: `${active.percent}%` }]} />
                      </View>
                    )}
                  </View>
                  <TouchableOpacity
                    style={[styles.action, { backgroundColor: action.color, opacity: disabled ? 0.4 : 1 }]}
                    onPress={action.onPress}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityLabel={`${action.text} ${label}`}
                  >
                    <Text style={styles.actionText}>{action.text}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}

            {!!error && <Text style={[styles.body, { color: Colors.danger }]} accessibilityLiveRegion="polite">{t(error)}</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 3,
    borderBottomWidth: 0,
    borderColor: Colors.dark,
    maxHeight: '90%',
  },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, paddingBottom: 14, gap: 12 },
  title: { flex: 1, fontFamily: FontFamily.title, fontSize: 18, color: Colors.dark },
  close: {
    width: 44,
    height: 44,
    backgroundColor: Colors.danger,
    borderWidth: 3,
    borderColor: Colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: 3, backgroundColor: Colors.dark, marginHorizontal: 20 },
  content: { padding: 20, gap: 14 },
  body: { fontFamily: FontFamily.mono, fontSize: 12, lineHeight: 18, color: Colors.dark },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderColor: Colors.dark,
  },
  label: { fontFamily: FontFamily.title, fontSize: 15, color: Colors.dark },
  track: { height: 10, marginTop: 6, borderWidth: 2, borderColor: Colors.dark, backgroundColor: Colors.grayLight },
  bar: { height: '100%', backgroundColor: Colors.primary },
  action: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderWidth: 3, borderColor: Colors.dark },
  actionText: { fontFamily: FontFamily.title, fontSize: 12, color: Colors.dark },
});
