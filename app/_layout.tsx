import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { PrivacyProvider } from '../src/design-system/privacy';
import { ThemeProvider, useTheme } from '../src/design-system/theme';
import { AuthProvider, useAuth } from '../src/features/auth/AuthProvider';
import { LockProvider, useLock } from '../src/features/lock/LockProvider';
import { UnlockScreen } from '../src/features/lock/UnlockScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 250, fade: true });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  if (fontError) throw fontError;
  if (!fontsLoaded) return null;
  return (
    <ThemeProvider>
      <PrivacyProvider>
        <AuthProvider>
          <LockProvider>
            <RootStack />
          </LockProvider>
        </AuthProvider>
      </PrivacyProvider>
    </ThemeProvider>
  );
}

function RootStack() {
  const { status, user } = useAuth();
  const { colors, scheme } = useTheme();
  const { locked } = useLock();
  const resolved = status !== 'loading';
  const signedIn = status === 'signed-in';

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.canvas).catch(() => {});
  }, [colors.canvas]);

  useEffect(() => {
    if (resolved) void SplashScreen.hideAsync().catch(() => {});
  }, [resolved]);

  if (!resolved) return null;
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
      {signedIn && locked ? (
        <UnlockScreen firstName={user?.firstName ?? ''} />
      ) : null}
    </>
  );
}
