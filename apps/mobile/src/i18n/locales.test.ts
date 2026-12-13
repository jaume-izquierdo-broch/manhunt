import { LANGUAGES } from '@manhunt/types';

import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import italian from './locales/it.json';
import pt from './locales/pt.json';

const LOCALES: Record<string, unknown> = { en, es, fr, de, pt, it: italian };

/** Every leaf as `path → value`, e.g. `common.cancel → "Cancel"`. */
function leaves(node: unknown, path = ''): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof node === 'string') {
    out.set(path, node);
    return out;
  }
  for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
    for (const [p, v] of leaves(child, path ? `${path}.${key}` : key))
      out.set(p, v);
  }
  return out;
}

/** The `{{placeholders}}` and `<tags>` a string relies on. */
function slots(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}|<\/?(\w+)>/g)]
    .map((m) => m[0])
    .sort();
}

const english = leaves(en);

describe('locales', () => {
  it('ships one file per supported language', () => {
    expect(Object.keys(LOCALES).sort()).toEqual([...LANGUAGES].sort());
  });

  describe.each(Object.keys(LOCALES).filter((l) => l !== 'en'))(
    '%s',
    (language) => {
      const translated = leaves(LOCALES[language]);

      it('has exactly the same keys as English', () => {
        expect([...translated.keys()].sort()).toEqual(
          [...english.keys()].sort(),
        );
      });

      it('keeps every placeholder and tag', () => {
        const broken = [...english].filter(
          ([key, text]) =>
            JSON.stringify(slots(text)) !==
            JSON.stringify(slots(translated.get(key) ?? '')),
        );
        expect(broken.map(([key]) => key)).toEqual([]);
      });

      it('translates nothing to an empty string', () => {
        expect(
          [...translated]
            .filter(([, text]) => !text.trim())
            .map(([key]) => key),
        ).toEqual([]);
      });
    },
  );
});
