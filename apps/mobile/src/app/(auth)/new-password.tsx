import { useLocalSearchParams } from 'expo-router';
import { NewPasswordScreen } from '@/features/auth/new-password-screen';

export default function NewPasswordRoute() {
  const { email, resetToken } = useLocalSearchParams<{
    email: string;
    resetToken: string;
  }>();
  return (
    <NewPasswordScreen email={email ?? ''} resetToken={resetToken ?? ''} />
  );
}
