import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Card,
  IconBadge,
  type IconName,
  spacing,
  type ThemeColors,
} from '@/ui';

/** A one-off event with an icon, a title and a line of detail: "New ping". */
export function NoticeCard({
  icon,
  color,
  title,
  detail,
  when = 'now',
}: {
  icon: IconName;
  color: keyof ThemeColors;
  title: string;
  detail: string;
  when?: string;
}) {
  return (
    <Card style={styles.card}>
      <IconBadge
        name={icon}
        color={color}
        iconColor="onPrimary"
        size={44}
        solid
      />
      <View style={styles.text}>
        <AppText style={styles.title}>{title}</AppText>
        <AppText tone="muted" variant="caption" style={styles.detail}>
          {detail}
        </AppText>
      </View>
      <AppText tone="muted" variant="caption">
        {when}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  text: { flex: 1 },
  title: { fontSize: 17, fontWeight: '700', lineHeight: 22 },
  detail: { fontSize: 14, lineHeight: 18 },
});
