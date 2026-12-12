import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  IconBadge,
  type IconName,
  spacing,
  type ThemeColors,
} from '@/ui';

export interface NoticeCardProps {
  icon: IconName;
  color: keyof ThemeColors;
  /** The icon on the badge: white, unless the badge color is a neutral one. */
  iconColor?: keyof ThemeColors;
  title: string;
  detail: string;
  /** On the right: "now" for a one-off event, a countdown for an ongoing one. */
  when?: string | null;
  /** A button under the text, for a notice the player can fix. */
  action?: { title: string; onPress: () => void };
}

/**
 * Every notice during a match, whatever it is about: a badge with an icon, a
 * title, a line of detail and, on the right, when it happened. The icon's color
 * says what kind it is (ping pink, hunter orange, danger red, neutral gray).
 */
export function NoticeCard({
  icon,
  color,
  iconColor = 'onPrimary',
  title,
  detail,
  when = 'now',
  action,
}: NoticeCardProps) {
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <IconBadge
          name={icon}
          color={color}
          iconColor={iconColor}
          size={44}
          solid
        />
        <View style={styles.text}>
          <AppText style={styles.title}>{title}</AppText>
          <AppText tone="muted" variant="caption" style={styles.detail}>
            {detail}
          </AppText>
        </View>
        {when ? (
          <AppText tone="muted" variant="caption">
            {when}
          </AppText>
        ) : null}
      </View>
      {action ? (
        <Button
          title={action.title}
          variant="secondary"
          compact
          onPress={action.onPress}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1 },
  title: { fontSize: 17, fontWeight: '700', lineHeight: 22 },
  detail: { fontSize: 14, lineHeight: 18 },
});
