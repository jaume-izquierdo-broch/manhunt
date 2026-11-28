import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { AppText, Button, Card, spacing } from '@/ui';

/** How long the code stays on screen once shown. */
const SHOWN_FOR_MS = 60_000;

/**
 * A runner's catch code, hidden until they've been tagged: then they show it
 * to the hunter, who types it. It hides again after a minute.
 */
export function CatchCodeCard({ code }: { code: string }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(false), SHOWN_FOR_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) {
    return (
      <Button
        title="I've been tagged"
        icon="hand-left-outline"
        variant="secondary"
        onPress={() => setShown(true)}
        accessibilityHint="Shows your code, for the hunter who tagged you"
      />
    );
  }

  return (
    <Card style={styles.card}>
      <AppText variant="label" center>
        Show this to the hunter
      </AppText>
      <AppText
        variant="mono"
        center
        accessibilityLabel={`Your catch code: ${code.split('').join(' ')}`}
        style={styles.code}
      >
        {code}
      </AppText>
      <AppText variant="caption" tone="muted" center>
        {`They type these ${CATCH_CODE_LENGTH} digits to catch you.`}
      </AppText>
      <Button
        title="Hide"
        variant="ghost"
        compact
        onPress={() => setShown(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  code: { letterSpacing: 8 },
});
