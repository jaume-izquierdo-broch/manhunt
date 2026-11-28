import { type MatchDto, MatchStatus, PlayerStatus } from '@manhunt/types';
import { useCurrentUser } from '@/features/auth/session.store';
import { countOf } from '@/lib/format';
import { AppText, Badge, type BadgeTone, Button, Card } from '@/ui';

const STATUS: Record<MatchStatus, { label: string; tone: BadgeTone }> = {
  LOBBY: { label: 'In the lobby', tone: 'accent' },
  HIDING: { label: 'Hiding', tone: 'warning' },
  ACTIVE: { label: 'Hunting', tone: 'hunter' },
  FINISHED: { label: 'Finished', tone: 'neutral' },
};

export function CurrentMatchCard({
  match,
  onOpen,
}: {
  match: MatchDto;
  onOpen: () => void;
}) {
  const userId = useCurrentUser().user.id;
  const status = STATUS[match.status];
  // Caught or eliminated while the others still play.
  const out =
    match.players.find((p) => p.userId === userId)?.status !==
    PlayerStatus.ALIVE;

  return (
    <Card>
      <Badge label={status.label} tone={status.tone} />
      <AppText variant="subtitle">
        {out ? "You're out, the match goes on" : 'You have an open match'}
      </AppText>
      <AppText tone="muted">
        Code {match.joinCode} · {countOf(match.players.length, 'player')}
      </AppText>
      <Button
        title={
          match.status === MatchStatus.LOBBY
            ? 'Back to the lobby'
            : out
              ? 'See your result'
              : 'Back to the match'
        }
        onPress={onOpen}
      />
    </Card>
  );
}
