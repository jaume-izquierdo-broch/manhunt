import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { openLegal } from '@/features/legal/legal-link';
import { StyleSheet, View } from 'react-native';
import { useCurrentUser, useSession } from '@/features/auth/session.store';
import {
  AppText,
  Avatar,
  Button,
  ListRow,
  ListSection,
  PageHeader,
  Screen,
  radius,
  spacing,
  useThemeColors,
} from '@/ui';
import type { Language } from '@manhunt/types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_NAMES } from '@/i18n';
import { useLanguage } from '@/i18n/language.store';
import { LanguageSheet } from './components/language-sheet';

const version = Constants.expoConfig?.version;
const APP_VERSION = version ? `v${version}` : '—';

const memberSince = (iso: string, language: string) =>
  new Date(iso).toLocaleDateString(language, {
    month: 'long',
    year: 'numeric',
  });

export function SettingsScreen() {
  const { user } = useCurrentUser();
  const logOut = useSession((s) => s.logOut);
  const router = useRouter();
  const c = useThemeColors();
  const { t } = useTranslation();
  const language = useLanguage((s) => s.language);
  const [picking, setPicking] = useState(false);

  const chooseLanguage = async (next: Language) => {
    await useLanguage.getState().choose(next);
    // The emails go out in it too.
    void useSession.getState().syncLanguage();
  };

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      footer={
        <Button
          title={t('settings.logOut')}
          icon="log-out-outline"
          variant="danger"
          onPress={() => void logOut()}
          style={styles.logOut}
        />
      }
    >
      <PageHeader title={t('settings.title')} onBack={() => router.back()} />

      <View
        style={[
          styles.profile,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={[styles.avatarRing, { borderColor: `${c.primary}80` }]}>
          <Avatar name={user.username} size={64} />
        </View>
        <View style={styles.profileText}>
          <AppText variant="subtitle" numberOfLines={1}>
            {user.username}
          </AppText>
          <AppText tone="muted">
            {t('settings.memberSince', {
              date: memberSince(user.createdAt, language),
            })}
          </AppText>
        </View>
      </View>

      <ListSection title={t('settings.account')}>
        <ListRow
          label={t('auth.fields.username')}
          value={user.username}
          icon="person-outline"
        />
        <ListRow
          label={t('auth.fields.email')}
          value={user.email}
          icon="mail-outline"
        />
      </ListSection>

      <ListSection title={t('settings.preferences')}>
        <ListRow
          label={t('settings.language')}
          value={LANGUAGE_NAMES[language]}
          icon="language-outline"
          onPress={() => setPicking(true)}
        />
      </ListSection>

      <ListSection title={t('settings.about')}>
        <ListRow
          label={t('settings.privacy')}
          icon="shield-checkmark-outline"
          accessibilityRole="link"
          onPress={openLegal}
        />
        <ListRow
          label={t('settings.version')}
          icon="information-circle-outline"
          accessory={
            <View style={[styles.pill, { backgroundColor: c.surfaceAlt }]}>
              <AppText variant="label" tone="muted">
                {APP_VERSION}
              </AppText>
            </View>
          }
        />
      </ListSection>

      {picking ? (
        <LanguageSheet
          current={language}
          onChoose={(next) => void chooseLanguage(next)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg + 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  avatarRing: { padding: 3, borderWidth: 2, borderRadius: radius.pill },
  profileText: { flex: 1, gap: 2 },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  logOut: { minHeight: 52, borderRadius: radius.lg },
});
