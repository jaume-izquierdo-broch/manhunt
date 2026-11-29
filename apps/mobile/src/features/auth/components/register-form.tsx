import { ErrorCode, type RegisterInput, registerSchema } from '@manhunt/types';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { z } from 'zod';
import { useForm } from '@/lib/use-form';
import { AppText, Banner, Button, Checkbox, spacing, TextField } from '@/ui';

/** The API body plus the password typed twice, which never leaves the app. */
const registerFormSchema = registerSchema
  .extend({ confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
    // Checked as soon as both are typed, even while another field is wrong,
    // so every error shows at once.
    when: ({ value }) => {
      const v = value as { password?: unknown; confirmPassword?: unknown };
      return (
        typeof v.password === 'string' && typeof v.confirmPassword === 'string'
      );
    },
  });

export interface RegisterFormProps {
  /** Receives the API body (without the password confirmation). */
  onSubmit: (values: RegisterInput) => Promise<void>;
}

/** Sign-up: username, email, password twice, and privacy policy acceptance. */
export function RegisterForm({ onSubmit }: RegisterFormProps) {
  const router = useRouter();
  const form = useForm({
    schema: registerFormSchema,
    initialValues: {
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
    onSubmit: ({ confirmPassword: _confirm, ...input }) => onSubmit(input),
    // A taken username or email is shown under its own field.
    fieldErrorsFromServer: (error) =>
      error.code === ErrorCode.USERNAME_TAKEN
        ? { username: error.message }
        : error.code === ErrorCode.EMAIL_TAKEN
          ? { email: error.message }
          : null,
  });

  return (
    <View style={{ gap: spacing.lg }}>
      <TextField
        label="Username"
        value={form.values.username}
        onChangeText={form.setField('username')}
        error={form.errors.username}
        placeholder="What other players will see"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
      />
      <TextField
        label="Email"
        value={form.values.email}
        onChangeText={form.setField('email')}
        error={form.errors.email}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
      />
      <TextField
        label="Password"
        value={form.values.password}
        onChangeText={form.setField('password')}
        error={form.errors.password}
        placeholder="At least 8 characters"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Confirm password"
        value={form.values.confirmPassword}
        onChangeText={form.setField('confirmPassword')}
        error={form.errors.confirmPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />

      <Checkbox
        label={
          <>
            I accept the{' '}
            <AppText
              variant="caption"
              tone="primary"
              accessibilityRole="link"
              onPress={() => router.push('/privacy')}
            >
              privacy policy and terms of use
            </AppText>
          </>
        }
        accessibilityLabel="I accept the privacy policy and terms of use"
        checked={form.values.acceptTerms}
        onChange={form.setField('acceptTerms')}
        error={form.errors.acceptTerms}
      />

      {form.formError ? (
        <Banner tone="danger" message={form.formError} />
      ) : null}
      <Button
        title="Create account"
        onPress={form.submit}
        loading={form.submitting}
      />
    </View>
  );
}
