import { StyleSheet, View } from 'react-native';
import { AppText } from './app-text';
import { spacing } from './theme';

/** The top of a code panel: a small colored label and the instruction under it. */
export function CodeHeading({
  eyebrow,
  color,
  title,
}: {
  eyebrow: string;
  /** The label's color: the team's. */
  color: string;
  title: string;
}) {
  return (
    <View style={styles.heading}>
      <AppText variant="eyebrow" style={[styles.eyebrow, { color }]}>
        {eyebrow}
      </AppText>
      <AppText accessibilityRole="header" center style={styles.title}>
        {title}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { alignItems: 'center', gap: spacing.xs },
  eyebrow: { fontWeight: '800', letterSpacing: 3 },
  title: { fontSize: 20, lineHeight: 26 },
});
