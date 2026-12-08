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
  const distance = player.lobbyLocation?.distanceFromHostMeters ?? null;
  const look: Look = {
    ready: {
      color: 'runner' as const,
      tone: 'runner' as const,
      text:
        distance === null
          ? 'Location ready'
          : `Ready · ${formatDistance(distance)}`,
    },
    far: {
      color: 'warning' as const,
      tone: 'warning' as const,
      text: isMe
        ? `${formatDistance(distance ?? 0)} away · come closer to the host`
        : `${formatDistance(distance ?? 0)} away`,
    },
    noLocation: {
      color: 'textMuted' as const,
      tone: 'muted' as const,
      text:
        player.lobbyLocation && player.userId !== match.hostId
          ? "Waiting for the host's location"
          : 'No location yet',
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
  text: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
});
