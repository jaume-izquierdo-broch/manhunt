import { ErrorCode, VERIFICATION_CODE_LENGTH } from '@manhunt/types';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { ApiError, errorMessage } from '@/lib/http/api-error';
import { AppText, Button, Screen, spacing } from '@/ui';
import { CodeCells } from '@/features/lobby/components/code-cells';
import { authApi } from './auth.api';
import { AuthStepHeader } from './components/auth-step-header';
import { useSession } from './session.store';
import { Trans, useTranslation } from 'react-i18next';

/** `jaume@mail.com` → `j•••@mail.com`: enough to recognize it on a shared screen. */
export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at < 1) return email;
  return `${email[0]}•••${email.slice(at)}`;
}

/** `42` → `0:42`. */
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * Seconds left on a countdown, ticking every second, and `restart` to start
 * it again.
 */
function useCountdown(initialSeconds: number) {
  const [now, setNow] = useState(Date.now);
  const [until, setUntil] = useState(() => now + initialSeconds * 1000);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const restart = (seconds: number) => {
    const start = Date.now();
    setNow(start);
    setUntil(start + seconds * 1000);
  };
  return {
    seconds: Math.max(0, Math.ceil((until - now) / 1000)),
    restart,
  };
}

/**
 * What the code is for: `verify` after signing up (the right code starts the
 * session, and the app opens on its own), `reset` for a forgotten password
 * (the right code leads to choosing the new one).
 */
export type CodePurpose = 'verify' | 'reset';

/** The user types the 6-digit code sent to their email. */
export function VerifyEmailScreen({
  email,
  resendAfterSeconds,
  purpose = 'verify',
}: {
  email: string;
  resendAfterSeconds: number;
  purpose?: CodePurpose;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const verifyEmail = useSession((s) => s.verifyEmail);
  const input = useRef<TextInputInstance>(null);

  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const countdown = useCountdown(resendAfterSeconds);
  const resendIn = countdown.seconds;

  const submit = async (value = code) => {
    if (verifying) return;
    if (value.length !== VERIFICATION_CODE_LENGTH) {
      setError(t('validation.enterCode'));
      return;
    }
    setVerifying(true);
    setError(null);
    setNotice(null);
    try {
      if (purpose === 'verify') {
        // Signed in from here: the app's screens replace this one.
        await verifyEmail({ email, code: value });
      } else {
        const { resetToken } = await authApi.verifyResetCode({
          email,
          code: value,
        });
        // Replaced: going back from the new password skips the used code.
        router.replace({
          pathname: '/new-password',
          params: { email, resetToken },
        });
      }
    } catch (e) {
      setVerifying(false);
      setError(errorMessage(e));
      // A wrong or expired code is typed again from the start.
      if (
        e instanceof ApiError &&
        (e.code === ErrorCode.WRONG_VERIFICATION_CODE ||
          e.code === ErrorCode.VERIFICATION_CODE_EXPIRED)
      ) {
        setCode('');
        input.current?.focus();
      }
    }
  };

  const changeCode = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, VERIFICATION_CODE_LENGTH);
    setCode(digits);
    setError(null);
    // The last digit sends it: no need to reach for the button.
    if (digits.length === VERIFICATION_CODE_LENGTH) void submit(digits);
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    try {
      const pending =
        purpose === 'verify'
          ? await authApi.resendCode({ email })
          : await authApi.forgotPassword({ email });
      countdown.restart(pending.resendAfterSeconds);
      setCode('');
      setNotice(t('auth.verify.newCodeSent'));
      input.current?.focus();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setResending(false);
    }
  };

  const back = () =>
    router.canGoBack() ? router.back() : router.replace('/login');

  const active =
    focused && code.length < VERIFICATION_CODE_LENGTH ? code.length : undefined;

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      footer={
        <Button
          title={t('auth.verify.submit')}
          large
          onPress={() => void submit()}
          loading={verifying}
        />
      }
    >
      <AuthStepHeader
        icon="mail-outline"
        title={[t('auth.verify.title1'), t('auth.verify.title2')]}
        onBack={back}
        subtitle={
          <Trans
            i18nKey="auth.verify.subtitle"
            values={{
              digits: VERIFICATION_CODE_LENGTH,
              email: maskEmail(email),
            }}
            components={{ strong: <AppText style={styles.strong} /> }}
          />
        }
      />

      <View>
        <CodeCells
          code={code}
          length={VERIFICATION_CODE_LENGTH}
          active={active}
          invalid={!!error}
        />
        {/* Invisible, on top of the boxes: tapping them types here. */}
        <TextInput
          ref={input}
          value={code}
          onChangeText={changeCode}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={t('auth.verify.codeLabel')}
          keyboardType="number-pad"
          // Lets the keyboard offer the code from the email (iOS) or SMS-style autofill.
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={VERIFICATION_CODE_LENGTH}
          autoFocus
          caretHidden
          contextMenuHidden
          style={styles.input}
        />
      </View>

      <View style={styles.status}>
        {error ? (
          <AppText variant="caption" tone="danger">
            {error}
          </AppText>
        ) : notice ? (
          <AppText variant="caption" tone="muted">
            {notice}
          </AppText>
        ) : null}

        {resendIn > 0 ? (
          <AppText tone="muted" style={styles.resend}>
            <Trans
              i18nKey="auth.verify.resendIn"
              values={{ time: clock(resendIn) }}
              components={{ strong: <AppText style={styles.strong} /> }}
            />
          </AppText>
        ) : (
          <AppText tone="muted" style={styles.resend}>
            {t('auth.verify.didntGetIt')}{' '}
            <AppText
              tone="primary"
              accessibilityRole="button"
              onPress={resending ? undefined : () => void resend()}
              style={styles.strong}
            >
              {resending ? t('auth.verify.sending') : t('auth.verify.resend')}
            </AppText>
          </AppText>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  strong: { fontWeight: '700' },
  input: { ...StyleSheet.absoluteFill, opacity: 0, color: 'transparent' },
  status: { gap: spacing.sm, paddingHorizontal: spacing.xs },
  resend: { fontSize: 15 },
});
