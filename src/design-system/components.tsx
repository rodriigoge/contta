import { forwardRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moneyParts } from '../shared/money';
import { Icon, isIconName, type IconName } from './Icon';
import { usePrivacy } from './privacy';
import { makeStyles, useColors } from './theme';
import { fonts, pastelInk, radii, space, touch, type } from './tokens';

/* Money: big integer, small "R$" and cents, as in the layout. */

const MONEY_SIZES = {
  hero: { main: 38, small: 18, cents: 20 },
  large: { main: 32, small: 16, cents: 18 },
  medium: { main: 19, small: 12, cents: 12 },
  row: { main: 15, small: 15, cents: 15 },
};

export function Money({
  value,
  size = 'row',
  color,
  showPlus = false,
  style,
}: {
  value: number;
  size?: keyof typeof MONEY_SIZES;
  color?: string;
  showPlus?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const colors = useColors();
  const { hidden } = usePrivacy();
  const { sign, integer, cents } = moneyParts(value, showPlus);
  const s = MONEY_SIZES[size];
  const flat = size === 'row';
  const prefix = sign === '-' ? '−' : sign;
  const accessible = `${sign === '-' ? 'menos ' : ''}${integer} reais e ${cents} centavos`;
  const base: TextStyle = {
    color: color ?? colors.ink,
    fontFamily: flat ? fonts.bold : fonts.extrabold,
    fontSize: s.main,
    letterSpacing: flat ? 0 : -1,
    fontVariant: ['tabular-nums'],
  };
  if (hidden) {
    return (
      <Text accessibilityLabel="Valor oculto" style={[base, style]}>
        <Text
          style={{
            fontSize: s.small,
            fontFamily: flat ? fonts.bold : fonts.semibold,
          }}
        >
          {'R$ '}
        </Text>
        ••••
      </Text>
    );
  }
  return (
    <Text accessibilityLabel={accessible} style={[base, style]}>
      <Text
        style={{
          fontSize: s.small,
          fontFamily: flat ? fonts.bold : fonts.semibold,
        }}
      >
        {`${prefix}R$ `}
      </Text>
      {integer}
      <Text
        style={{
          fontSize: s.cents,
          fontFamily: flat ? fonts.bold : fonts.semibold,
        }}
      >
        ,{cents}
      </Text>
    </Text>
  );
}

/* Buttons */

// 'pastelPrimary': black pill with white text on pastel cards, which keep
// their light fill in both themes.
type ButtonVariant =
  'primary' | 'pastelPrimary' | 'onPastel' | 'outline' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useButtonStyles();
  const colors = useColors();
  const blocked = disabled || loading;
  const fg =
    variant === 'primary'
      ? colors.onAction
      : variant === 'pastelPrimary'
        ? '#FFFFFF'
        : variant === 'onPastel'
          ? pastelInk
          : variant === 'danger'
            ? colors.danger
            : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !blocked && { opacity: 0.8 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <Icon name={icon} size={16} color={fg} strokeWidth={2.5} />
          ) : null}
          <Text style={[styles.label, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const useButtonStyles = makeStyles((c) => ({
  base: {
    minHeight: 48,
    borderRadius: radii.pill,
    paddingHorizontal: space.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: c.action },
  pastelPrimary: { backgroundColor: pastelInk },
  onPastel: { backgroundColor: c.onPastelFill },
  outline: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  danger: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { ...type.label },
}));

export function IconButton({
  icon,
  label,
  onPress,
  filled = false,
  loading = false,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  filled?: boolean;
  loading?: boolean;
}) {
  const colors = useColors();
  const fg = filled ? colors.onAction : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: loading }}
      onPress={onPress}
      disabled={loading}
      hitSlop={4}
      style={({ pressed }) => ({
        width: touch,
        height: touch,
        borderRadius: touch / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: filled ? colors.action : colors.surface,
        borderWidth: filled ? 0 : 1,
        borderColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Icon name={icon} size={20} color={fg} strokeWidth={filled ? 2.5 : 2} />
      )}
    </Pressable>
  );
}

/* Surfaces */

