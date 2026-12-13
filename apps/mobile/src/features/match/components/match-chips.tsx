import { Team } from '@manhunt/types';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  radius,
  spacing,
  type ThemeColors,
  useThemeColors,
} from '@/ui';
import { useTranslation } from 'react-i18next';

type Color = keyof ThemeColors;

const ROLES = {
  [Team.HUNTER]: { label: 'team.hunter', color: 'hunter' },
  [Team.RUNNER]: { label: 'team.runner', color: 'runner' },
} as const satisfies Record<Team, { label: string; color: Color }>;

/**
 * The phase looks the same for both roles: neutral while hiding, red (like
 * "live") during the hunt. Team colors are only for the role.
 */
const PHASES = {
  HIDING: { label: 'match.phase.hiding', color: 'textMuted', dot: 'text' },
  LIVE: { label: 'match.phase.live', color: 'primary', dot: 'primary' },
} as const satisfies Record<
  string,
  { label: string; color: Color; dot: Color }
>;

export type Phase = keyof typeof PHASES;

function Chip({
  label,
  color,
  dot,
  tint,
}: {
  label: string;
  color: Color;
  dot: Color;
  /** Background: tinted with the color, or neutral. */
  tint?: boolean;
}) {
  const c = useThemeColors();
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: tint ? `${c[color]}26` : c.surfaceAlt },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: c[dot] }]} />
      <AppText variant="caption" style={[styles.text, { color: c[color] }]}>
        {label}
      </AppText>
    </View>
  );
}

/** "● HUNTER" / "● RUNNER", in the team's color. */
export function RoleChip({ team }: { team: Team }) {
  const { t } = useTranslation();
  const role = ROLES[team];
  return (
    <Chip label={t(role.label)} color={role.color} dot={role.color} tint />
  );
}

/** "● HIDING" (neutral) / "● LIVE" (red). */
export function PhaseChip({ phase }: { phase: Phase }) {
  const { t } = useTranslation();
  const look = PHASES[phase];
  return (
    <Chip
      label={t(look.label)}
      color={look.color}
      dot={look.dot}
      tint={phase === 'LIVE'}
    />
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: {
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
});
