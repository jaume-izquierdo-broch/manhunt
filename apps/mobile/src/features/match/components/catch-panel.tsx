import type { MatchDto, PingRevealPayload } from '@manhunt/types';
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
  onStart: (runnerId: string) => Promise<unknown>;
  onCancel: (runnerId: string) => Promise<unknown>;
  onCatch: (runnerId: string, code: string) => Promise<unknown>;
}

/**
 * The free runners and how far their last ping was. "Catch" always works, so
 * it never says where a runner is: it makes their phone show their code, and
 * without that code there's no catch.
 */
export function CatchPanel({
  match,
  lastPing,
  myPosition,
  onStart,
  onCancel,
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
    const seen = lastPing?.runners.find((r) => r.userId === runnerId);
    if (!seen) return 'Not located yet';
    if (!myPosition) return 'Located (turn on GPS to see the distance)';
    return `Last ping ${formatDistance(distanceMeters(myPosition, seen))} away`;
  };

  return (
    <Card>
      <AppText variant="label">Runners</AppText>
      <AppText variant="caption" tone="muted">
        Tag one, then tap Catch: their phone shows a code.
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
                disabled={starting !== null && starting !== runner.userId}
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
          onCancel={() => void onCancel(catching).catch(() => undefined)}
          onClose={() => setCatching(null)}
        />
      ) : null}
    </Card>
  );
}
