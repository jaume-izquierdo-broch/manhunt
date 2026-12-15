import { loadRootEnvFile } from '../src/config/env.js';

// Locally reads the root .env; in CI the variables come from the workflow.
loadRootEnvFile();
process.env.NODE_ENV = 'test';
// Short grace so the tests can see a player put out for leaving the area.
process.env.AREA_GRACE_SECONDS = '2';
