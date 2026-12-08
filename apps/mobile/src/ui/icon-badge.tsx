import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from './icon';
import { radius, type ThemeColors } from './theme';
import { useThemeColors } from './use-theme';

/**
 * An icon on a rounded square, for list rows and cards: tinted by default,
 * or `solid` (filled with the color, the icon in `iconColor`).
 */
export function IconBadge({
  name,
  color = 'primary',
  size = 40,
  solid = false,
  iconColor = 'onPrimary',
}: {
  name: IconName;
  color?: keyof ThemeColors;
  size?: number;
  solid?: boolean;
  iconColor?: keyof ThemeColors;
}) {
  const c = useThemeColors();
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          // Tinted: the same color at 15% opacity (8-digit hex: "26" = 0.15).
          backgroundColor: solid ? c[color] : `${c[color]}26`,
        },
      ]}
    >
      <Icon
        name={name}
        color={solid ? iconColor : color}
        size={Math.round(size * 0.55)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
