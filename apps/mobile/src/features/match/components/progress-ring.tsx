import { StyleSheet, View } from 'react-native';

/**
 * A ring that fills clockwise from the top, drawn with plain views (two
 * clipped half rings, one per side), so it needs no drawing library.
 */
export function ProgressRing({
  size,
  stroke,
  progress,
  color,
  trackColor,
}: {
  size: number;
  stroke: number;
  /** From 0 (empty) to 1 (full). */
  progress: number;
  color: string;
  trackColor: string;
}) {
  const p = Math.min(1, Math.max(0, progress));
  // The right half shows the first 50%, the left half the rest.
  const right = Math.min(p, 0.5) * 360;
  const left = Math.max(p - 0.5, 0) * 360;

  // Top + right borders colored: a half ring centered at 45° (1:30). Turned
  // by +45° it is the right half; by +225° it is the left half, and from
  // there each degree turned shows one more degree of the ring.
  const half = (rotation: number, onLeft: boolean) => (
    <View
      style={[
        styles.clip,
        { width: size / 2, height: size, left: onLeft ? 0 : size / 2 },
      ]}
    >
      <View
        style={{
          position: 'absolute',
          left: onLeft ? 0 : -size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: 'transparent',
          borderTopColor: color,
          borderRightColor: color,
          transform: [{ rotate: `${rotation}deg` }],
        }}
      />
    </View>
  );

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}
    >
      <View
        style={[
          styles.track,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: stroke,
            borderColor: trackColor,
          },
        ]}
      />
      {p > 0 ? half(225 + right, false) : null}
      {p > 0.5 ? half(45 + left, true) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { position: 'absolute' },
  clip: { position: 'absolute', top: 0, overflow: 'hidden' },
});
