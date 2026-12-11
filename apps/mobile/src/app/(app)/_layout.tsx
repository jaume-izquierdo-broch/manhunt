import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { offerLocation } from '@/features/location/location-access.store';
import { useRealtimeConnection } from '@/features/realtime/use-realtime-connection';

export default function AppLayout() {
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
        options={{ title: 'Join a match', headerShown: false }}
      />
      {/* The match brings its own exits (leave, close, back to home). */}
      <Stack.Screen
        name="match/[id]"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="settings"
        options={{ title: 'Settings', headerShown: false }}
      />
      <Stack.Screen
        name="rules"
        options={{ title: 'Rules', headerShown: false }}
      />
    </Stack>
  );
}
