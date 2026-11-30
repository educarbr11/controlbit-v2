import React, { useRef, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Animated,
  Easing,
} from 'react-native';
import { X } from 'lucide-react-native';
import { Colors, FontFamily } from '../constants/theme';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function MicrobitGuideModal({ visible, onClose }: Props) {
  const { t } = useLanguage();
  const slideAnim = useRef(new Animated.Value(800)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(800);
    }
  }, [visible, slideAnim]);

  const handleClose = () => {
    Animated.timing(slideAnim, {
      toValue: 800,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onClose());
  };

  return (
    <>
      <Modal
        transparent
        animationType="none"
        visible={visible}
        onRequestClose={handleClose}
        statusBarTranslucent
      >
        <View style={styles.backdrop}>
          <Animated.View
            style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>{t('microbit_modal_title')}</Text>
              <View style={{ position: 'relative' }}>
                <View style={styles.closeShadow} />
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={handleClose}
                  activeOpacity={0.8}
                >
                  <X size={18} color="#fff" strokeWidth={3} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.divider} />

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Step 1 */}
              <StepCard
                title={t('microbit_step1_title')}
                body={t('microbit_step1_body')}
                accent="#1C37B5"
              />

              {/* Step 2 */}
              <StepCard
                title={t('microbit_step2_title')}
                body={t('microbit_step2_body')}
                accent="#22C55E"
              />

              {/* Step 3 */}
              <StepCard
                title={t('microbit_step3_title')}
                body={t('microbit_step3_body')}
                accent="#E81C1C"
              />

            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

    </>
  );
}

function StepCard({
  title,
  body,
  accent,
}: {
  title: string;
  body: string;
  accent: string;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={[styles.stepAccent, { backgroundColor: accent }]} />
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 3,
    borderBottomWidth: 0,
    borderColor: Colors.dark,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
  },
  headerTitle: {
    fontFamily: FontFamily.title,
    fontSize: 18,
    color: Colors.dark,
    flex: 1,
    marginRight: 12,
  },
  closeShadow: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: -3,
    bottom: -3,
    backgroundColor: Colors.dark,
  },
  closeBtn: {
    width: 36,
    height: 36,
    backgroundColor: '#E81C1C',
    borderWidth: 3,
    borderColor: Colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 3,
    backgroundColor: Colors.dark,
    marginHorizontal: 20,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 20,
    gap: 14,
    paddingBottom: 36,
  },

  // Step card
  stepCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: Colors.dark,
    overflow: 'hidden',
  },
  stepAccent: {
    width: 6,
    flexShrink: 0,
  },
  stepContent: {
    flex: 1,
    padding: 14,
    gap: 6,
  },
  stepTitle: {
    fontFamily: FontFamily.title,
    fontSize: 13,
    color: Colors.dark,
    letterSpacing: 0.3,
  },
  stepBody: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: '#555',
    lineHeight: 18,
  },
});
