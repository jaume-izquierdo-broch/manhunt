import { type LoginInput, loginSchema } from '@manhunt/types';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useForm } from '@/lib/use-form';
import { AppText, Banner, Button, spacing, TextField } from '@/ui';
import { useTranslation } from 'react-i18next';

export interface LoginFormProps {
  onSubmit: (values: LoginInput) => Promise<void>;
  /** "Forgot password?", with what's typed as the username or email. */
  onForgotPassword: (identifier: string) => void;
  /** Under the button, e.g. the link to sign up. */
  footer?: ReactNode;
}

/** Log in with a username or an email. The button sits at the bottom. */
export function LoginForm({
  onSubmit,
  onForgotPassword,
  footer,
}: LoginFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    schema: loginSchema,
    initialValues: { identifier: '', password: '' },
    onSubmit,
  });

  return (
    <View style={styles.form}>
      <TextField
        label={t('auth.fields.identifier')}
        icon="person-outline"
        value={form.values.identifier}
        onChangeText={form.setField('identifier')}
        error={form.errors.identifier}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
      />
      <TextField
        label={t('auth.fields.password')}
        icon="lock-closed-outline"
        value={form.values.password}
        onChangeText={form.setField('password')}
        error={form.errors.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={form.submit}
      />
      <Pressable
        accessibilityRole="link"
        hitSlop={8}
        onPress={() => onForgotPassword(form.values.identifier)}
        style={styles.forgot}
      >
        <AppText tone="primary" style={styles.forgotText}>
          {t('auth.login.forgotPassword')}
        </AppText>
      </Pressable>
      {form.formError ? (
        <Banner tone="danger" message={form.formError} />
      ) : null}

      <View style={styles.spacer} />
      <Button
        title={t('auth.login.submit')}
        large
        onPress={form.submit}
        loading={form.submitting}
      />
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { flexGrow: 1, gap: spacing.lg },
  // Right under the password, closer to it than the form's usual gap.
  forgot: { alignSelf: 'flex-end', marginTop: -spacing.sm },
  forgotText: { fontWeight: '600' },
  // Pushes the button to the bottom when there's room.
  spacer: { flexGrow: 1, minHeight: spacing.lg },
});
