import {
  checkPassword,
  ErrorCode,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_SCORE,
  weakPasswordMessage,
} from '@manhunt/types';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { ApiError } from '@/lib/http/api-error';
import { useForm } from '@/lib/use-form';
import { Banner, Button, Screen, spacing, TextField } from '@/ui';
import { authApi } from './auth.api';
import { AuthStepHeader } from './components/auth-step-header';
import { PasswordMeter } from './components/password-meter';
import { useTranslation } from 'react-i18next';

/**
 * The new password, with the sign-up rules (the server also counts the
 * username), typed twice so a typo doesn't lock the user out again.
 */
const newPasswordSchema = (email: string) =>
  z
    .object({
      password: z
        .string()
        .min(PASSWORD_MIN_LENGTH, 'tooShort')
        .max(PASSWORD_MAX_LENGTH, 'tooLong'),
      confirm: z.string(),
    })
    .superRefine(({ password, confirm }, ctx) => {
      const check = checkPassword(password, [email]);
      if (check.score < PASSWORD_MIN_SCORE) {
        ctx.addIssue({
          code: 'custom',
          path: ['password'],
          message: weakPasswordMessage(check),
        });
      }
      if (confirm !== password) {
        ctx.addIssue({
          code: 'custom',
          path: ['confirm'],
          message: 'passwordsDontMatch',
        });
      }
    });

/**
 * Forgot password, last step: the new password. Saving it logs out any device
 * still logged in, and the user logs in again with it.
 */
export function NewPasswordScreen({
  email,
  resetToken,
}: {
  email: string;
  resetToken: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  // The reset took too long (or was used): it has to start again.
  const [expired, setExpired] = useState(false);
  const form = useForm({
    schema: newPasswordSchema(email),
    initialValues: { password: '', confirm: '' },
    onSubmit: async ({ password }) => {
      try {
        await authApi.resetPassword({ resetToken, password });
      } catch (e) {
        if (e instanceof ApiError && e.code === ErrorCode.RESET_TOKEN_EXPIRED) {
          setExpired(true);
        }
        throw e;
      }
      router.dismissTo('/login');
      Alert.alert(
        t('auth.newPassword.updatedTitle'),
        t('auth.newPassword.updatedMessage'),
      );
    },
  });

  const startOver = () => router.replace('/forgot-password');

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      footer={
        <Button
          title={t('auth.newPassword.submit')}
          large
          onPress={form.submit}
          loading={form.submitting}
        />
      }
    >
      <AuthStepHeader
        icon="shield-checkmark-outline"
        title={[t('auth.newPassword.title1'), t('auth.newPassword.title2')]}
        subtitle={t('auth.newPassword.subtitle')}
      />

      <View style={styles.form}>
        <View style={styles.password}>
          <TextField
            label={t('auth.newPassword.password')}
            icon="lock-closed-outline"
            value={form.values.password}
            onChangeText={form.setField('password')}
            // The meter below shows the error, in place of its hint.
            invalid={!!form.errors.password}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            autoFocus
          />
          <PasswordMeter
            password={form.values.password}
            userInputs={['', email]}
            error={form.errors.password}
          />
        </View>
        <TextField
          label={t('auth.newPassword.confirm')}
          icon="lock-closed-outline"
          value={form.values.confirm}
          onChangeText={form.setField('confirm')}
          error={form.errors.confirm}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={form.submit}
        />
        {form.formError ? (
          <Banner tone="danger" message={form.formError} />
        ) : null}
        {expired ? (
          <Button
            title={t('auth.newPassword.askNewCode')}
            variant="secondary"
            onPress={startOver}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, marginTop: spacing.lg },
  // The meter sits under its field (as on sign-up).
  password: { gap: spacing.lg },
});
