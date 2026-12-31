/** A small set of parts in Hazir's colours. The trial app has three screens and needs no more. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, Text as RNText, ScrollView, StyleSheet, TextInput, View, type TextInputProps, type TextProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const colors = {
  brand: '#0B5D5E', brandDark: '#073B3F', brandSoft: '#E2F0EE', bg: '#F3F7F6', surface: '#FFFFFF', border: '#DDE7E5', borderStrong: '#BFCECB',
  ink: '#08262A', text: '#1D3437', muted: '#566B6D', inverse: '#FFFFFF',
  good: '#15803D', goodSoft: '#DCFCE7', warn: '#B45309', warnSoft: '#FEF3C7', bad: '#C62828', badSoft: '#FDE8E8',
} as const;

const variants = StyleSheet.create({
  title: { fontSize: 25, lineHeight: 31, fontWeight: '700', color: colors.ink },
  head: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: colors.ink },
  strong: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: colors.ink },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontSize: 13, lineHeight: 18, color: colors.muted },
});

export function Text({ as = 'body', color, style, ...rest }: TextProps & { as?: keyof typeof variants; color?: string }) {
  return <RNText {...rest} style={[variants[as], color ? { color } : null, style]} />;
}

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const Icon = ({ name, size = 20, color = colors.ink }: { name: IconName; size?: number; color?: string }) => <Ionicons name={name} size={size} color={color} aria-hidden />;

export function Screen({ title, back, children }: { title: string; back?: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 16, gap: 16 }}>
        {back && (
          <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 32 }}>
            <Icon name="chevron-back" color={colors.brand} />
            <Text as="strong" color={colors.brand}>Back</Text>
          </Pressable>
        )}
        <Text as="title" accessibilityRole="header">{title}</Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <View style={styles.card}>
    {title && <Text as="head" accessibilityRole="header">{title}</Text>}
    {children}
  </View>
);

const looks = {
  main: { bg: colors.brand, fg: colors.inverse, edge: colors.brand },
  plain: { bg: colors.surface, fg: colors.ink, edge: colors.borderStrong },
  bad: { bg: colors.surface, fg: colors.bad, edge: colors.bad },
};

export function Button({ label, icon, look = 'main', busy, disabled, onPress }: { label: string; icon?: IconName; look?: keyof typeof looks; busy?: boolean; disabled?: boolean; onPress: () => void }) {
  const c = looks[look];
  const off = !!(busy || disabled);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} aria-disabled={off} aria-busy={!!busy} disabled={off} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: c.bg, borderColor: c.edge, opacity: off ? 0.5 : pressed ? 0.8 : 1 }]}>
      {busy ? <ActivityIndicator color={c.fg} /> : icon && <Icon name={icon} color={c.fg} />}
      <Text as="strong" color={c.fg}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, error, ...rest }: TextInputProps & { label: string; hint?: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text as="strong">{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} {...rest} style={[styles.input, rest.multiline && { minHeight: 90, textAlignVertical: 'top' }, error ? { borderColor: colors.bad } : null]} />
      {(error || hint) && <Text as="small" color={error ? colors.bad : undefined} accessibilityLiveRegion="polite">{error ?? hint}</Text>}
    </View>
  );
}

export type Tone = 'good' | 'warn' | 'bad';
const tones = {
  good: { fg: colors.good, bg: colors.goodSoft, icon: 'checkmark-circle' },
  warn: { fg: colors.warn, bg: colors.warnSoft, icon: 'alert-circle' },
  bad: { fg: colors.bad, bg: colors.badSoft, icon: 'close-circle' },
} as const;

export const Note = ({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) => (
  <View style={[styles.note, { backgroundColor: tones[tone].bg }]}>
    <Icon name={tones[tone].icon} color={tones[tone].fg} />
    <View style={{ flex: 1, gap: 2 }}>
      <Text as="strong">{title}</Text>
      {typeof children === 'string' ? <Text as="small" color={colors.text}>{children}</Text> : children}
    </View>
  </View>
);

export function Check({ tone, label, help, action, onPress }: { tone: Tone; label: string; help?: string; action?: string; onPress?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 44 }}>
      <Icon name={tones[tone].icon} color={tones[tone].fg} />
      <View style={{ flex: 1 }}>
        <Text as="strong">{label}</Text>
        {help && <Text as="small">{help}</Text>}
      </View>
      {action && (
        <Pressable accessibilityRole="button" accessibilityLabel={`${action}: ${label}`} onPress={onPress} hitSlop={8} style={styles.fix}>
          <Text as="strong" color={colors.brand}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  button: { minHeight: 50, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: colors.ink },
  note: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 14 },
  fix: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 10, backgroundColor: colors.brandSoft },
});
