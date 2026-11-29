import { StyleSheet, View } from 'react-native';
import { AppText, spacing, useThemeColors } from '@/ui';

/**
 * Shown to hunters during the hiding phase: covers the map until the hunt
 * begins. The HUD and the notices stay on top (countdown, "End match").
 */
export function HidingOverlay() {
  const c = useThemeColors();
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.overlay,
        { backgroundColor: c.overlay },
      ]}
      accessibilityRole="alert"
    >
      <AppText variant="title" tone="onPrimary" center>
        The runners are hiding
      </AppText>
      <AppText tone="onPrimary" center>
        No peeking: the map shows up when the hunt starts.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
});
