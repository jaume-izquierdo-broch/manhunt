import { type PlayerDto, Team } from '@manhunt/types';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  fonts,
  IconBadge,
  type IconName,
  radius,
  spacing,
} from '@/ui';
import { PlayerRow } from '@/features/match/components/player-row';
import { countOf } from '@/lib/format';

const TEAMS = {
  [Team.HUNTER]: {
    title: 'Hunters',
    icon: 'eye-outline' as IconName,
    color: 'hunter',
    moveTo: 'Move to runners',
    other: 'runner',
  },
  [Team.RUNNER]: {
    title: 'Runners',
    icon: 'walk-outline' as IconName,
    color: 'runner',
    moveTo: 'Move to hunters',
    other: 'hunter',
  },
} as const;

export interface TeamSectionProps {
  team: Team;
  players: PlayerDto[];
  userId: string;
  hostId: string;
  detailOf?: (player: PlayerDto) => ReactNode;
  /** Moves a player to the other team, for those `canSwitch` allows. */
  onSwitchTeam?: (player: PlayerDto) => void;
  canSwitch?: (player: PlayerDto) => boolean;
  /** Host only. The host can't kick themself. */
  onKick?: (player: PlayerDto) => void;
}

/** One team in the lobby, with the actions allowed next to each player. */
export function TeamSection({
  team,
  players,
  userId,
  hostId,
  detailOf,
  onSwitchTeam,
  canSwitch = () => true,
  onKick,
}: TeamSectionProps) {
  const info = TEAMS[team];

  return (
    <View style={styles.team}>
      <View style={styles.header}>
        <IconBadge name={info.icon} color={info.color} size={32} solid />
        <AppText style={styles.title}>{info.title}</AppText>
        <AppText
          tone="muted"
          style={styles.count}
          accessibilityLabel={countOf(players.length, 'player')}
        >
          {players.length}
        </AppText>
      </View>

      {players.length === 0 ? (
        <AppText tone="muted" style={styles.empty}>
          Nobody yet
        </AppText>
      ) : null}

      {players.map((player) => {
        const canSwitchThis = !!onSwitchTeam && canSwitch(player);
        const canKick = !!onKick && player.userId !== userId;
        return (
          <PlayerRow
            key={player.userId}
            player={player}
            isMe={player.userId === userId}
            isHost={player.userId === hostId}
            detail={detailOf?.(player)}
            actions={
              canSwitchThis || canKick ? (
                <>
                  {canSwitchThis ? (
                    <Button
                      title="Switch"
                      icon="swap-horizontal"
                      variant="secondary"
                      // The color of the team it moves them to.
                      tint={info.other}
                      compact
                      pill
                      accessibilityLabel={`${info.moveTo}: ${player.username}`}
                      onPress={() => onSwitchTeam(player)}
                    />
                  ) : null}
                  {canKick ? (
                    <Button
                      title="Kick"
                      icon="person-remove-outline"
                      variant="dangerSoft"
                      compact
                      pill
                      accessibilityLabel={`Kick ${player.username}`}
                      onPress={() => onKick(player)}
                    />
                  ) : null}
                </>
              ) : undefined
            }
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  team: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1, fontSize: 16, fontWeight: '700', lineHeight: 22 },
  count: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 24,
    minWidth: 20,
    textAlign: 'right',
  },
  empty: {
    paddingVertical: spacing.sm,
    paddingLeft: spacing.xs,
    borderRadius: radius.md,
  },
});
