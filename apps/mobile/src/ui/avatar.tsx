import { StyleSheet, View } from 'react-native';
import { AppText } from './app-text';
import { fonts, radius, type ThemeColors } from './theme';
import { useThemeColors } from './use-theme';

/**
 * A round avatar with the first letter of the name: filled with the color, or
 * `outline` (a ring in the color, for players in a team).
 */
export function Avatar({
  name,
  size = 40,
  color = 'primary',
  outline = false,
}: {
  name: string;
  size?: number;
  color?: keyof ThemeColors;
  outline?: boolean;
}) {
  const c = useThemeColors();
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size },
        outline
          ? {
              // 8-digit hex: "29" = 16% opacity.
              backgroundColor: `${c[color]}29`,
              borderWidth: 2,
              borderColor: c[color],
            }
          : { backgroundColor: c[color] },
      ]}
    >
      <AppText
        tone="onPrimary"
        style={
          outline
            ? {
                color: c[color],
                fontFamily: fonts.display,
                fontSize: size * 0.5,
                lineHeight: size * 0.6,
              }
            : {
                fontSize: size * 0.42,
                lineHeight: size * 0.52,
                fontWeight: '700',
              }
        }
      >
        {name.charAt(0).toUpperCase()}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
