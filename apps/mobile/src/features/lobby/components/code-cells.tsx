import { JOIN_CODE_LENGTH } from '@manhunt/types';
import { StyleSheet, View } from 'react-native';
import { AppText, fonts, radius, spacing, useThemeColors } from '@/ui';

/**
 * A lobby code as one box per character. `active` marks the box being typed
 * into (with a caret when it's empty), for the join screen.
 */
export function CodeCells({
  code,
  active,
  invalid = false,
}: {
  code: string;
  active?: number;
  invalid?: boolean;
}) {
  const c = useThemeColors();
  return (
    <View
      style={styles.row}
      // The screen reader reads the code as a whole, not box by box.
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {Array.from({ length: JOIN_CODE_LENGTH }, (_, i) => {
        const char = code[i];
        const isActive = i === active;
        const accent = invalid ? c.danger : c.primary;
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
                {
                  backgroundColor: char ? c.surfaceAlt : 'transparent',
                  borderColor:
                    isActive || (invalid && char) ? accent : c.border,
                  borderWidth: isActive ? 2 : 1,
                },
              ]}
            >
              {char ? (
                <AppText style={styles.char}>{char}</AppText>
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
  char: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40 },
  caret: { width: 2, height: 26, borderRadius: 1 },
});
