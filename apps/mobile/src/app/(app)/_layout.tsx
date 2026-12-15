import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { offerLocation } from '@/features/location/location-access.store';
import { useRealtimeConnection } from '@/features/realtime/use-realtime-connection';

export default function AppLayout() {
  useRealtimeConnection();

  useEffect(() => {
    void offerLocation();
  }, []);

  // Every screen draws its own header.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="join" />
      {/* The match brings its own exits (leave, close, back to home). */}
      <Stack.Screen name="match/[id]" options={{ gestureEnabled: false }} />
      <Stack.Screen name="settings" />
      <Stack.Screen name="rules" />
    </Stack>
  );
}
