import { useLocalSearchParams } from 'expo-router';
import {
  type CodePurpose,
  VerifyEmailScreen,
} from '@/features/auth/verify-email-screen';

export default function VerifyEmailRoute() {
  const { email, resendAfter, purpose } = useLocalSearchParams<{
    email: string;
    resendAfter?: string;
    purpose?: CodePurpose;
  }>();
  return (
    <VerifyEmailScreen
      email={email ?? ''}
      resendAfterSeconds={Number(resendAfter) || 0}
      purpose={purpose === 'reset' ? 'reset' : 'verify'}
    />
  );
}
