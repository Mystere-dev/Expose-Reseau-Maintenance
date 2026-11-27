import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';
import {
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export function Page({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Platform.OS === 'ios' &&
          gesture.x0 < 28 &&
          gesture.dx > 42 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dx > 70 && pathname !== '/') {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }
        },
      }),
    [pathname]
  );
  return (
    <View style={styles.pageShell} {...panResponder.panHandlers}>
      <ScrollView contentContainerStyle={styles.page}>{children}</ScrollView>
    </View>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <View style={styles.heading}>
      <ThemedText type="smallBold" style={styles.eyebrow}>{eyebrow.toUpperCase()}</ThemedText>
      <ThemedText type="title" style={styles.title}>{title}</ThemedText>
      <ThemedText themeColor="textSecondary">{description}</ThemedText>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  keyboardType = 'default',
  secureTextEntry = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'numbers-and-punctuation' | 'phone-pad' | 'email-address';
  secureTextEntry?: boolean;
}) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#7A808A"
        multiline={multiline}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: ComponentProps<typeof MaterialCommunityIcons>['name'];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        (disabled || loading) && styles.disabledButton,
        pressed && !disabled && !loading && styles.pressed,
      ]}>
      {loading ? <ActivityIndicator color="#FFFFFF" /> : (
        <View style={styles.buttonContent}>
          {icon ? <MaterialCommunityIcons name={icon} size={19} color="#FFFFFF" /> : null}
          <ThemedText type="smallBold" style={styles.buttonText}>{label}</ThemedText>
        </View>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  destructive = false,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, compact && styles.compactButton, pressed && styles.pressed]}>
      <ThemedText type="smallBold" style={destructive ? styles.destructiveText : styles.secondaryText}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function RecordActionMenu({
  actions,
}: {
  actions: { label: string; onPress: () => void; destructive?: boolean }[];
}) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Actions de la fiche"
        hitSlop={10}
        onPress={() => setVisible(true)}
        style={({ pressed }) => [styles.actionMenuButton, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="dots-vertical" size={22} color="#52606D" />
      </Pressable>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.actionBackdrop} onPress={() => setVisible(false)}>
          <View style={styles.actionMenu}>
            {actions.map((action) => (
              <Pressable
                key={action.label}
                accessibilityRole="button"
                onPress={() => {
                  setVisible(false);
                  action.onPress();
                }}
                style={({ pressed }) => [styles.actionMenuItem, pressed && styles.pressed]}>
                <ThemedText type="smallBold" style={action.destructive ? styles.destructiveText : styles.secondaryText}>
                  {action.label}
                </ThemedText>
              </Pressable>
            ))}
            <Pressable onPress={() => setVisible(false)} style={styles.actionMenuItem}>
              <ThemedText type="small" themeColor="textSecondary">Fermer</ThemedText>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

export function confirmDestructive(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void
) {
  if (Platform.OS === 'web') {
    if (typeof globalThis.confirm === 'function' && globalThis.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

export function RecordCard({
  title,
  subtitle,
  detail,
  badge,
  onPress,
  actions,
  children,
}: PropsWithChildren<{
  title: string;
  subtitle: string;
  detail?: string;
  badge?: string;
  onPress?: () => void;
  actions?: ReactNode;
}>) {
  const content = (
    <ThemedView type="backgroundElement" style={styles.recordCard}>
      <View style={styles.recordTop}>
        <View style={styles.recordCopy}>
          <ThemedText type="smallBold" style={styles.recordTitle}>{title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{subtitle}</ThemedText>
          {detail ? <ThemedText type="small" themeColor="textSecondary">{detail}</ThemedText> : null}
        </View>
        {badge ? <View style={styles.badge}><ThemedText type="smallBold" style={styles.badgeText}>{badge}</ThemedText></View> : null}
        {actions}
      </View>
      {children}
    </ThemedView>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
      {content}
    </Pressable>
  ) : content;
}

export function ErrorMessage({ children }: PropsWithChildren) {
  return (
    <ThemedView style={styles.error}>
      <ThemedText type="smallBold">Une erreur est survenue</ThemedText>
      <ThemedText type="small">{children}</ThemedText>
    </ThemedView>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <ThemedView type="backgroundElement" style={styles.empty}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{description}</ThemedText>
      {action}
    </ThemedView>
  );
}

export function FormModal({
  visible,
  title,
  onClose,
  onSave,
  saving,
  saveLabel = 'Enregistrer',
  saveDisabled = false,
  children,
}: PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  saveLabel?: string;
  saveDisabled?: boolean;
}>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modal}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[styles.modalHeader, { paddingTop: Math.max(insets.top, 16) }]}>
          <ThemedText type="title" style={styles.modalTitle}>{title}</ThemedText>
        </View>
        <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        <View style={[styles.modalFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <SecondaryButton label="Fermer" onPress={onClose} />
          <View style={styles.modalSave}>
            <PrimaryButton label={saveLabel} loading={saving} disabled={saveDisabled} onPress={onSave} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function OptionPicker({
  title,
  options,
  onClose,
  onSelect,
}: {
  title: string;
  options: { id: number; label: string; detail?: string }[];
  onClose: () => void;
  onSelect: (id: number) => void;
}) {
  return (
    <ThemedView type="backgroundElement" style={styles.inlinePickerPanel}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {options.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">Aucune option disponible.</ThemedText>
      ) : options.map((option) => (
        <Pressable
          key={option.id}
          accessibilityRole="button"
          onPress={() => onSelect(option.id)}
          style={({ pressed }) => [styles.pickerOption, pressed && styles.pressed]}>
          <ThemedText type="smallBold">{option.label}</ThemedText>
          {option.detail ? <ThemedText type="small" themeColor="textSecondary">{option.detail}</ThemedText> : null}
        </Pressable>
      ))}
      <SecondaryButton label="Retour au formulaire" onPress={onClose} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  pageShell: {
    flex: 1,
  },
  page: {
    flexGrow: 1,
    padding: 22,
    gap: 16,
    paddingBottom: 42,
  },
  heading: {
    gap: 8,
    paddingVertical: 8,
  },
  eyebrow: {
    color: '#1D7A72',
    letterSpacing: 1,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
  },
  field: {
    gap: 7,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D5DBE1',
    color: '#17212B',
    backgroundColor: '#FFFFFF',
    fontSize: 16,
  },
  multiline: {
    minHeight: 100,
    paddingTop: 12,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: '#176B63',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  buttonText: {
    color: '#FFFFFF',
  },
  secondaryButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#E8F4F2',
  },
  compactButton: {
    minWidth: 42,
    minHeight: 42,
    paddingHorizontal: 10,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  secondaryText: {
    color: '#176B63',
  },
  destructiveText: {
    color: '#B42318',
  },
  disabledButton: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.72,
  },
  recordCard: {
    padding: 17,
    borderRadius: 20,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E4EAF0',
    shadowColor: '#1C2B3A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  recordTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  recordCopy: {
    flex: 1,
    gap: 5,
  },
  recordTitle: {
    fontSize: 16,
  },
  badge: {
    backgroundColor: '#D9EFEB',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },
  badgeText: {
    color: '#176B63',
  },
  error: {
    backgroundColor: '#FCE9E8',
    padding: 13,
    borderRadius: 12,
    gap: 5,
  },
  empty: {
    padding: 18,
    borderRadius: 16,
    gap: 8,
    alignItems: 'flex-start',
  },
  modal: {
    flex: 1,
    backgroundColor: '#F6F8FB',
  },
  modalHeader: {
    minHeight: 76,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D5DBE1',
    backgroundColor: '#FFFFFF',
  },
  modalTitle: {
    flex: 1,
    fontSize: 22,
  },
  modalBody: {
    padding: 22,
    gap: 16,
    paddingBottom: 28,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D5DBE1',
    backgroundColor: '#FFFFFF',
  },
  modalSave: {
    flex: 1,
  },
  actionMenuButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F4F7',
  },
  actionBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: 'rgba(20, 32, 45, 0.28)',
  },
  actionMenu: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 20,
    padding: 8,
    backgroundColor: '#FFFFFF',
    shadowColor: '#17212B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 18,
    elevation: 8,
  },
  actionMenuItem: {
    minHeight: 52,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 12,
  },
  inlinePickerPanel: {
    gap: 8,
    padding: 14,
    borderRadius: 14,
  },
  pickerOption: {
    paddingVertical: 14,
    gap: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#CBD3DA',
  },
});
