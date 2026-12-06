import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components';
import { Icon } from '../../design-system/Icon';
import { useColors } from '../../design-system/theme';
import { space, type } from '../../design-system/tokens';
import { Logo } from '../../design-system/Logo';
import { useLock } from './LockProvider';

/** Covers the app while it is locked and asks for the phone's lock. */
export function UnlockScreen({ firstName }: { firstName: string }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { unlock } = useLock();

  // Ask right away; the buttons are there if the user cancels.
  useEffect(() => {
    void unlock();
  }, [unlock]);

  return (
    <View
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: colors.canvas,
          paddingTop: insets.top + 72,
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: space.xxl,
          alignItems: 'center',
        },
      ]}
    >
      <Logo size={64} />
      <Text
        accessibilityRole="header"
        style={[
          type.screenTitle,
          { color: colors.ink, marginTop: space.xxl, textAlign: 'center' },
        ]}
      >
        {firstName ? `Olá de novo, ${firstName}` : 'Olá de novo'}
      </Text>
      <Text
        style={[
          type.body,
          {
            color: colors.inkSecondary,
            marginTop: space.sm,
            textAlign: 'center',
          },
        ]}
      >
        Toque no sensor para ver suas finanças.
      </Text>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Desbloquear com biometria"
          onPress={() => void unlock()}
          style={({ pressed }) => ({
            width: 132,
            height: 132,
            borderRadius: 66,
            backgroundColor: colors.lavender,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Icon
            name="fingerprint"
            size={56}
            color="#16171B"
            strokeWidth={1.8}
          />
        </Pressable>
      </View>
      <Button
        label="Usar PIN do celular"
        variant="outline"
        onPress={() => void unlock()}
        style={{ alignSelf: 'stretch' }}
      />
    </View>
  );
}
