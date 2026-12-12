import { forgotPasswordSchema, VERIFICATION_CODE_LENGTH } from '@manhunt/types';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useForm } from '@/lib/use-form';
import { Banner, Button, Screen, spacing, TextField } from '@/ui';
import { authApi } from './auth.api';
import { AuthStepHeader } from './components/auth-step-header';

/**
 * Forgot password, step 1: the email to send the reset code to. Next comes
 * the code (the same screen as after signing up), then the new password.
 */
export function ForgotPasswordScreen({
  initialEmail = '',
}: {
  /** What was typed on the login screen, when it was an email. */
  initialEmail?: string;
}) {
  const router = useRouter();
  const form = useForm({
    schema: forgotPasswordSchema,
    initialValues: { email: initialEmail },
    onSubmit: async (values) => {
      // The answer is the same whether or not there's an account with it.
      const pending = await authApi.forgotPassword(values);
      router.push({
        pathname: '/verify-email',
        params: {
          email: pending.email,
          resendAfter: String(pending.resendAfterSeconds),
          purpose: 'reset',
        },
      });
    },
  });

  const back = () =>
    router.canGoBack() ? router.back() : router.replace('/login');

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      footer={
        <Button
          title="Send code"
          large
          onPress={form.submit}
          loading={form.submitting}
        />
      }
    >
      <AuthStepHeader
        icon="key-outline"
        title={['Reset your', 'password']}
        onBack={back}
        subtitle={`Enter the email you signed up with and we'll send you a ${VERIFICATION_CODE_LENGTH}-digit code.`}
      />

      <View style={styles.form}>
        <TextField
          label="Email"
          icon="mail-outline"
          value={form.values.email}
          onChangeText={form.setField('email')}
          error={form.errors.email}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          autoFocus={!initialEmail}
          returnKeyType="send"
          onSubmitEditing={form.submit}
        />
        {form.formError ? (
          <Banner tone="danger" message={form.formError} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, marginTop: spacing.lg },
});
