import { Linking } from 'react-native';

/** The privacy policy and terms of use, published on the website. */
export const LEGAL_URL = 'https://manhunt.run/legal';

/** Opens the privacy policy and terms in the browser. */
export function openLegal() {
  void Linking.openURL(LEGAL_URL);
}
