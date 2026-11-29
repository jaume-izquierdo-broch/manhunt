import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json, plus what comes from the environment: the Google Maps key for
 * Android (Expo Go brings its own; a real build needs ours). In EAS these
 * are the variables of the build's environment, never files in the repo.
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
  if (
    process.env.EAS_BUILD_PLATFORM === 'android' &&
    !process.env.GOOGLE_MAPS_ANDROID_API_KEY
  ) {
    throw new Error(
      'GOOGLE_MAPS_ANDROID_API_KEY is missing: the map would crash',
    );
  }
}
