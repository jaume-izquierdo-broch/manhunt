import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json, plus the Google Maps key for Android (Expo Go brings its own; a
 * real build needs ours). It's a secret, so it lives in the EAS environment,
 * never in the repo; the API address is public and set in eas.json.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  if (process.env.EAS_BUILD === 'true') checkReleaseEnv();
  return {
    ...(config as ExpoConfig),
    plugins: [
      ...(config.plugins ?? []),
      [
        'react-native-maps',
        { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY },
      ],
    ],
  };
};

/** A build without these would install fine and then fail on every phone. */
function checkReleaseEnv() {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl?.startsWith('https://')) {
    throw new Error(
      'EXPO_PUBLIC_API_URL must be the https:// address of the API',
    );
  }
  if (new URL(apiUrl).hostname.endsWith('example.com')) {
    throw new Error(
      'EXPO_PUBLIC_API_URL is still the placeholder: set the real API in eas.json',
    );
  }
  if (
    process.env.EAS_BUILD_PLATFORM === 'android' &&
    !process.env.GOOGLE_MAPS_ANDROID_API_KEY
  ) {
    throw new Error(
      'GOOGLE_MAPS_ANDROID_API_KEY is missing: the map would crash',
    );
  }
}
