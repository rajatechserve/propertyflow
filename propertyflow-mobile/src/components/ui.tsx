import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type KeyboardTypeOptions,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors } from '../theme';

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  secureTextEntry,
  containerStyle,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
      />
    </View>
  );
}

export function AppButton({
  title,
  onPress,
  disabled = false,
  secondary = false,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>
        {disabled ? 'Please wait…' : title}
      </Text>
    </TouchableOpacity>
  );
}

export function ScreenFrame({
  title,
  subtitle,
  children,
  refreshing,
  onRefresh,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const refreshControl: RefreshControlProps | undefined =
    refreshing !== undefined && onRefresh
      ? {
          refreshing,
          onRefresh,
          tintColor: colors.primary,
          colors: [colors.primary],
        }
      : undefined;
  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl ? <RefreshControl {...refreshControl} /> : undefined}
    >
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      {children}
    </ScrollView>
  );
}

export function Notice({
  message,
  tone = 'error',
}: {
  message: string;
  tone?: 'error' | 'success' | 'info';
}) {
  if (!message) return null;
  const toneStyle =
    tone === 'success'
      ? styles.successNotice
      : tone === 'info'
        ? styles.infoNotice
        : styles.errorNotice;
  return (
    <View accessibilityRole="alert" style={[styles.notice, toneStyle]}>
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

export function Loading({ label = 'Loading your information…' }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
      <Text style={styles.subtitle}>{label}</Text>
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function LabelValue({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.labelValue}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 18, paddingBottom: 32, gap: 13 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  subtitle: { marginTop: -6, color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  field: { gap: 6 },
  fieldLabel: { color: colors.text, fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: 48,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    color: colors.text,
    backgroundColor: colors.white,
    fontSize: 15,
  },
  button: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  secondaryButton: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  secondaryButtonText: { color: colors.primary },
  notice: { borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.border },
  errorNotice: { backgroundColor: '#FEECEB' },
  successNotice: { backgroundColor: '#E4F6EE' },
  infoNotice: { backgroundColor: '#EAF1FF' },
  noticeText: { color: colors.text, fontSize: 13, lineHeight: 18 },
  loading: { paddingVertical: 22, alignItems: 'center', gap: 9 },
  card: {
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    gap: 9,
    shadowColor: '#102A43',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.045,
    shadowRadius: 8,
    elevation: 1,
  },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  labelValue: { flex: 1, gap: 5 },
  label: { color: colors.muted, fontSize: 11 },
  value: { color: colors.text, fontWeight: '700', fontSize: 15 },
});
