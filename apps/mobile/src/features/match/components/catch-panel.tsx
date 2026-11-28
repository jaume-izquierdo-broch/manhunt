import {
  CATCH_RANGE_METERS,
  type MatchDto,
  type PingRevealPayload,
} from '@manhunt/types';
import { useState } from 'react';
import { Alert } from 'react-native';
import { formatDistance } from '@/lib/format';
import { errorMessage } from '@/lib/http/api-error';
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
  /** The runners close enough to catch, as the server sees it. */
  inReach: string[];
  onStart: (runnerId: string) => Promise<unknown>;
  onCatch: (runnerId: string, code: string) => Promise<unknown>;
}

/**
 * The free runners and how far their last ping was. "Catch" works within
 * reach: it makes the runner's phone show their code, for me to type.
 */
export function CatchPanel({
  match,
  lastPing,
  myPosition,
  inReach,
  onStart,
  onCatch,
}: CatchPanelProps) {
  const [starting, setStarting] = useState<string | null>(null);
  const [catching, setCatching] = useState<string | null>(null);
  const runners = aliveRunners(match);

  const start = async (runnerId: string) => {
    setStarting(runnerId);
    try {
      await onStart(runnerId);
      setCatching(runnerId);
    } catch (error) {
      Alert.alert('Catch failed', errorMessage(error));
    } finally {
      setStarting(null);
    }
  };

  const detail = (runnerId: string) => {
    if (inReach.includes(runnerId)) return 'Within reach';
    const seen = lastPing?.runners.find((r) => r.userId === runnerId);
    if (!seen) return 'Not located yet';
    if (!myPosition) return 'Located (turn on GPS to see the distance)';
    return `Last ping ${formatDistance(distanceMeters(myPosition, seen))} away`;
  };

  return (
    <Card>
      <AppText variant="label">Runners</AppText>
      <AppText variant="caption" tone="muted">
        {`Get within ${CATCH_RANGE_METERS} m of one to catch them.`}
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
            detail={detail(runner.userId)}
            actions={
              <Button
                title="Catch"
                variant="hunter"
                compact
                disabled={!inReach.includes(runner.userId)}
                loading={starting === runner.userId}
                onPress={() => void start(runner.userId)}
                accessibilityHint="Asks them to show their code"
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
