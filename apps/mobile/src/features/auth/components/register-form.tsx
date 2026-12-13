import { ErrorCode, type RegisterInput, registerSchema } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { openLegal } from '@/features/legal/legal-link';
import { PasswordMeter } from './password-meter';
import { useForm } from '@/lib/use-form';
import { AppText, Banner, Button, Checkbox, spacing, TextField } from '@/ui';
import { Trans, useTranslation } from 'react-i18next';
import { errorMessage } from '@/lib/http/api-error';

export interface RegisterFormProps {
  onSubmit: (values: RegisterInput) => Promise<void>;
  /** Under the button, e.g. the link to log in. */
  footer?: ReactNode;
}

/** Sign-up: username, email, password and privacy policy acceptance. */
export function RegisterForm({ onSubmit, footer }: RegisterFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    schema: registerSchema,
    initialValues: {
      username: '',
      email: '',
      password: '',
      acceptTerms: false,
    },
    onSubmit,
    // A taken username or email is shown under its own field.
    fieldErrorsFromServer: (error) =>
      error.code === ErrorCode.USERNAME_TAKEN
        ? { username: errorMessage(error) }
        : error.code === ErrorCode.EMAIL_TAKEN
          ? { email: errorMessage(error) }
          : null,
  });

  return (
    <View style={styles.form}>
      <TextField
        label={t('auth.fields.username')}
        icon="person-outline"
        value={form.values.username}
        onChangeText={form.setField('username')}
        error={form.errors.username}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
      />
      <TextField
        label={t('auth.fields.email')}
        icon="mail-outline"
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
        label={t('auth.fields.password')}
        icon="lock-closed-outline"
        value={form.values.password}
        onChangeText={form.setField('password')}
        // The meter below shows the error, in place of its hint.
        invalid={!!form.errors.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <PasswordMeter
        password={form.values.password}
        userInputs={[form.values.username, form.values.email]}
        error={form.errors.password}
      />
      <Checkbox
        label={
          <Trans
            i18nKey="auth.register.agree"
            components={{
              terms: (
                <AppText
                  tone="primary"
                  accessibilityRole="link"
                  onPress={openLegal}
                  style={styles.link}
                />
              ),
            }}
          />
        }
        accessibilityLabel={t('auth.register.agreeLabel')}
        checked={form.values.acceptTerms}
        onChange={form.setField('acceptTerms')}
        error={form.errors.acceptTerms}
      />
      {form.formError ? (
        <Banner tone="danger" message={form.formError} />
      ) : null}

      <View style={styles.spacer} />
      <Button
        title={t('auth.register.submit')}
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
  // Pushes the button to the bottom when there's room.
  spacer: { flexGrow: 1, minHeight: spacing.lg },
  link: { fontWeight: '600' },
});
