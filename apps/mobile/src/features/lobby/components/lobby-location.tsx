import type { MatchDto, PlayerDto } from '@manhunt/types';
import { StyleSheet, View } from 'react-native';
import { formatDistance } from '@/lib/format';
import {
  AppText,
  spacing,
  type TextTone,
  type ThemeColors,
  useThemeColors,
} from '@/ui';
import { readinessOf } from '../readiness';
import { useTranslation } from 'react-i18next';

interface Look {
  color: keyof ThemeColors;
  tone: TextTone;
  text: string;
}

/**
 * Under each player in the lobby: whether they're next to the host, ready to
 * start. Short, to fit next to the host's buttons; only your own line says
 * what to do.
 */
export function LobbyLocation({
  match,
  player,
  now,
  isMe = false,
}: {
  match: MatchDto;
  player: PlayerDto;
  now: number;
  isMe?: boolean;
}) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const distance = player.lobbyLocation?.distanceFromHostMeters ?? null;
  const look: Look = {
    ready: {
      color: 'runner' as const,
      tone: 'runner' as const,
      text:
        distance === null
          ? t('lobby.location.ready')
          : t('lobby.location.readyAt', { distance: formatDistance(distance) }),
    },
    far: {
      color: 'textMuted' as const,
      tone: 'muted' as const,
      text: t(isMe ? 'lobby.location.farMe' : 'lobby.location.far', {
        distance: formatDistance(distance ?? 0),
      }),
    },
    noLocation: {
      color: 'textMuted' as const,
      tone: 'muted' as const,
      text:
        player.lobbyLocation && player.userId !== match.hostId
          ? t('lobby.location.waitingForHost')
          : t('lobby.location.none'),
    },
  }[readinessOf(match, player, now)];

  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: c[look.color] }]} />
      <AppText tone={look.tone} style={styles.text}>
        {look.text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { flexShrink: 1, fontSize: 14, lineHeight: 19 },
});
