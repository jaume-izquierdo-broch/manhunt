import type { VerificationPending } from '@manhunt/types';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { AppText, HEADER_SIZE, fonts, spacing, useThemeColors } from '@/ui';
import { AuthRadar, type AuthRadarProps } from './components/auth-radar';
import { LoginForm } from './components/login-form';
import { RegisterForm } from './components/register-form';
import { pendingVerification } from '@/lib/http/api-error';
import { useSession } from './session.store';
import { useTranslation } from 'react-i18next';

export type AuthMode = 'login' | 'register';

type Router = ReturnType<typeof useRouter>;

/** To the screen where the user types the code sent to their email. */
function goToVerify(router: Router, pending: VerificationPending) {
  router.push({
    pathname: '/verify-email',
    params: {
      email: pending.email,
      resendAfter: String(pending.resendAfterSeconds),
    },
  });
}

/** Where the line under the button goes; the texts are under `auth.<mode>`. */
const SWITCH_HREF = { login: '/register', register: '/login' } as const;

/**
 * The radar behind both screens, in the same place: switching between them
 * only changes the form. Compact and up in the corner, so sign-up (one field
 * more) fits without scrolling. `y` is the center's top, below the status bar.
 */
const RADAR: Omit<AuthRadarProps, 'centerY'> & { y: number } = {
  centerX: 0.82,
  y: 50,
  ringStep: 47,
  runners: [
    { x: -78, y: -26 },
    { x: 26, y: 120 },
  ],
};

/**
 * Login and sign-up, built the same: a radar behind a big headline, the form,
 * and the button at the bottom with the link to the other screen.
 */
export function AuthScreen({ mode }: { mode: AuthMode }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const logIn = useSession((s) => s.logIn);
  const register = useSession((s) => s.register);
  const { t } = useTranslation();
  const copy = {
    headline: [t(`auth.${mode}.headline1`), t(`auth.${mode}.headline2`)],
    subtitle: t(`auth.${mode}.subtitle`),
    switchText: t(`auth.${mode}.switchText`),
    switchLink: t(`auth.${mode}.switchLink`),
    switchHref: SWITCH_HREF[mode],
  };
  const { y, ...radar } = RADAR;

  // Login and sign-up are side by side, not one inside the other: nothing is
  // under sign-up, so Android's back would close the app. It goes to login.
  useFocusEffect(
    useCallback(() => {
      if (mode !== 'register') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.replace('/login');
        return true;
      });
      return () => sub.remove();
    }, [mode, router]),
  );

  const switchLine = (
    <AppText tone="muted" center>
      {copy.switchText}{' '}
      <Link href={copy.switchHref} replace>
        <AppText tone="primary" style={styles.bold}>
          {copy.switchLink}
        </AppText>
      </Link>
    </AppText>
  );

  return (
    // The radar runs up behind the status bar, so only the bottom is inset here.
    <SafeAreaView
      edges={['bottom']}
      style={[styles.fill, { backgroundColor: c.background }]}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <AuthRadar {...radar} centerY={insets.top + y} />
          <View
            style={[styles.content, { paddingTop: insets.top + spacing.lg }]}
          >
            <View style={styles.brand}>
              <Image
                source={require('@/assets/images/logo.png')}
                style={styles.logo}
                accessible={false}
              />
              <AppText style={styles.brandName}>MANHUNT</AppText>
            </View>

            <View style={styles.intro}>
              <View accessible accessibilityRole="header">
                <AppText variant="display">
                  {copy.headline[0]?.toUpperCase()}
                </AppText>
                <AppText variant="display" tone="primary">
                  {copy.headline[1]?.toUpperCase()}
                </AppText>
              </View>
              <AppText tone="muted" style={styles.subtitle}>
                {copy.subtitle}
              </AppText>
            </View>

            {mode === 'login' ? (
              <LoginForm
                onSubmit={async (values) => {
                  try {
                    await logIn(values);
                  } catch (error) {
                    // Right password, email not verified yet: a new code went out.
                    const pending = pendingVerification(error);
                    if (!pending) throw error;
                    goToVerify(router, pending);
                  }
                }}
                onForgotPassword={(identifier) =>
                  router.push({
                    pathname: '/forgot-password',
                    // An email typed to log in is the one to reset.
                    params: identifier.includes('@')
                      ? { email: identifier.trim() }
                      : {},
                  })
                }
                footer={switchLine}
              />
            ) : (
              <RegisterForm
                onSubmit={async (values) =>
                  goToVerify(router, await register(values))
                }
                footer={switchLine}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logo: {
    width: HEADER_SIZE,
    height: HEADER_SIZE,
    borderRadius: HEADER_SIZE / 2,
  },
  brandName: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: 3,
  },
  intro: { gap: spacing.md, marginTop: spacing.xl, marginBottom: spacing.xl },
  subtitle: { fontSize: 17, lineHeight: 24 },
  bold: { fontWeight: '700' },
});
