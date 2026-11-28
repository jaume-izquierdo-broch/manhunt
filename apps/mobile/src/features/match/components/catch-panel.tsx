import type { MatchDto, PingRevealPayload } from '@manhunt/types';
import { useState } from 'react';
import { formatDistance } from '@/lib/format';
import type { DevicePosition } from '@/lib/location/device-location';
import { AppText, Button, Card } from '@/ui';
import { aliveRunners, playerName } from '../rules/players';
import { distanceMeters } from '../rules/geo';
import { CatchCodeSheet } from './catch-code-sheet';
import { PlayerRow } from './player-row';

export interface CatchPanelProps {
  match: MatchDto;
  lastPing: PingRevealPayload | null;
  myPosition: DevicePosition | null;
  onCatch: (runnerId: string, code: string) => Promise<unknown>;
}

/**
 * The free runners and how far their last ping was. To catch one, tag them
 * and type the code on their screen.
 */
export function CatchPanel({
  match,
  lastPing,
  myPosition,
  onCatch,
}: CatchPanelProps) {
  const [catching, setCatching] = useState<string | null>(null);
  const runners = aliveRunners(match);

  const pingDetail = (runnerId: string) => {
    const seen = lastPing?.runners.find((r) => r.userId === runnerId);
    if (!seen) return 'Not located yet';
    if (!myPosition) return 'Located (turn on GPS to see the distance)';
    return `Last ping ${formatDistance(distanceMeters(myPosition, seen))} away`;
  };

  return (
    <Card>
      <AppText variant="label">Runners</AppText>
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
            actions={
              <Button
                title="Catch"
                variant="hunter"
                compact
                onPress={() => setCatching(runner.userId)}
                accessibilityHint="Asks for the code on their screen"
              />
            }
          />
        ))
      )}

      {catching ? (
        <CatchCodeSheet
          runnerName={playerName(match, catching)}
          onCatch={(code) => onCatch(catching, code)}
          onClose={() => setCatching(null)}
        />
      ) : null}
    </Card>
  );
}
