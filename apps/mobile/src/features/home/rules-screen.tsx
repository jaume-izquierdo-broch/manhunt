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
import { useTranslation } from 'react-i18next';

/** Every step of a match explained in full, plus the area and safety rules. */
export function RulesScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <Screen scroll edges={['top', 'bottom']}>
      <PageHeader title={t('rules.title')} onBack={() => router.back()} />

      <AppText tone="muted" style={styles.intro}>
        {t('rules.intro')}
      </AppText>

      <ListSection>
        {HOW_TO_PLAY.map((step, i) => (
          <Rule
            key={step.id}
            icon={step.icon}
            color={step.color}
            iconColor={step.iconColor}
            title={t(`howToPlay.${step.id}.title`)}
            text={t(`howToPlay.${step.id}.text`)}
            number={String(i + 1).padStart(2, '0')}
          />
        ))}
      </ListSection>

      <ListSection title={t('rules.areaSection')}>
        <Rule
          icon="radio-button-on-outline"
          color="area"
          title={t('rules.areaTitle')}
          text={t('rules.areaText')}
        />
      </ListSection>

      <ListSection title={t('rules.fairSection')}>
        <Rule
          icon="shield-outline"
          color="surfaceAlt"
          iconColor="text"
          title={t('rules.safeTitle')}
          text={t('rules.safeText')}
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
