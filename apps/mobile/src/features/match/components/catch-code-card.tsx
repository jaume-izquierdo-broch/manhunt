import { CATCH_CODE_LENGTH, Team } from '@manhunt/types';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CodeCells } from '@/features/lobby/components/code-cells';
import {
  Button,
  Card,
  CodeHeading,
  radius,
  spacing,
  useThemeColors,
} from '@/ui';
import { TeamActionButton } from './team-action-button';
import { useTranslation } from 'react-i18next';

/** How long the code stays on screen once shown. */
const SHOWN_FOR_MS = 60_000;

/**
 * A runner's catch code, hidden until they've been tagged: then they show it
 * to the hunter, who types it. It hides again after a minute.
 */
export function CatchCodeCard({ code }: { code: string }) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(false), SHOWN_FOR_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) {
    return (
      <TeamActionButton
        team={Team.RUNNER}
        title={t('match.code.tagged')}
        icon="hand-left-outline"
        onPress={() => setShown(true)}
        accessibilityHint={t('match.code.taggedHint')}
      />
    );
  }

  return (
    <Card style={styles.card}>
      <View style={[styles.handle, { backgroundColor: c.border }]} />
      <CodeHeading
        eyebrow={t('match.code.eyebrow')}
        color={c.runner}
        title={t('match.code.show')}
      />
      <View
        accessible
        accessibilityLabel={t('match.code.label', {
          code: code.split('').join(' '),
        })}
        style={styles.code}
      >
        <CodeCells code={code} length={CATCH_CODE_LENGTH} tint={c.runner} />
      </View>
      <Button
        title={t('match.code.hide')}
        variant="secondary"
        onPress={() => setShown(false)}
        style={styles.hide}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: 28 },
  // Not the full width: the digits are big enough to read at arm's length.
  code: { alignSelf: 'center', width: '100%', maxWidth: 240 },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.pill,
  },
  hide: { borderRadius: radius.lg },
});
