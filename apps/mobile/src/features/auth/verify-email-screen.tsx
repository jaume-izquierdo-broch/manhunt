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
import {
  AppText,
  Button,
  HeaderButton,
  Icon,
  Screen,
  radius,
  spacing,
  useThemeColors,
} from '@/ui';
import { CodeCells } from '@/features/lobby/components/code-cells';
import { authApi } from './auth.api';
import { useSession } from './session.store';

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
 * After signing up: the user types the 6-digit code sent to their email. The
 * right code starts the session (and the app opens on its own).
 */
export function VerifyEmailScreen({
  email,
  resendAfterSeconds,
}: {
  email: string;
  resendAfterSeconds: number;
}) {
  const c = useThemeColors();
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
      setError(`Enter the ${VERIFICATION_CODE_LENGTH} digits`);
      return;
    }
    setVerifying(true);
    setError(null);
    setNotice(null);
    try {
      // Signed in from here: the app's screens replace this one.
      await verifyEmail({ email, code: value });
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
      const pending = await authApi.resendCode({ email });
      countdown.restart(pending.resendAfterSeconds);
      setCode('');
      setNotice('We sent you a new code.');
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
          title="Verify"
          large
          onPress={() => void submit()}
          loading={verifying}
        />
      }
    >
      <View style={styles.back}>
        <HeaderButton icon="arrow-back" label="Back" onPress={back} />
      </View>

      <View
        style={[
          styles.badge,
          { backgroundColor: `${c.primary}1A`, borderColor: `${c.primary}40` },
        ]}
      >
        <Icon name="mail-outline" size={30} color="primary" />
      </View>

      <View style={styles.intro}>
        <View accessible accessibilityRole="header">
          <AppText variant="display">CHECK YOUR</AppText>
          <AppText variant="display" tone="primary">
            EMAIL
          </AppText>
        </View>
        <AppText tone="muted" style={styles.subtitle}>
          We sent a {VERIFICATION_CODE_LENGTH}-digit code to{' '}
          <AppText style={styles.strong}>{maskEmail(email)}</AppText>. It
          expires in 10 minutes.
        </AppText>
      </View>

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
          accessibilityLabel="Verification code"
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
            Resend code in{' '}
            <AppText style={styles.strong}>{clock(resendIn)}</AppText>
          </AppText>
        ) : (
          <AppText tone="muted" style={styles.resend}>
            Didn&apos;t get it?{' '}
            <AppText
              tone="primary"
              accessibilityRole="button"
              onPress={resending ? undefined : () => void resend()}
              style={styles.strong}
            >
              {resending ? 'Sending…' : 'Resend code'}
            </AppText>
          </AppText>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', marginTop: spacing.lg },
  badge: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xxl + spacing.md,
  },
  intro: { gap: spacing.md, marginTop: spacing.xl, marginBottom: spacing.sm },
  subtitle: { fontSize: 17, lineHeight: 24 },
  strong: { fontWeight: '700' },
  input: { ...StyleSheet.absoluteFill, opacity: 0, color: 'transparent' },
  status: { gap: spacing.sm, paddingHorizontal: spacing.xs },
  resend: { fontSize: 15 },
});
