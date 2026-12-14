import { LANGUAGES } from '@manhunt/types';
import { verificationEmail } from './verification-email.js';

describe('verificationEmail', () => {
  it.each(LANGUAGES)('is written in %s, for both purposes', (language) => {
    const verify = verificationEmail('042517', 'verify', language);
    const reset = verificationEmail('042517', 'reset', language);

    expect(verify.subject).not.toBe(reset.subject);
    for (const email of [verify, reset]) {
      expect(email.text).toContain('042517');
      expect(email.text).toContain('10');
      expect(email.html).toContain('042517');
      expect(email.html).toContain(`<html lang="${language}">`);
    }
  });

  it('escapes the copy in the HTML', () => {
    // The Italian copy has apostrophes ("nell'app").
    const { html } = verificationEmail('123456', 'verify', 'it');
    expect(html).toContain('nell&#39;app');
    expect(html).not.toContain("nell'app");
  });
});
