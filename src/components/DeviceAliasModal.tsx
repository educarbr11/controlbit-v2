import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { useLanguage } from '../context/LanguageContext';
import { MAX_ALIAS_LENGTH } from '../services/deviceAliasStorage';
import { Colors, FontFamily, Shadow } from '../constants/theme';

interface Props {
  originalName: string;
  currentAlias: string;
  onSave: (alias: string) => void;
  onClose: () => void;
}

/**
 * Sobreposição (não um Modal próprio): é renderizada dentro do Modal da lista,
 * porque Modal sobre Modal no Android às vezes perde o teclado.
 */
export default function DeviceAliasModal({ originalName, currentAlias, onSave, onClose }: Props) {
  const { t } = useLanguage();
  const [text, setText] = useState(currentAlias);

  return (
    <KeyboardAvoidingView
      style={styles.overlay}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
      <View style={[styles.card, Shadow.neoSmall]}>
        <Text style={styles.title}>{t('device_alias_title')}</Text>
        <Text style={styles.original} numberOfLines={1}>{originalName}</Text>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={originalName}
          placeholderTextColor="#999"
          maxLength={MAX_ALIAS_LENGTH}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => onSave(text)}
        />
        <Text style={styles.hint}>{t('device_alias_hint')}</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: '#fff' }]}
            onPress={() => onSave('')}
            activeOpacity={0.8}
          >
            <Text style={styles.btnText}>{t('device_alias_clear')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: '#FFE500' }]}
            onPress={() => onSave(text)}
            activeOpacity={0.8}
          >
            <Text style={styles.btnText}>{t('device_alias_save')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: Colors.bg,
    borderWidth: 3,
    borderColor: Colors.dark,
    padding: 16,
    gap: 8,
  },
  title: { fontFamily: FontFamily.title, fontSize: 16, color: Colors.dark },
  original: { fontFamily: FontFamily.mono, fontSize: 11, color: '#777' },
  input: {
    backgroundColor: '#fff',
    borderWidth: 3,
    borderColor: Colors.dark,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.dark,
  },
  hint: { fontFamily: FontFamily.medium, fontSize: 11, color: '#777' },
  row: { flexDirection: 'row', gap: 8, marginTop: 4 },
  btn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderWidth: 3,
    borderColor: Colors.dark,
  },
  btnText: { fontFamily: FontFamily.title, fontSize: 13, color: Colors.dark },
});
