import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AuthResponse, Language } from '@manhunt/types';
import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Redis } from 'ioredis';
import type pg from 'pg';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { setupApp } from '../../src/app.setup.js';
import { PG_POOL } from '../../src/infrastructure/database/database.tokens.js';
import { REDIS } from '../../src/infrastructure/redis/redis.tokens.js';
import { VerificationCodeSender } from '../../src/modules/auth/verification-code.sender.js';
import type { CodePurpose } from '../../src/modules/auth/verification-code.store.js';
import { type ClientSocket, connectSocket } from './socket.js';

export const PASSWORD = 'correct-horse-battery';

/** Reference point for test coordinates. */
export const ORIGIN = { lat: 41.387, lng: 2.17 };

/** ~111 km per degree of latitude. */
export const metersNorth = (meters: number) => ({
  lat: ORIGIN.lat + meters / 111_000,
  lng: ORIGIN.lng,
});

export const uniqueName = (prefix: string) =>
  `${prefix}_${randomBytes(5).toString('hex')}`;

/** A valid `POST /auth/register` body for the given username. */
export const registration = (username: string) => ({
  username,
  email: `${username}@test.manhunt`,
  password: PASSWORD,
  acceptTerms: true,
});

/** Keeps the codes the API sends instead of logging them, so tests can type them. */
class CapturingCodeSender extends VerificationCodeSender {
  readonly sent: {
    email: string;
    code: string;
    purpose: CodePurpose;
    language: Language;
  }[] = [];
  private failures = 0;

  send(
    email: string,
    code: string,
    purpose: CodePurpose,
    language: Language,
  ): Promise<void> {
    if (this.failures > 0) {
      this.failures--;
      return Promise.reject(new Error('The email provider is down'));
    }
    this.sent.push({ email, code, purpose, language });
    return Promise.resolve();
  }

  /** The next email fails, as if the provider were down. Nothing is kept. */
  failNext(): void {
    this.failures++;
  }

  private to(email: string, purpose: CodePurpose) {
    return this.sent.filter(
      (s) => s.email === email.toLowerCase() && s.purpose === purpose,
    );
  }

  /** The last code of that kind sent to that email (sign-up by default). */
  lastCode(email: string, purpose: CodePurpose = 'verify'): string | undefined {
    return this.to(email, purpose).at(-1)?.code;
  }

  count(email: string, purpose: CodePurpose = 'verify'): number {
    return this.to(email, purpose).length;
  }
}

export type ApiClient = ReturnType<typeof apiClient>;

function apiClient(app: INestApplication, token?: string) {
  const server = app.getHttpServer();
  const withAuth = (req: request.Test) =>
    token ? req.set('Authorization', `Bearer ${token}`) : req;
  return {
    get: (url: string) => withAuth(request(server).get(url)),
    post: (url: string, body?: object) =>
      withAuth(request(server).post(url)).send(body),
    patch: (url: string, body: object) =>
      withAuth(request(server).patch(url)).send(body),
    delete: (url: string) => withAuth(request(server).delete(url)),
  };
}

export interface TestPlayer extends AuthResponse {
  api: ApiClient;
  connect: () => Promise<ClientSocket>;
}

/**
 * Boots the full API (against real Postgres and Redis) once per test file and
 * disconnects any open sockets after each test.
 */
export function useTestApp() {
  let app: INestApplication;
  let baseUrl = '';
  const sockets: ClientSocket[] = [];
  const codes = new CapturingCodeSender();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(VerificationCodeSender)
      .useValue(codes)
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect();
  });

  afterAll(async () => {
    await app?.close();
  });

  const connect = async (token: string) => {
    const socket = await connectSocket(baseUrl, token);
    sockets.push(socket);
    return socket;
  };

  return {
    /** An HTTP client without a token. */
    anonymous: () => apiClient(app),
    connect,

    /** Raw SQL, to set up states the API can't reach on demand. */
    query: (text: string, params: unknown[] = []) =>
      app.get<pg.Pool>(PG_POOL).query(text, params),

    /** Raw Redis, for the same reason. */
    get redis() {
      return app.get<Redis>(REDIS);
    },

    /** The verification codes the API has sent. */
    codes,

    /**
     * Registers a new user, verifies their email and returns their token, an
     * HTTP client and a socket connector.
     */
    async register(prefix = 'user'): Promise<TestPlayer> {
      const body = registration(uniqueName(prefix));
      await apiClient(app).post('/auth/register', body).expect(201);
      const res = await apiClient(app)
        .post('/auth/verify-email', {
          email: body.email,
          code: codes.lastCode(body.email),
        })
        .expect(200);
      const auth = res.body as AuthResponse;
      return {
        ...auth,
        api: apiClient(app, auth.accessToken),
        connect: () => connect(auth.accessToken),
      };
    },
  };
}
