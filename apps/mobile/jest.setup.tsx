// Stand-ins for native modules that don't exist in the test environment.

// Tests read the English texts, whatever the machine's language.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-US', languageCode: 'en' }],
}));
// The translations, as the app loads them at startup.
import '@/i18n';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
  getStringAsync: jest.fn(async () => ''),
}));

jest.mock('expo-location', () => {
  const granted = { status: 'granted', canAskAgain: true };
  return {
    Accuracy: { High: 4, Balanced: 3 },
    ActivityType: { Fitness: 3 },
    startLocationUpdatesAsync: jest.fn(async () => undefined),
    stopLocationUpdatesAsync: jest.fn(async () => undefined),
    hasStartedLocationUpdatesAsync: jest.fn(async () => false),
    requestForegroundPermissionsAsync: jest.fn(async () => granted),
    getForegroundPermissionsAsync: jest.fn(async () => granted),
    hasServicesEnabledAsync: jest.fn(async () => true),
    enableNetworkProviderAsync: jest.fn(async () => undefined),
    getLastKnownPositionAsync: jest.fn(async () => null),
    getCurrentPositionAsync: jest.fn(async () => ({
      coords: { latitude: 41.387, longitude: 2.17, accuracy: 5 },
      timestamp: Date.now(),
    })),
    watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
  };
});

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
}));

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

jest.mock('react-native-maps', () => {
  const { View } =
    jest.requireActual<typeof import('react-native')>('react-native');
  const { useImperativeHandle } =
    jest.requireActual<typeof import('react')>('react');
  const Stub = (props: object) => <View {...props} />;
  /** The camera moves the tests can check: `mapCamera` from 'react-native-maps'. */
  const mapCamera = { animateCamera: jest.fn(), animateToRegion: jest.fn() };
  const MapView = ({ ref, ...props }: { ref?: React.Ref<unknown> }) => {
    useImperativeHandle(ref, () => mapCamera);
    return <View {...props} />;
  };
  return {
    __esModule: true,
    default: MapView,
    Marker: Stub,
    Circle: Stub,
    mapCamera,
  };
});
