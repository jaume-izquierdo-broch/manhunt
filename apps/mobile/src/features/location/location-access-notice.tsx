import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { LocationAccess } from '@/lib/location/device-location';
import { NoticeCard } from '@/features/match/components/notice-card';
import { Banner, type BannerTone, Button, spacing } from '@/ui';
import {
  useLocationAccess,
  useLocationAccessStore,
} from './location-access.store';

const android = Platform.OS === 'android';

/** Each case's texts are under `location.<title|message|action>.<access>`. */
type MissingAccess = Exclude<LocationAccess, 'granted'>;

/** The button's text: Android can fix some cases from the app. */
const actionKey = (access: MissingAccess) =>
  android && (access === 'servicesOff' || access === 'approximate')
    ? (`location.action.${access}Android` as const)
    : (`location.action.${access}` as const);

interface LocationAccessNoticeProps {
  tone?: BannerTone;
  /** Replaces the message while the dialog can still be shown, to explain why now. */
  askMessage?: string;
  /** In a match: the same card as the other notices, instead of a banner. */
  card?: boolean;
}

/** Why the location isn't available, and the one button that fixes it. Nothing once it is. */
export function LocationAccessNotice({
  tone = 'info',
  askMessage,
  card = false,
}: LocationAccessNoticeProps) {
  const { t } = useTranslation();
  const access = useLocationAccess();
  const fix = useLocationAccessStore((s) => s.fix);
  if (access === null || access === 'granted') return null;

  const copy = {
    title: t(`location.title.${access}`),
    message: t(`location.message.${access}`),
    action: t(actionKey(access)),
  };
  const message =
    access === 'askable' && askMessage ? askMessage : copy.message;

  if (card) {
    return (
      <NoticeCard
        icon="location-outline"
        color="primary"
        title={copy.title}
        detail={message}
        when={null}
        action={{ title: copy.action, onPress: () => void fix() }}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Banner tone={tone} message={message} />
      <Button
        title={copy.action}
        variant="secondary"
        compact
        onPress={() => void fix()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
});
