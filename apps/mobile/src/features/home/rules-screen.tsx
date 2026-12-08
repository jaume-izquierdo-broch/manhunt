import { StyleSheet, View } from 'react-native';
import { AppText, Card, IconBadge, Screen, spacing } from '@/ui';
import { HOW_TO_PLAY } from './how-to-play';

/** Every step of a match explained in full. */
export function RulesScreen() {
  return (
    <Screen scroll>
      <AppText tone="muted">
        Runners hide inside the play area and hunters chase them, using the
        pings to find where they went.
      </AppText>
      {HOW_TO_PLAY.map((step, i) => (
        <Card key={step.title}>
          <View style={styles.heading}>
            <IconBadge
              name={step.icon}
              color={step.color}
              iconColor={step.iconColor}
              size={40}
              solid
            />
            <AppText variant="subtitle" accessibilityRole="header">
              {i + 1}. {step.title}
            </AppText>
          </View>
          <AppText>{step.text}</AppText>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
