import { defineConfig } from 'vitest/config';

// Needs Postgres and Redis running (`pnpm docker:up`, or the CI services).
export default defineConfig({
  test: {
    globals: true,
    include: ['test/**/*.e2e-spec.ts'],
    setupFiles: ['./test/setup-env.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
