import { i18n } from './index';

/** Something that failed with one of our error codes (an API or game error). */
interface CodedError {
  code: string;
  details?: unknown;
}

const hasCode = (error: unknown): error is CodedError =>
  typeof (error as { code?: unknown } | null)?.code === 'string';

/** What the wording of some errors needs from their details. */
function errorValues(details: unknown): Record<string, unknown> {
  const d = (details ?? {}) as Record<string, unknown>;
  const values: Record<string, unknown> = {};
  for (const field of ['attemptsLeft', 'triesLeft', 'secondsLeft']) {
    if (typeof d[field] === 'number') values.count = d[field];
  }
  if (Array.isArray(d.players)) {
    values.players = (
      d.players as {
        username: string;
        reason: string;
        distanceMeters: number | null;
      }[]
    )
      .map((p) =>
        p.reason === 'far'
          ? i18n.t('errors.playerFar', {
              name: p.username,
              meters: p.distanceMeters,
            })
          : i18n.t('errors.playerNoLocation', { name: p.username }),
      )
      .join('; ');
  }
  return values;
}

/**
 * A message for any caught error, in the app's language: from its code when
 * we know it (the server's own text is English), else a generic one.
 */
export function errorMessage(error: unknown): string {
  if (hasCode(error)) {
    const key = `errors.${error.code}`;
    const values = errorValues(error.details);
    // With the values: a plural key ("_one" / "_other") only exists with a count.
    if (i18n.exists(key, values)) {
      return i18n.t(key as 'errors.UNEXPECTED', values);
    }
  }
  return i18n.t('errors.UNEXPECTED');
}

/**
 * A validation message from a shared schema (a key, see `@manhunt/types`),
 * with the limit that was broken.
 */
export function validationMessage(issue: {
  message: string;
  minimum?: unknown;
  maximum?: unknown;
}): string {
  // Password feedback carries its full key ("password.warnings.common").
  const key = issue.message.includes('.')
    ? issue.message
    : `validation.${issue.message}`;
  if (!i18n.exists(key)) return i18n.t('validation.invalid');
  return i18n.t(key as 'validation.invalid', {
    min: Number(issue.minimum),
    max: Number(issue.maximum),
  });
}
