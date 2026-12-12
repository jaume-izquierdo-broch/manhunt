import { JOIN_CODE_LENGTH } from '@manhunt/types';
import { StyleSheet, View } from 'react-native';
import { AppText, fonts, radius, spacing, useThemeColors } from '@/ui';

/**
 * A code as one box per character (a lobby code by default). `active` marks the box being typed
 * into (with a caret when it's empty), for the join screen.
 */
export function CodeCells({
  code,
  active,
  invalid = false,
  small = false,
  large = false,
  tint,
  length = JOIN_CODE_LENGTH,
}: {
  code: string;
  /** Number of boxes. */
  length?: number;
  active?: number;
  invalid?: boolean;
  /** Squarer and lighter, for showing a code rather than typing it. */
  small?: boolean;
  /** Taller boxes with bigger digits: a code shown or typed on its own in a sheet. */
  large?: boolean;
  /** The color of the box being typed into and of the filled ones (a team's), instead of the brand red. */
  tint?: string;
}) {
  const c = useThemeColors();
  return (
    <View
      style={styles.row}
      // The screen reader reads the code as a whole, not box by box.
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {Array.from({ length }, (_, i) => {
        const char = code[i];
        const isActive = i === active;
        const accent = invalid ? c.danger : (tint ?? c.primary);
        return (
          <View key={i} style={styles.slot}>
            {isActive ? (
              <View
                // 8-digit hex: "40" = 25% opacity.
                style={[styles.halo, { borderColor: `${accent}40` }]}
              />
            ) : null}
            <View
              style={[
                styles.cell,
                small && styles.smallCell,
                {
                  backgroundColor: char ? c.surfaceAlt : 'transparent',
                  borderColor:
                    isActive || (invalid && char)
                      ? accent
                      : char && tint
                        ? `${tint}59`
                        : c.border,
                  borderWidth: isActive ? 2 : 1,
                },
              ]}
            >
              {char ? (
                <AppText
                  style={[
                    styles.char,
                    small && styles.smallChar,
                    large && styles.largeChar,
                  ]}
                >
                  {char}
                </AppText>
              ) : isActive ? (
                <View style={[styles.caret, { backgroundColor: accent }]} />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  slot: { flex: 1 },
  // A soft ring around the active box, outside it so the boxes keep their size.
  halo: {
    position: 'absolute',
    top: -4,
    right: -4,
    bottom: -4,
    left: -4,
    borderWidth: 3,
    borderRadius: radius.md + 6,
  },
  cell: {
    aspectRatio: 0.78,
    borderRadius: radius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallCell: { aspectRatio: 1, borderRadius: radius.md },
  smallChar: { fontSize: 26, lineHeight: 30 },
  largeChar: { fontSize: 56, lineHeight: 64 },
  char: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40 },
  caret: { width: 2, height: 26, borderRadius: 1 },
});
