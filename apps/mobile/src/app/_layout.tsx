import {
  BarlowCondensed_700Bold,
  useFonts,
} from '@expo-google-fonts/barlow-condensed';
import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useSession } from '@/features/auth/session.store';
// Defines the background location task: it must exist before the OS runs it.
import '@/features/match/background-location';
import { queryClient } from '@/lib/query-client';
import { colors } from '@/ui';

void SplashScreen.preventAutoHideAsync();

/** Headers and screen backgrounds in the app's colors. */
const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.border,
    notification: colors.primary,
  },
};

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="light" />
        <RootNavigator />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const status = useSession((s) => s.status);
  // On error the text falls back to the system font: not worth blocking the app.
  const [fontsLoaded, fontError] = useFonts({ BarlowCondensed_700Bold });
  const ready = status !== 'loading' && (fontsLoaded || fontError !== null);

  useEffect(() => {
    void useSession.getState().restore();
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === 'signedIn'} redirectTo="/login">
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Screen
        name="privacy"
        options={{
          headerShown: true,
          title: 'Privacy and terms',
          presentation: 'modal',
        }}
      />
    </Stack>
  );
}
