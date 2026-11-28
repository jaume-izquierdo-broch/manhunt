import type { MatchDto, PingRevealPayload } from '@manhunt/types';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { formatDistance } from '@/lib/format';
import type { DevicePosition } from '@/lib/location/device-location';
import { AppText, Button, Card, spacing } from '@/ui';
import { aliveRunners } from '../rules/players';
import { distanceMeters } from '../rules/geo';
import { CatchCodeSheet } from './catch-code-sheet';
import { PlayerRow } from './player-row';

export interface CatchPanelProps {
  match: MatchDto;
  lastPing: PingRevealPayload | null;
  myPosition: DevicePosition | null;
  onCatch: (code: string) => Promise<unknown>;
}

/**
 * For hunters: one "Catch" for whoever they tagged (the code says who it is),
 * and the free runners with how far their last ping was.
 */
export function CatchPanel({
  match,
  lastPing,
  myPosition,
  onCatch,
}: CatchPanelProps) {
  const [catching, setCatching] = useState(false);
  const runners = aliveRunners(match);

  const pingDetail = (runnerId: string) => {
    const seen = lastPing?.runners.find((r) => r.userId === runnerId);
    if (!seen) return 'Not located yet';
    if (!myPosition) return 'Located (turn on GPS to see the distance)';
    return `Last ping ${formatDistance(distanceMeters(myPosition, seen))} away`;
  };

  return (
    <Card style={styles.card}>
      <Button
        title="Catch"
        icon="hand-left-outline"
        variant="hunter"
        onPress={() => setCatching(true)}
        accessibilityHint="Type the code the runner you tagged shows you"
      />
      <AppText variant="caption" tone="muted">
        Tag a runner, then type the code on their screen.
      </AppText>
      {runners.length === 0 ? (
        <AppText tone="muted">Nobody is free.</AppText>
      ) : (
        runners.map((runner) => (
          <PlayerRow
            key={runner.userId}
            player={runner}
            isMe={false}
            isHost={runner.userId === match.hostId}
            detail={pingDetail(runner.userId)}
          />
        ))
      )}

      {catching ? (
        <CatchCodeSheet onCatch={onCatch} onClose={() => setCatching(false)} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
