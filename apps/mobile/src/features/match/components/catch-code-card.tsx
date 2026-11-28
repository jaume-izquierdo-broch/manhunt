import { CATCH_CODE_LENGTH } from '@manhunt/types';
import { StyleSheet } from 'react-native';
import { AppText, Card, spacing } from '@/ui';

/** A hunter is catching me: my code, to show them. */
export function CatchCodeCard({
  code,
  hunterName,
}: {
  code: string;
  hunterName: string;
}) {
  return (
    <Card style={styles.card}>
      <AppText variant="label" center>
        {`${hunterName} is catching you`}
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
        {`If they tagged you, show them these ${CATCH_CODE_LENGTH} digits.`}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  code: { letterSpacing: 8 },
});