export function Card({
  children,
  style,
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radii.card,
          padding: padded ? space.xl : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      <Text
        accessibilityRole="header"
        style={[type.section, { color: colors.ink }]}
      >
        {title}
      </Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}>
          <Text style={[type.small, { color: colors.inkSecondary }]}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* Chips and segmented control */

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        height: 38,
        paddingHorizontal: space.lg,
        borderRadius: 19,
        justifyContent: 'center',
        backgroundColor: selected ? colors.action : colors.surface,
        borderWidth: 1,
        borderColor: selected ? colors.action : colors.border,
      }}
    >
      <Text
        style={[type.label, { color: selected ? colors.onAction : colors.ink }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: 4,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              height: 38,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? colors.action : 'transparent',
            }}
          >
            <Text
              style={[
                type.label,
                { color: selected ? colors.onAction : colors.inkSecondary },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressBar({
  ratio,
  color,
  track,
  height = 10,
}: {
  ratio: number;
  color: string;
  track: string;
  height?: number;
}) {
  const width = `${Math.max(0, Math.min(1, ratio)) * 100}%` as const;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: track,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width,
          height: '100%',
          borderRadius: height / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/* Category tile: colored rounded square with the category icon. */

export function CategoryTile({
  color,
  icon,
  size = 44,
}: {
  color: string;
  icon: string;
  size?: number;
}) {
  const name: IconName = isIconName(icon) ? icon : 'tag';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={size * 0.45} color={pastelInk} />
    </View>
  );
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
      }}
    />
  );
}

/* Screen scaffold: safe areas, pull to refresh and room for the tab bar. */

export function Screen({
  children,
  refreshing,
  onRefresh,
  withTabBar = true,
  contentStyle,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  withTabBar?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={[
        {
          paddingTop: insets.top + space.xl,
          paddingHorizontal: space.xl,
          paddingBottom: insets.bottom + (withTabBar ? 120 : 40),
          gap: space.xl,
        },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
            tintColor={colors.ink}
            colors={[colors.ink]}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

export function ScreenHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
      }}
    >
      {onBack ? (
        <IconButton icon="back" label="Voltar" onPress={onBack} />
      ) : null}
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[
          onBack ? { ...type.section, fontSize: 18 } : type.screenTitle,
          { color: colors.ink, flex: 1, textAlign: onBack ? 'center' : 'left' },
        ]}
      >
        {title}
      </Text>
      {right ?? (onBack ? <View style={{ width: touch }} /> : null)}
    </View>
  );
}

export function EmptyState({
  title,
  message,
  action,
  onAction,
}: {
  title: string;
  message: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <Card style={{ alignItems: 'center', gap: space.sm, paddingVertical: 28 }}>
      <Text
        style={[type.bodyStrong, { color: colors.ink, textAlign: 'center' }]}
      >
        {title}
      </Text>
      <Text
        style={[
          type.small,
          { color: colors.inkSecondary, textAlign: 'center' },
        ]}
      >
        {message}
      </Text>
      {action ? (
        <Button
          label={action}
          onPress={onAction}
          style={{ marginTop: space.sm }}
        />
      ) : null}
    </Card>
  );
}

/* Inputs */

export const TextField = forwardRef<
  TextInput,
  TextInputProps & { label: string; error?: string | null }
>(function TextField({ label, error, style, ...props }, ref) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.small, { color: colors.inkSecondary }]}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={colors.inkSecondary}
        style={[
          {
            minHeight: 50,
            borderRadius: radii.tile,
            borderWidth: 1,
            borderColor: error ? colors.danger : colors.border,
            backgroundColor: colors.surface,
            paddingHorizontal: space.lg,
            color: colors.ink,
            fontFamily: fonts.medium,
            fontSize: 16,
          },
          style,
        ]}
        {...props}
      />
      {error ? (
        <Text
          accessibilityRole="alert"
          style={[type.caption, { color: colors.danger }]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
});

/* Bottom sheet */

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        accessibilityLabel="Fechar"
        onPress={onClose}
        style={{ flex: 1, backgroundColor: colors.overlay }}
      />
      <View
        style={{
          backgroundColor: colors.canvas,
          borderTopLeftRadius: radii.hero,
          borderTopRightRadius: radii.hero,
          padding: space.xl,
          paddingBottom: insets.bottom + space.xl,
          gap: space.lg,
          maxHeight: '85%',
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
        >
          <Text
            accessibilityRole="header"
            style={[type.section, { color: colors.ink, flex: 1 }]}
          >
            {title}
          </Text>
          <IconButton icon="close" label="Fechar" onPress={onClose} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: space.lg }}
        >
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/* "Olhinho": shows or hides every amount in the app. */

export function HideValuesButton({
  color,
  size = 20,
}: {
  color: string;
  size?: number;
}) {
  const { hidden, toggle } = usePrivacy();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hidden ? 'Mostrar valores' : 'Ocultar valores'}
      onPress={toggle}
      hitSlop={12}
      style={({ pressed }) => ({ padding: 4, opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={hidden ? 'eyeOff' : 'eye'} size={size} color={color} />
    </Pressable>
  );
}
