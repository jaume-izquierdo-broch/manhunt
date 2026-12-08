import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useThemeColors } from '@/ui';

const OUTER = 84;
const INNER = 48;
const RING_WIDTH = 2;
/** The sweep: a triangle with its tip at the center, cut round by the outer ring. */
const SWEEP_LENGTH = OUTER + 8;
const SWEEP_ANGLE = 55;
/** Where the sweep points, clockwise from straight down. */
const SWEEP_ROTATION = 48;

/** Dots as offsets from the center. */
const RUNNERS = [
  { x: -36, y: -26 },
  { x: -50, y: 42 },
];

/** A decorative radar: a hunter in the middle, two runners and the sweep. */
export function Radar({ style }: { style?: ViewStyle }) {
  const c = useThemeColors();
  const halfBase = SWEEP_LENGTH * Math.tan(((SWEEP_ANGLE / 2) * Math.PI) / 180);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.box, style]}
    >
      <View
        style={[styles.ring, styles.outer, { borderColor: `${c.primary}80` }]}
      >
        <View
          style={[
            styles.sweep,
            {
              left: OUTER - RING_WIDTH - halfBase,
              borderLeftWidth: halfBase,
              borderRightWidth: halfBase,
              borderBottomWidth: SWEEP_LENGTH,
              borderBottomColor: `${c.primary}38`,
              transform: [{ rotate: `${SWEEP_ROTATION}deg` }],
            },
          ]}
        />
      </View>
      <View
        style={[styles.ring, styles.inner, { borderColor: `${c.primary}99` }]}
      />
      {RUNNERS.map((p) => (
        <Dot key={`${p.x},${p.y}`} x={p.x} y={p.y} size={14} color={c.runner} />
      ))}
      <Dot x={0} y={0} size={34} color={`${c.primary}40`} />
      <Dot x={0} y={0} size={18} color={c.primary} />
    </View>
  );
}

function Dot({
  x,
  y,
  size,
  color,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
}) {
  return (
    <View
      style={[
        styles.dot,
        {
          left: OUTER + x - size / 2,
          top: OUTER + y - size / 2,
          width: size,
          height: size,
          backgroundColor: color,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  box: { width: OUTER * 2, height: OUTER * 2 },
  ring: { position: 'absolute', borderWidth: RING_WIDTH, borderRadius: 999 },
  outer: {
    left: 0,
    top: 0,
    width: OUTER * 2,
    height: OUTER * 2,
    overflow: 'hidden',
  },
  inner: {
    left: OUTER - INNER,
    top: OUTER - INNER,
    width: INNER * 2,
    height: INNER * 2,
  },
  sweep: {
    position: 'absolute',
    // Measured from inside the ring's border, so the tip sits on the center.
    top: OUTER - RING_WIDTH,
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    transformOrigin: 'top',
  },
  dot: { position: 'absolute', borderRadius: 999 },
});
