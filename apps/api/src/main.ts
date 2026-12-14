import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';
import { loadDotEnvFile, loadEnv, loadRootEnvFile } from './config/env.js';

loadDotEnvFile();
loadRootEnvFile();
// Needed before Nest exists (logger). ConfigModule validates it again for DI,
// since the e2e tests build AppModule without this file.
const env = loadEnv();

async function bootstrap() {
  const isProduction = env.NODE_ENV === 'production';
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({ json: isProduction, colors: !isProduction }),
  });
  setupApp(app);
  await app.listen(env.PORT, '0.0.0.0');
}

await bootstrap();
