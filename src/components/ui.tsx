import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { font, radius, space, type, useColors } from '../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
  color,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  color?: string;
}) {
  const c = useColors();
  const bg =
    variant === 'primary' ? color ?? c.accent : variant === 'secondary' ? c.surface : 'transparent';
  const fg =
    variant === 'primary' ? c.onAccent : variant === 'danger' ? c.danger : variant === 'ghost' ? c.accent : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={fg} />}
          <Text style={[type.body, { color: fg, fontFamily: font.semibold }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  help,
  error,
  required,
  ...props
}: TextInputProps & { label: string; help?: string; error?: string; required?: boolean }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.caption, { color: c.text }]}>
        {label}
        {required && <Text style={{ color: c.danger }}> *</Text>}
      </Text>
      <TextInput
        placeholderTextColor={c.textMuted}
        {...props}
        style={[
          styles.input,
          { backgroundColor: c.surface, color: c.text, borderColor: error ? c.danger : 'transparent' },
          props.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: 14 },
          webNoOutline,
          props.style,
        ]}
      />
      {!!(error || help) && (
        <Text style={[type.caption, { color: error ? c.danger : c.textMuted, fontFamily: font.regular }]}>
          {error || help}
        </Text>
      )}
    </View>
  );
}

export function Chip({
  label,
  icon,
  active,
  onPress,
  onRemove,
}: {
  label: string;
  icon?: IconName;
  active?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress && !onRemove}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: active ? c.accent : c.surface, opacity: pressed ? 0.75 : 1 },
      ]}
    >
      {icon && <Ionicons name={icon} size={16} color={active ? c.onAccent : c.text} />}
      <Text style={[type.caption, { color: active ? c.onAccent : c.text }]}>{label}</Text>
      {onRemove && (
        <Pressable hitSlop={10} onPress={onRemove} accessibilityLabel={`Remover ${label}`}>
          <Ionicons name="close" size={16} color={active ? c.onAccent : c.textMuted} />
        </Pressable>
      )}
    </Pressable>
  );
}

/** Bloco cinza pulsando enquanto carrega — nunca tela branca. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ backgroundColor: c.skeleton, borderRadius: radius.sm, opacity: pulse }, style]} />;
}

export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>
        <Ionicons name={icon} size={28} color={c.accent} />
      </View>
      <Text style={[type.body, { color: c.text, fontFamily: font.semibold, textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.body, { color: c.textMuted, textAlign: 'center' }]}>{text}</Text>
      {action}
    </View>
  );
}

export function Notice({ tone, icon, text }: { tone: 'warning' | 'success' | 'info' | 'danger'; icon: IconName; text: string }) {
  const c = useColors();
  const map = {
    warning: [c.warningSoft, c.warning],
    success: [c.successSoft, c.success],
    info: [c.accentSoft, c.accent],
    danger: [c.warningSoft, c.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={20} color={fg} />
      <Text style={[type.body, { color: c.text, flex: 1, fontSize: 15 }]}>{text}</Text>
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={[type.caption, { color: c.textMuted, textTransform: 'uppercase', letterSpacing: 0.6 }]}>{children}</Text>;
}

/** No navegador, tira a borda de foco padrão (o campo já tem a sua). */
export const webNoOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as object;

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: space(2.5),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(1),
  },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: space(2),
    fontSize: 16,
    fontFamily: font.regular,
    borderWidth: 1.5,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: radius.pill,
  },
  empty: { alignItems: 'center', gap: space(1.5), paddingHorizontal: space(4), paddingVertical: space(6) },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: space(1.5), padding: space(2), borderRadius: radius.md, alignItems: 'center' },
});
