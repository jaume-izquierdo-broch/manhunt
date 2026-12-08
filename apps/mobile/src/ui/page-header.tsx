import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './app-text';
import { Icon } from './icon';
import { fonts, radius } from './theme';
import { useThemeColors } from './use-theme';

/** A screen's own header, in place of the native one: back button and a big title. */
export function PageHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const c = useThemeColors();
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={6}
        onPress={onBack}
        style={({ pressed }) => [
          styles.back,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <Icon name="arrow-back" size={22} />
      </Pressable>
      <AppText accessibilityRole="header" style={styles.title}>
        {title.toUpperCase()}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  back: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 2,
  },
});
