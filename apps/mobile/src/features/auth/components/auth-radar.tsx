import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useThemeColors } from '@/ui';

/** How far the sweep opens, and where it points (clockwise from straight down). */
const SWEEP_ANGLE = 50;
const SWEEP_ROTATION = 222;
/** Stacked faint circles: many thin steps read as a gradient, not as bands. */
const GLOW_SHARES = [1, 0.85, 0.7, 0.57, 0.45, 0.34, 0.24];

export interface AuthRadarProps {
  /** The center, as a share of the screen width, and in points from the top. */
  centerX: number;
  centerY: number;
  /** Space between rings; there are five. */
  ringStep: number;
  /** Runner dots, as offsets from the center. */
  runners: { x: number; y: number }[];
}

/**
 * The radar behind the login and sign-up headlines: rings, a crosshair, the
 * red sweep and a few runners around the hunter in the middle. Decorative.
 */
export function AuthRadar({
  centerX,
  centerY,
  ringStep,
  runners,
}: AuthRadarProps) {
  const c = useThemeColors();
  const { width } = useWindowDimensions();
  const cx = width * centerX;
  const outer = ringStep * 5;
  const line = `${c.text}14`;
  const halfBase = outer * Math.tan(((SWEEP_ANGLE / 2) * Math.PI) / 180);

  const circle = (r: number) => ({
    left: cx - r,
    top: centerY - r,
    width: r * 2,
    height: r * 2,
    borderRadius: r,
  });

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {/* A soft red glow, stronger towards the middle. */}
      {GLOW_SHARES.map((share) => (
        <View
          key={share}
          style={[
            styles.abs,
            circle(outer * share),
            { backgroundColor: `${c.primary}06` },
          ]}
        />
      ))}

      <View
        style={[
          styles.abs,
          styles.sweep,
          {
            left: cx - halfBase,
            top: centerY,
            borderLeftWidth: halfBase,
            borderRightWidth: halfBase,
            borderBottomWidth: outer * 1.15,
            borderBottomColor: `${c.primary}33`,
            transform: [{ rotate: `${SWEEP_ROTATION}deg` }],
          },
        ]}
      />

      {[1, 2, 3, 4, 5].map((i) => (
        <View
          key={i}
          style={[
            styles.abs,
            circle(ringStep * i),
            { borderWidth: 1, borderColor: line },
          ]}
        />
      ))}
      <View
        style={[
          styles.abs,
          {
            // From the outer ring rightwards, clear of the back button.
            left: Math.max(0, cx - outer),
            right: 0,
            top: centerY,
            height: 1,
            backgroundColor: line,
          },
        ]}
      />
      <View
        style={[
          styles.abs,
          {
            left: cx,
            top: 0,
            width: 1,
            height: centerY + outer,
            backgroundColor: line,
          },
        ]}
      />

      {runners.map((p) => (
        <View key={`${p.x},${p.y}`}>
          <View
            style={[
              styles.abs,
              circle(11),
              {
                left: cx + p.x - 11,
                top: centerY + p.y - 11,
                backgroundColor: `${c.runner}33`,
              },
            ]}
          />
          <View
            style={[
              styles.abs,
              circle(4.5),
              {
                left: cx + p.x - 4.5,
                top: centerY + p.y - 4.5,
                backgroundColor: c.runner,
              },
            ]}
          />
        </View>
      ))}
      <View
        style={[styles.abs, circle(14), { backgroundColor: `${c.primary}40` }]}
      />
      <View style={[styles.abs, circle(6), { backgroundColor: c.primary }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  // A triangle with its tip on the center, turned around it.
  sweep: {
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    transformOrigin: 'top',
  },
});
