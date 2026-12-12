import type { VerificationPending } from '@manhunt/types';
import { Link, useRouter } from 'expo-router';
import {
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
import {
  AppText,
  HEADER_SIZE,
  HeaderButton,
  fonts,
  spacing,
  useThemeColors,
} from '@/ui';
import { AuthRadar, type AuthRadarProps } from './components/auth-radar';
import { LoginForm } from './components/login-form';
import { RegisterForm } from './components/register-form';
import { pendingVerification } from '@/lib/http/api-error';
import { useSession } from './session.store';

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

const COPY = {
  login: {
    headline: ['Hunt or be', 'hunted'],
    subtitle: 'Log in to jump back into the chase.',
    switchText: 'New here?',
    switchLink: 'Create account',
    switchHref: '/register',
  },
  register: {
    headline: ['Join the', 'hunt'],
    subtitle: 'Pick a name other players will see.',
    switchText: 'Already have an account?',
    switchLink: 'Log in',
    switchHref: '/login',
  },
} as const;

/** Where the radar sits behind each screen (the center's top is below the status bar). */
const RADAR: Record<AuthMode, Omit<AuthRadarProps, 'centerY'> & { y: number }> =
  {
    login: {
      centerX: 0.67,
      y: 150,
      ringStep: 57,
      runners: [
        { x: -62, y: -72 },
        { x: -174, y: 43 },
        { x: 42, y: 36 },
      ],
    },
    register: {
      centerX: 0.82,
      y: 50,
      ringStep: 47,
      runners: [
        { x: -78, y: -26 },
        { x: 26, y: 120 },
      ],
    },
  };

/**
 * Login and sign-up: a radar behind a big headline, the form, and the button
 * at the bottom with the link to the other screen.
 */
export function AuthScreen({ mode }: { mode: AuthMode }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const logIn = useSession((s) => s.logIn);
  const register = useSession((s) => s.register);
  const copy = COPY[mode];
  const { y, ...radar } = RADAR[mode];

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
            {mode === 'login' ? (
              <View style={styles.brand}>
                <Image
                  source={require('@/assets/images/logo.png')}
                  style={styles.logo}
                  accessible={false}
                />
                <AppText style={styles.brandName}>MANHUNT</AppText>
              </View>
            ) : (
              <View style={styles.back}>
                <HeaderButton
                  icon="arrow-back"
                  label="Back"
                  onPress={() => router.replace('/login')}
                />
              </View>
            )}

            <View
              style={[
                styles.intro,
                mode === 'login' ? styles.introLogin : styles.introRegister,
              ]}
            >
              <View accessible accessibilityRole="header">
                <AppText variant="display">
                  {copy.headline[0].toUpperCase()}
                </AppText>
                <AppText variant="display" tone="primary">
                  {copy.headline[1].toUpperCase()}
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
  back: { flexDirection: 'row' },
  intro: { gap: spacing.md, marginBottom: spacing.xl },
  // Room for the radar above the headline.
  introLogin: { marginTop: 190 },
  introRegister: { marginTop: spacing.xl },
  subtitle: { fontSize: 17, lineHeight: 24 },
  bold: { fontWeight: '700' },
});
