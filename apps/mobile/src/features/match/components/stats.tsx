import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, fonts, spacing, useThemeColors } from '@/ui';

/** A row of figures with a thin line between them: the match HUD and the hiding screen. */
export function Stats({ children }: { children: ReactNode }) {
  const c = useThemeColors();
  return (
    <View style={styles.row}>
      {Children.toArray(children).map((child, i) => (
        <View
          key={i}
          style={[
            styles.cell,
            i > 0 && { borderLeftWidth: 1, borderLeftColor: c.border },
          ]}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

export function Stat({
  label,
  value,
  valueColor,
  dotColor,
  accessibilityLabel,
  center,
}: {
  label: string;
  /** A string, or a node when part of it is muted ("1/2"). */
  value: ReactNode;
  valueColor?: string;
  dotColor?: string;
  accessibilityLabel?: string;
  /** Centered in its column (the results). */
  center?: boolean;
}) {
  const c = useThemeColors();
  return (
    <View>
      <View style={[styles.label, center && styles.centered]}>
        {dotColor ? (
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
        ) : null}
        <AppText
          variant="caption"
          tone="muted"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={styles.labelText}
        >
          {label}
        </AppText>
      </View>
      <AppText
        accessibilityLabel={accessibilityLabel}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.value,
          center && styles.centeredText,
          { color: valueColor ?? c.text },
        ]}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, paddingHorizontal: spacing.md, justifyContent: 'center' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  centered: { justifyContent: 'center' },
  centeredText: { textAlign: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  labelText: {
    flexShrink: 1,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 42,
    fontVariant: ['tabular-nums'],
  },
});
