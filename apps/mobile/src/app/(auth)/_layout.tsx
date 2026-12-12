import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="verify-email" options={{ animation: 'default' }} />
      <Stack.Screen name="forgot-password" options={{ animation: 'default' }} />
      <Stack.Screen name="new-password" options={{ animation: 'default' }} />
    </Stack>
  );
}
