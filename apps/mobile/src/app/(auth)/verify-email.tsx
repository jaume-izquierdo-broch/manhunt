import { useLocalSearchParams } from 'expo-router';
import { VerifyEmailScreen } from '@/features/auth/verify-email-screen';

export default function VerifyEmailRoute() {
  const { email, resendAfter } = useLocalSearchParams<{
    email: string;
    resendAfter?: string;
  }>();
  return (
    <VerifyEmailScreen
      email={email ?? ''}
      resendAfterSeconds={Number(resendAfter) || 0}
    />
  );
}
