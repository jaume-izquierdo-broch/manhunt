import * as SecureStore from 'expo-secure-store';
import { i18n } from './index';
import { useLanguage } from './language.store';

describe('useLanguage', () => {
  afterEach(async () => {
    await SecureStore.deleteItemAsync('manhunt.language');
    await i18n.changeLanguage('en');
    useLanguage.setState({ language: 'en', chosen: false });
  });

  it('follows the phone until a language is picked', async () => {
    await useLanguage.getState().restore();
    // The test phone is in English (see jest.setup).
    expect(useLanguage.getState()).toMatchObject({
      language: 'en',
      chosen: false,
    });
  });

  it('remembers the language picked, across restarts', async () => {
    await useLanguage.getState().choose('fr');
    expect(i18n.language).toBe('fr');

    await i18n.changeLanguage('en');
    useLanguage.setState({ language: 'en', chosen: false });
    await useLanguage.getState().restore();

    expect(useLanguage.getState()).toMatchObject({
      language: 'fr',
      chosen: true,
    });
    expect(i18n.language).toBe('fr');
  });

  it('ignores a stored language the app no longer has', async () => {
    await SecureStore.setItemAsync('manhunt.language', 'xx');
    await useLanguage.getState().restore();
    expect(useLanguage.getState().language).toBe('en');
  });
});
