import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { StyleSheet } from 'react-native';
import { AppText, Card, spacing } from '@/ui';

/** A runner's own catch code: they show it to the hunter who tags them. */
export function CatchCodeCard({ code }: { code: string }) {
  return (
    <Card style={styles.card}>
      <AppText variant="caption" tone="muted" center>
        Your catch code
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
        {`If a hunter tags you, show them these ${CATCH_CODE_LENGTH} digits.`}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  code: { letterSpacing: 8 },
});
