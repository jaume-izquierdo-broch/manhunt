import { type PlayerDto, PlayerStatus, Team } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Avatar, Badge, spacing } from '@/ui';
import { useTranslation } from 'react-i18next';

export interface PlayerRowProps {
  player: PlayerDto;
  isMe: boolean;
  isHost: boolean;
  /** Buttons on the right (host actions, catch...). */
  actions?: ReactNode;
  /** Avatar size. */
  size?: number;
  /** Caught: a gray ring, the name dimmed. */
  caught?: boolean;
  /** A line under the name: text, or a component such as the lobby location. */
  detail?: ReactNode;
}

export function PlayerRow({
  player,
  isMe,
  isHost,
  actions,
  detail,
  size = 38,
  caught = false,
}: PlayerRowProps) {
  const out = player.status === PlayerStatus.ELIMINATED;
  const { t } = useTranslation();
  // One pill for both: "HOST · YOU".
  const role = [isHost && t('match.badge.host'), isMe && t('match.badge.you')]
    .filter(Boolean)
    .join(' · ');
  return (
    <View
      style={styles.row}
      accessibilityLabel={t('match.playerLabel', { name: player.username })}
    >
      <View style={out && styles.faded}>
        <Avatar
          name={player.username}
          size={size}
          outline
          color={
            caught
              ? 'border'
              : player.team === Team.HUNTER
                ? 'hunter'
                : 'runner'
          }
        />
      </View>
      <View style={styles.info}>
        <View style={styles.name}>
          <AppText
            numberOfLines={1}
            tone={caught ? 'muted' : 'default'}
            style={[styles.username, out && styles.out]}
          >
            {player.username}
          </AppText>
          {role ? <Badge label={role} /> : null}
          {out ? <Badge label={t('match.badge.out')} /> : null}
        </View>
        {typeof detail === 'string' ? (
          <AppText variant="caption" tone="muted">
            {detail}
          </AppText>
        ) : (
          detail
        )}
      </View>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
  },
  info: { flex: 1, gap: 2 },
  name: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  username: { flexShrink: 1, fontSize: 16, fontWeight: '700', lineHeight: 22 },
  out: { textDecorationLine: 'line-through' },
  faded: { opacity: 0.4 },
  actions: { flexDirection: 'row', gap: 6 },
});
