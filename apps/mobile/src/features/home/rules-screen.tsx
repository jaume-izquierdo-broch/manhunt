import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  IconBadge,
  type IconName,
  ListSection,
  PageHeader,
  Screen,
  type ThemeColors,
  fonts,
  spacing,
} from '@/ui';
import { HOW_TO_PLAY } from './how-to-play';

/** Every step of a match explained in full, plus the area and safety rules. */
export function RulesScreen() {
  const router = useRouter();
  return (
    <Screen scroll edges={['top', 'bottom']}>
      <PageHeader title="Full rules" onBack={() => router.back()} />

      <AppText tone="muted" style={styles.intro}>
        Hunters track. Runners hide. One match, one area, one clock.
      </AppText>

      <ListSection>
        {HOW_TO_PLAY.map((step, i) => (
          <Rule
            key={step.title}
            icon={step.icon}
            color={step.color}
            iconColor={step.iconColor}
            title={step.title}
            text={step.text}
            number={String(i + 1).padStart(2, '0')}
          />
        ))}
      </ListSection>

      <ListSection title="Play area">
        <Rule
          icon="radio-button-on-outline"
          color="area"
          title="Stay inside the radius"
          text="The limit is shown on the map for both teams. Leaving it counts as a penalty."
        />
      </ListSection>

      <ListSection title="Fair play">
        <Rule
          icon="shield-outline"
          color="surfaceAlt"
          iconColor="text"
          title="Play safe"
          text="Vehicles are allowed, but follow the traffic rules. No private property, nothing unsafe. Stop the game if anyone is in danger."
        />
      </ListSection>
    </Screen>
  );
}

function Rule({
  icon,
  color,
  iconColor = 'onPrimary',
  title,
  text,
  number,
}: {
  icon: IconName;
  color: keyof ThemeColors;
  iconColor?: keyof ThemeColors;
  title: string;
  text: string;
  /** "01"…: the step's place in the match. */
  number?: string;
}) {
  return (
    <View style={styles.rule}>
      <IconBadge
        name={icon}
        color={color}
        iconColor={iconColor}
        size={44}
        solid
      />
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <AppText accessibilityRole="header" style={styles.title}>
            {title}
          </AppText>
          {number ? (
            <AppText tone="muted" style={styles.number}>
              {number}
            </AppText>
          ) : null}
        </View>
        <AppText tone="muted">{text}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 17, lineHeight: 24 },
  rule: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
    padding: spacing.lg,
  },
  text: { flex: 1, gap: spacing.xs },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: { fontSize: 18, fontWeight: '700', lineHeight: 24 },
  number: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 24,
    opacity: 0.7,
  },
});
