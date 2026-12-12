import { Platform, StyleSheet, View } from 'react-native';
import type { LocationAccess } from '@/lib/location/device-location';
import { NoticeCard } from '@/features/match/components/notice-card';
import { Banner, type BannerTone, Button, spacing } from '@/ui';
import {
  useLocationAccess,
  useLocationAccessStore,
} from './location-access.store';

const android = Platform.OS === 'android';

const COPY: Record<
  Exclude<LocationAccess, 'granted'>,
  { title: string; message: string; action: string }
> = {
  askable: {
    title: 'Location needed',
    message: 'Manhunt needs your location to play.',
    action: 'Allow location',
  },
  blocked: {
    title: 'Location is off',
    message:
      'Location access is turned off for Manhunt. Turn it on in Settings to play.',
    action: 'Open settings',
  },
  servicesOff: {
    title: 'Location is off',
    message: "Your phone's location is turned off.",
    action: android ? 'Turn on location' : 'Open settings',
  },
  approximate: {
    title: 'Precise location needed',
    message:
      'Manhunt only has your approximate location, so catches can’t be checked. Allow precise location.',
    action: android ? 'Allow precise location' : 'Open settings',
  },
};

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
  const access = useLocationAccess();
  const fix = useLocationAccessStore((s) => s.fix);
  if (access === null || access === 'granted') return null;

  const copy = COPY[access];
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
