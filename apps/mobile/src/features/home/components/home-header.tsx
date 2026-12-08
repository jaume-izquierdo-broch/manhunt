import { Image, StyleSheet, View } from 'react-native';
import { AppText, IconButton, fonts } from '@/ui';

/** The brand on the left and the settings button on the right. */
export function HomeHeader({ onSettings }: { onSettings: () => void }) {
  return (
    <View style={styles.header}>
      <Image
        source={require('@/assets/images/logo.png')}
        style={styles.logo}
        accessible={false}
      />
      <AppText accessibilityRole="header" style={styles.brand}>
        MANHUNT
      </AppText>
      <IconButton
        icon="options-outline"
        label="Settings"
        color="text"
        size={48}
        onPress={onSettings}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  // Round, so only the crosshair shows.
  logo: { width: 44, height: 44, borderRadius: 22 },
  brand: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 2,
  },
});
