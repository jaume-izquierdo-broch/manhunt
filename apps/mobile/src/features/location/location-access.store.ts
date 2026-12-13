import { useEffect } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';
import { create } from 'zustand';
import {
  askForLocation,
  type LocationAccess,
  readLocationAccess,
  turnOnLocationServices,
} from '@/lib/location/device-location';
import { i18n } from '@/i18n';

interface LocationAccessStore {
  access: LocationAccess | null;
  refresh: () => Promise<void>;
  /** The system dialog, if the phone still shows it; otherwise it answers at once. */
  ask: () => Promise<void>;
  fix: () => Promise<void>;
}

export const useLocationAccessStore = create<LocationAccessStore>()(
  (set, get) => ({
    access: null,

    refresh: async () => {
      const access = await readLocationAccess().catch(() => get().access);
      set({ access });
    },

    ask: async () => {
      const access = await askForLocation().catch(() => get().access);
      set({ access });
    },

    fix: async () => {
      const android = Platform.OS === 'android';
      switch (get().access) {
        case null:
        case 'askable':
          await get().ask();
          return;
        case 'approximate':
          if (android) await get().ask();
          else await Linking.openSettings();
          return;
        case 'servicesOff':
          if (android) {
            await turnOnLocationServices().catch(() => undefined);
            await get().refresh();
          } else {
            await Linking.openSettings();
          }
          return;
        case 'blocked':
          // It may be stale (see `mayAsk`): only go to the settings if it isn't.
          await get().ask();
          if (get().access === 'blocked') await Linking.openSettings();
          return;
        case 'granted':
          return;
      }
    },
  }),
);

// Coming back to the app (from its settings, for instance) reads it again.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void useLocationAccessStore.getState().refresh();
});

/** The location access, read when the component mounts and whenever the app comes back. */
export function useLocationAccess(): LocationAccess | null {
  const access = useLocationAccessStore((s) => s.access);
  useEffect(() => {
    void useLocationAccessStore.getState().refresh();
  }, []);
  return access;
}

const current = () => useLocationAccessStore.getState().access;

/**
 * "Blocked" is only what the phone answered the last time the app asked: it
 * isn't updated when the user allows it in the settings (or resets it). So
 * it's worth asking anyway; if it really is blocked, the phone answers at once
 * without showing anything.
 */
const mayAsk = (access: LocationAccess | null) =>
  access === null || access === 'askable' || access === 'blocked';

/** On opening the app: the system dialog, if it can still be shown. Refusing it blocks nothing yet. */
export async function offerLocation(): Promise<void> {
  const store = useLocationAccessStore.getState();
  await store.refresh();
  if (mayAsk(current())) await store.ask();
}

/** Only the phone's settings can fix it: the app can't show a dialog for it. */
const onlySettingsCanFix = (access: LocationAccess | null) =>
  access === 'blocked' ||
  (Platform.OS !== 'android' &&
    (access === 'servicesOff' || access === 'approximate'));

/**
 * Before entering a match: whether the precise location is on. If not, it
 * shows the dialog that fixes it, once, and checks again; when only the
 * settings can, it says so and offers to open them.
 */
export async function ensurePreciseLocation(): Promise<boolean> {
  const store = useLocationAccessStore.getState();
  await store.refresh();
  if (current() === 'granted') return true;

  const before = current();
  if (mayAsk(before)) {
    await store.ask();
    if (current() === 'granted') return true;
    // If the dialog showed and the user said no, leave it there. Only a block
    // that was already there (no dialog showed) is worth pointing at Settings.
    const stillBlocked = before === 'blocked' && current() === 'blocked';
    if (!stillBlocked && current() !== 'servicesOff') return false;
  }

  if (onlySettingsCanFix(current())) {
    Alert.alert(
      i18n.t('location.title.askable'),
      i18n.t('location.neededAlert'),
      [
        { text: i18n.t('common.notNow'), style: 'cancel' },
        {
          text: i18n.t('location.action.blocked'),
          onPress: () => void Linking.openSettings(),
        },
      ],
    );
    return false;
  }

  await store.fix();
  return current() === 'granted';
}

/** Whether positions can be read (an approximate one still counts). */
export const canLocate = (access: LocationAccess | null) =>
  access === 'granted' || access === 'approximate';
