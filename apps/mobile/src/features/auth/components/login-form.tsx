import { type LoginInput, loginSchema } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm } from '@/lib/use-form';
import { Banner, Button, spacing, TextField } from '@/ui';

export interface LoginFormProps {
  onSubmit: (values: LoginInput) => Promise<void>;
  /** Under the button, e.g. the link to sign up. */
  footer?: ReactNode;
}

/** Log in with a username or an email. The button sits at the bottom. */
export function LoginForm({ onSubmit, footer }: LoginFormProps) {
  const form = useForm({
    schema: loginSchema,
    initialValues: { identifier: '', password: '' },
    onSubmit,
  });

  return (
    <View style={styles.form}>
      <TextField
        label="Email or username"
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
        label="Password"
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
      {form.formError ? (
        <Banner tone="danger" message={form.formError} />
      ) : null}

      <View style={styles.spacer} />
      <Button
        title="Log in"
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
});
