import { loadEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
};

describe('loadEnv', () => {
  it('applies defaults', () => {
    const env = loadEnv(base);
    expect(env.PORT).toBe(3000);
    expect(env.REDIS_HOST).toBe('localhost');
    expect(env.RUN_MIGRATIONS).toBe(true);
    expect(env.SESSION_TTL_SECONDS).toBe(30 * 24 * 60 * 60);
  });

  it('coerces numbers and booleans from strings', () => {
    const env = loadEnv({ ...base, PORT: '8080', RUN_MIGRATIONS: 'false' });
    expect(env.PORT).toBe(8080);
    expect(env.RUN_MIGRATIONS).toBe(false);
  });

  it('fails on a non-positive SESSION_TTL_SECONDS', () => {
    expect(() => loadEnv({ ...base, SESSION_TTL_SECONDS: '0' })).toThrow(
      /SESSION_TTL_SECONDS/,
    );
  });

  it('fails without DATABASE_URL', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
  });
});

describe('CORS_ORIGIN', () => {
  it('defaults to every origin', () => {
    expect(loadEnv(base).CORS_ORIGIN).toBe(true);
  });

  it('"*" allows every origin', () => {
    expect(loadEnv({ ...base, CORS_ORIGIN: '*' }).CORS_ORIGIN).toBe(true);
  });

  it('splits a comma-separated list, ignoring spaces and empty entries', () => {
    expect(
      loadEnv({ ...base, CORS_ORIGIN: 'https://a.com, https://b.com,' })
        .CORS_ORIGIN,
    ).toEqual(['https://a.com', 'https://b.com']);
  });
});

describe('emails', () => {
  const resend = { RESEND_API_KEY: 're_test', EMAIL_FROM: 'Manhunt <a@b.c>' };

  it('are optional outside production: the codes go to the log', () => {
    const env = loadEnv(base);
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.EMAIL_FROM).toBeUndefined();
  });

  it('an empty value counts as unset', () => {
    expect(loadEnv({ ...base, RESEND_API_KEY: ' ' }).RESEND_API_KEY).toBe(
      undefined,
    );
  });

  it('are required in production', () => {
    const production = { ...base, NODE_ENV: 'production' };
    expect(() => loadEnv(production)).toThrow(/RESEND_API_KEY/);
    expect(() => loadEnv({ ...production, RESEND_API_KEY: 're_test' })).toThrow(
      /EMAIL_FROM/,
    );
    expect(loadEnv({ ...production, ...resend })).toMatchObject(resend);
  });
});
