import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  UserDto,
  VerificationPending,
  VerifyEmailInput,
} from '@manhunt/types';
import { Alert } from 'react-native';
import { create } from 'zustand';
import { currentLanguage, i18n } from '@/i18n';
import { configureApiAuth } from '@/lib/http/api-client';
import { queryClient } from '@/lib/query-client';
import { authApi } from './auth.api';
import { sessionStorage } from './session-storage';

interface SessionStore {
  status: 'loading' | 'signedIn' | 'signedOut';
  token: string | null;
  user: UserDto | null;

  restore: () => Promise<void>;
  logIn: (values: LoginInput) => Promise<void>;
  /** Creates the account; the session starts once the email is verified. */
  register: (
    values: Omit<RegisterInput, 'language'>,
  ) => Promise<VerificationPending>;
  verifyEmail: (values: VerifyEmailInput) => Promise<void>;
  logOut: () => Promise<void>;
  /** Tells the server the app's language, if the account has another: the emails use it. */
  syncLanguage: () => Promise<void>;
  expire: () => Promise<void>;
}

export const useSession = create<SessionStore>()((set, get) => {
  const start = async (auth: AuthResponse) => {
    await sessionStorage.save(auth);
    set({ status: 'signedIn', token: auth.accessToken, user: auth.user });
    void get().syncLanguage();
  };

  const clear = async () => {
    set({ status: 'signedOut', token: null, user: null });
    queryClient.clear();
    await sessionStorage.clear();
  };

  return {
    status: 'loading',
    token: null,
    user: null,

    restore: async () => {
      const stored = await sessionStorage.load();
      if (!stored) {
        set({ status: 'signedOut' });
        return;
      }
      set({ status: 'signedIn', token: stored.accessToken, user: stored.user });
      const user = await authApi.me().catch(() => null);
      if (user && get().token === stored.accessToken) {
        set({ user });
        void get().syncLanguage();
      }
    },

    logIn: async (values) => start(await authApi.login(values)),

    register: (values) =>
      authApi.register({ ...values, language: currentLanguage() }),

    verifyEmail: async (values) => start(await authApi.verifyEmail(values)),

    logOut: async () => {
      const { token } = get();
      if (token) void authApi.logout(token).catch(() => {});
      await clear();
    },

    syncLanguage: async () => {
      const { user, token } = get();
      const language = currentLanguage();
      if (!user || user.language === language) return;
      const updated = await authApi.updateMe({ language }).catch(() => null);
      // Still the same session: it may have ended meanwhile.
      if (updated && get().token === token) set({ user: updated });
    },

    expire: async () => {
      if (get().status !== 'signedIn') return;
      await clear();
      Alert.alert(
        i18n.t('auth.sessionEnded.title'),
        i18n.t('auth.sessionEnded.message'),
      );
    },
  };
});

configureApiAuth({
  getToken: () => useSession.getState().token,
  onUnauthorized: () => void useSession.getState().expire(),
});

/** The signed-in user and token. Only for screens inside the `(app)` routes. */
export function useCurrentUser(): { user: UserDto; token: string } {
  const user = useSession((s) => s.user);
  const token = useSession((s) => s.token);
  if (!user || !token) throw new Error('No user is signed in');
  return { user, token };
}
