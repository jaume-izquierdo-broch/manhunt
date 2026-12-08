import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, type TextTone } from './app-text';
import { Icon, type IconName } from './icon';
import { radius, spacing } from './theme';
import { useThemeColors } from './use-theme';

/** A titled group of rows on one rounded surface, like the system settings. */
export function ListSection({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const c = useThemeColors();
  const rows = Children.toArray(children);
  return (
    <View style={styles.section}>
      {title ? (
        <AppText variant="eyebrow" tone="muted" accessibilityRole="header">
          {title.toUpperCase()}
        </AppText>
      ) : null}
      <View
        style={[
          styles.group,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <View style={[styles.separator, { backgroundColor: c.border }]} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

export interface ListRowProps {
  label: string;
  /** Shown under the label, e.g. the user's email. */
  value?: string;
  icon?: IconName;
  tone?: TextTone;
  /** Shown on the right, e.g. a badge. */
  accessory?: ReactNode;
  /** Makes the row tappable and shows a chevron. */
  onPress?: () => void;
  accessibilityRole?: 'button' | 'link';
}

export function ListRow({
  label,
  value,
  icon,
  tone = 'default',
  accessory,
  onPress,
  accessibilityRole = 'button',
}: ListRowProps) {
  const c = useThemeColors();
  const content = (
    <>
      {icon ? (
        <View style={[styles.icon, { backgroundColor: c.surfaceAlt }]}>
          <Icon name={icon} size={20} />
        </View>
      ) : null}
      <View style={styles.text}>
        {value ? (
          <>
            <AppText variant="caption" tone="muted">
              {label}
            </AppText>
            <AppText tone={tone} numberOfLines={1} style={styles.value}>
              {value}
            </AppText>
          </>
        ) : (
          <AppText tone={tone} style={styles.value}>
            {label}
          </AppText>
        )}
      </View>
      {accessory}
      {onPress ? (
        <Icon name="chevron-forward" size={18} color="textMuted" />
      ) : null}
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;

  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  group: {
    borderRadius: radius.lg + 4,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 64,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  value: { fontSize: 17, fontWeight: '500', lineHeight: 22 },
});
