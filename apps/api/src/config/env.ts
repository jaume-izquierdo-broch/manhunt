import { Inject } from '@nestjs/common';
import { z } from 'zod';

/** Unset, or empty in `.env` (`KEY=`): undefined either way. */
const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined);

/** Validated once at startup: the API refuses to start if anything is invalid. */
export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3000),

    DATABASE_URL: z.url(),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    RUN_MIGRATIONS: z.stringbool().default(true),

    REDIS_HOST: z.string().default('localhost'),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_PASSWORD: z.string().optional(),

    /** Sliding: every request extends the session. */
    SESSION_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(60 * 60 * 24 * 30),

    /** Time a player outside the play area has to come back before they're out. */
    AREA_GRACE_SECONDS: z.coerce.number().int().positive().default(60),

    /** "*" → true (any origin), else a comma-separated list. Browsers only. */
    CORS_ORIGIN: z
      .string()
      .default('*')
      .transform((v) =>
        v.trim() === '*'
          ? true
          : v
              .split(',')
              .map((o) => o.trim())
              .filter((o) => Boolean(o)),
      ),

    /**
     * Resend's key (resend.com, "sending access" is enough). Without it the
     * codes only go to the server's log: fine in development, refused in
     * production.
     */
    RESEND_API_KEY: optionalText,
    /** Sender of the emails, on a domain verified in Resend. */
    EMAIL_FROM: optionalText,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    for (const key of ['RESEND_API_KEY', 'EMAIL_FROM'] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'Required in production, to email the codes',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** DI token for the validated env, provided by ConfigModule. */
export const ENV = Symbol('ENV');
/** `constructor(@InjectEnv() env: Env)` */
export const InjectEnv = () => Inject(ENV);

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return parsed.data;
}

/** Loads `.env` if present (in Docker and CI there is none). */
export function loadDotEnvFile(path = '.env'): void {
  try {
    process.loadEnvFile(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}
