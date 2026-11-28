// Locally this reads apps/api/.env; in CI the variables come from the workflow.
try {
  process.loadEnvFile('.env');
} catch {
  // No .env file.
}
process.env.NODE_ENV = 'test';
// A short grace so the tests can see someone put out for leaving the area.
process.env.AREA_GRACE_SECONDS = '2';
