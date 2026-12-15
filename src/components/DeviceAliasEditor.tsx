import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useLanguage } from '../context/LanguageContext';
import { MAX_ALIAS_LENGTH } from '../services/deviceAliasStorage';
import { Colors, FontFamily } from '../constants/theme';

interface Props {
  originalName: string;
  currentAlias: string;
  onSave: (alias: string) => void;
  onClose: () => void;
}

/**
 * Editor em linha: ocupa o lugar da lista dentro da folha do DeviceListModal.
 * (Sobreposição absoluta e Modal sobre Modal saíram do lugar com o teclado no Android.)
 */
export default function DeviceAliasEditor({ originalName, currentAlias, onSave, onClose }: Props) {
  const { t } = useLanguage();
  const [text, setText] = useState(currentAlias);

  return (
    <View style={styles.card}>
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
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Text style={styles.btnText}>{t('pair_cancel')}</Text>
          </TouchableOpacity>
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
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 20,
    paddingVertical: 16,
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
