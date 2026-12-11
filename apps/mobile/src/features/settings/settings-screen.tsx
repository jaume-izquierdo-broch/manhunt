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

const version = Constants.expoConfig?.version;
const APP_VERSION = version ? `v${version}` : '—';

const memberSince = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

export function SettingsScreen() {
  const { user } = useCurrentUser();
  const logOut = useSession((s) => s.logOut);
  const router = useRouter();
  const c = useThemeColors();

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      footer={
        <Button
          title="Log out"
          icon="log-out-outline"
          variant="danger"
          onPress={() => void logOut()}
          style={styles.logOut}
        />
      }
    >
      <PageHeader title="Settings" onBack={() => router.back()} />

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
            Hunter since {memberSince(user.createdAt)}
          </AppText>
        </View>
      </View>

      <ListSection title="Account">
        <ListRow label="Username" value={user.username} icon="person-outline" />
        <ListRow label="Email" value={user.email} icon="mail-outline" />
      </ListSection>

      <ListSection title="About">
        <ListRow
          label="Privacy policy and terms"
          icon="shield-checkmark-outline"
          accessibilityRole="link"
          onPress={openLegal}
        />
        <ListRow
          label="Version"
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
