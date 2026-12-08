import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '@/lib/http/api-error';
import { Banner, spacing, useThemeColors } from '@/ui';
import { CurrentMatchCard } from './components/current-match-card';
import { HeroCard } from './components/hero-card';
import { HomeHeader } from './components/home-header';
import { HowItWorks } from './components/how-it-works';
import {
  enterMatch,
  goToMatch,
  handleMatchEntryError,
} from '@/features/match/match-navigation';
import { useCreateLobby } from '@/features/lobby/lobby.queries';
import { ensurePreciseLocation } from '@/features/location/location-access.store';
import { useCurrentMatch } from '@/features/match/match.queries';

/** Home: the current match or the ways to start one, plus the rules. */
export function HomeScreen() {
  const router = useRouter();
  const c = useThemeColors();
  const current = useCurrentMatch();
  const openMatch = current.data;
  const create = useCreateLobby();

  const createLobby = async () => {
    if (!(await ensurePreciseLocation())) return;
    try {
      const match = await create.mutateAsync();
      goToMatch(router, match.id);
    } catch (error) {
      const message = handleMatchEntryError(router, error);
      if (message) Alert.alert('Could not create the match', message);
    }
  };

  const { refetch } = current;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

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

        {openMatch ? (
          <CurrentMatchCard
            match={openMatch}
            onOpen={() => void enterMatch(router, openMatch.id)}
          />
        ) : (
          <HeroCard
            creating={create.isPending}
            onCreate={() => void createLobby()}
            onJoin={() => router.push('/join')}
          />
        )}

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
