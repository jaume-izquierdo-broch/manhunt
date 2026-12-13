import { Team } from '@manhunt/types';
import { useState } from 'react';
import { CatchCodeDialog } from './catch-code-dialog';
import { TeamActionButton } from './team-action-button';
import { useTranslation } from 'react-i18next';

export interface CatchPanelProps {
  onCatch: (code: string) => Promise<unknown>;
  /** Just joined the hunters: how long until I can catch. */
  waitMs?: number;
}

/** For hunters: one "Catch" for whoever they tagged (the code says who it is). */
export function CatchPanel({ onCatch, waitMs = 0 }: CatchPanelProps) {
  const { t } = useTranslation();
  const [catching, setCatching] = useState(false);

  return (
    <>
      <TeamActionButton
        team={Team.HUNTER}
        title={
          waitMs > 0
            ? t('match.catch.waiting', { seconds: Math.ceil(waitMs / 1000) })
            : t('match.catch.button')
        }
        icon="hand-left-outline"
        disabled={waitMs > 0}
        onPress={() => setCatching(true)}
        accessibilityHint={t('match.catch.hint')}
      />

      {catching ? (
        <CatchCodeDialog onCatch={onCatch} onClose={() => setCatching(false)} />
      ) : null}
    </>
  );
}
