import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '@/lib/http/api-error';
import { Banner, LoadingView, spacing, useThemeColors } from '@/ui';
import { HeroCard } from './components/hero-card';
import { HomeHeader } from './components/home-header';
import { HowItWorks } from './components/how-it-works';
import {
  goToMatch,
  handleMatchEntryError,
} from '@/features/match/match-navigation';
import { useCreateLobby } from '@/features/lobby/lobby.queries';
import { ensurePreciseLocation } from '@/features/location/location-access.store';
import {
  useCurrentMatch,
  useReadCurrentMatchId,
} from '@/features/match/match.queries';
import { useTranslation } from 'react-i18next';

/**
 * Home: the ways to start a match, plus the rules. A user with an open match
 * (lobby or live) never stays here: they're sent straight back to it, so the
 * only way out of a match is leaving the lobby or the match ending.
 */
export function HomeScreen() {
  const router = useRouter();
  const c = useThemeColors();
  const { t } = useTranslation();
  const current = useCurrentMatch();
  const openMatchId = current.data?.id;
  const create = useCreateLobby();

  const createLobby = async () => {
    if (!(await ensurePreciseLocation())) return;
    try {
      const match = await create.mutateAsync();
      goToMatch(router, match.id);
    } catch (error) {
      const message = handleMatchEntryError(router, error);
      if (message) Alert.alert(t('home.createFailed'), message);
    }
  };

  const { refetch } = current;
  const readOpenMatchId = useReadCurrentMatchId();
  useFocusEffect(
    useCallback(() => {
      // Checked against the cache too: right after leaving a match this runs
      // before the screen re-renders, with the old `openMatchId`.
      const id = openMatchId && readOpenMatchId();
      if (id) goToMatch(router, id);
      else void refetch();
    }, [openMatchId, readOpenMatchId, refetch, router]),
  );

  // Still finding out, or on the way to the open match.
  if (current.isPending || openMatchId) {
    return <LoadingView message={t('common.loading')} />;
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.fill, { backgroundColor: c.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={current.isRefetching}
            onRefresh={() => void refetch()}
            tintColor={c.textMuted}
          />
        }
      >
        <HomeHeader onSettings={() => router.push('/settings')} />

        {current.isError ? (
          <Banner tone="danger" message={errorMessage(current.error)} />
        ) : null}

        <HeroCard
          creating={create.isPending}
          onCreate={() => void createLobby()}
          onJoin={() => router.push('/join')}
        />

        <HowItWorks onFullRules={() => router.push('/rules')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    // Same padding as Screen, so the header sits where it does on every other page.
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xxl,
  },
});
