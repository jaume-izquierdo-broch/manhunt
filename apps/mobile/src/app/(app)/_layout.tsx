import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { offerLocation } from '@/features/location/location-access.store';
import { useRealtimeConnection } from '@/features/realtime/use-realtime-connection';
import { useTranslation } from 'react-i18next';

export default function AppLayout() {
  const { t } = useTranslation();
  useRealtimeConnection();

  useEffect(() => {
    void offerLocation();
  }, []);

  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      {/* The home draws its own header, with the logo. */}
      <Stack.Screen
        name="index"
        options={{ title: 'Manhunt', headerShown: false }}
      />
      <Stack.Screen
        name="join"
        options={{ title: t('join.title'), headerShown: false }}
      />
      {/* The match brings its own exits (leave, close, back to home). */}
      <Stack.Screen
        name="match/[id]"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="settings"
        options={{ title: t('settings.title'), headerShown: false }}
      />
      <Stack.Screen
        name="rules"
        options={{ title: t('rules.title'), headerShown: false }}
      />
    </Stack>
  );
}
