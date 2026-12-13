import { Image, StyleSheet } from 'react-native';
import { HEADER_SIZE, HeaderButton, PageHeader } from '@/ui';
import { useTranslation } from 'react-i18next';

/** The same header as every other page, with the logo in place of the back button. */
export function HomeHeader({ onSettings }: { onSettings: () => void }) {
  const { t } = useTranslation();
  return (
    <PageHeader
      title="Manhunt"
      leading={
        <Image
          source={require('@/assets/images/logo.png')}
          style={styles.logo}
          accessible={false}
        />
      }
      trailing={
        <HeaderButton
          icon="options-outline"
          label={t('settings.title')}
          onPress={onSettings}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  // Round, so only the crosshair shows.
  logo: {
    width: HEADER_SIZE,
    height: HEADER_SIZE,
    borderRadius: HEADER_SIZE / 2,
  },
});
