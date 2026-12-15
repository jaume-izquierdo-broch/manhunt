import { defineConfig } from 'drizzle-kit';
import { loadRootEnvFile, localDatabaseUrl } from './src/config/env.js';

loadRootEnvFile();

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/infrastructure/database/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? localDatabaseUrl(process.env),
  },
  strict: true,
  verbose: true,
});
