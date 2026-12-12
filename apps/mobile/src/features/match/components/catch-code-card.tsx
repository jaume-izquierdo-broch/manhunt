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

/** How long the code stays on screen once shown. */
const SHOWN_FOR_MS = 60_000;

/**
 * A runner's catch code, hidden until they've been tagged: then they show it
 * to the hunter, who types it. It hides again after a minute.
 */
export function CatchCodeCard({ code }: { code: string }) {
  const c = useThemeColors();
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
        title="I've been tagged"
        icon="hand-left-outline"
        onPress={() => setShown(true)}
        accessibilityHint="Shows your code, for the hunter who tagged you"
      />
    );
  }

  return (
    <Card style={styles.card}>
      <View style={[styles.handle, { backgroundColor: c.border }]} />
      <CodeHeading
        eyebrow="YOUR CODE"
        color={c.runner}
        title="Show this number to the hunter"
      />
      <View
        accessible
        accessibilityLabel={`Your catch code: ${code.split('').join(' ')}`}
      >
        <CodeCells
          code={code}
          length={CATCH_CODE_LENGTH}
          tint={c.runner}
          large
        />
      </View>
      <Button
        title="Hide"
        variant="secondary"
        onPress={() => setShown(false)}
        style={styles.hide}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg, padding: spacing.lg, borderRadius: 28 },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.pill,
  },
  hide: { borderRadius: radius.lg },
});
