# Manhunt

A real-world GPS game of tag: **hunters** against **runners** inside a play area.

```
manhunt/
├── apps/
│   ├── mobile/         # React Native app with Expo (TypeScript)
│   └── api/            # NestJS API: REST + WebSocket (Socket.IO)
├── packages/
│   ├── types/          # Shared contracts: DTOs, zod schemas, WebSocket events
│   └── config-ts/      # Base tsconfig
├── .github/workflows/  # CI/CD
├── docker-compose.yml  # Postgres + Redis (+ the API and Caddy with the "prod" profile)
├── Caddyfile           # HTTPS in front of the API on the server
└── turbo.json          # Task pipeline and caching
```

## Running locally

You need Node 24, pnpm 11 and Docker.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env      # first time only
pnpm docker:up                              # Postgres + Redis
pnpm dev                                    # API on :3000 + Expo + shared types in watch mode
```

`pnpm dev` runs everything at once. To run the pieces separately:

```bash
pnpm --filter @manhunt/api dev              # API (applies migrations on startup)
pnpm --filter @manhunt/mobile start         # App: scan the QR code with Expo Go (same Wi-Fi)
pnpm --filter @manhunt/mobile android       # App on a running Android emulator
```

The mobile app finds the API on its own (it uses your computer's IP). Details in [apps/mobile/README.md](apps/mobile/README.md).

> **Emails.** Without a Resend key the verification codes only show up in the API's log. To email them, set `RESEND_API_KEY` and `EMAIL_FROM` in the root `.env` (copy `.env.example`): docker-compose reads it, and `pnpm dev` takes those two from it too.

> **Port already taken?** If another Postgres or service already uses 5432/6379/3000 (for example inside WSL), create a root `.env` with `DB_PORT=5433` (or `REDIS_PORT`), use that port in `DATABASE_URL` in `apps/api/.env` and, for the API, change `PORT` and `EXPO_PUBLIC_API_PORT`.

| Command                                  | What it does                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| `pnpm test`                              | Unit tests (API and mobile app)                                                    |
| `pnpm test:e2e`                          | e2e tests (full matches) against real Postgres and Redis                           |
| `pnpm lint` / `pnpm check-types`         | Lint and type checking                                                             |
| `pnpm --filter @manhunt/api db:generate` | Creates a migration after editing `apps/api/src/infrastructure/database/schema.ts` |
| `pnpm docker:up:all`                     | Builds the API image and runs everything in Docker                                 |

### Trying it by hand

- **HTTP**: open [apps/api/requests.http](apps/api/requests.http) with the VS Code _REST Client_ extension and send the requests in order, typing the verification codes from the API's log (the token, id and join code are passed along automatically).
- **A live match**: with the API running, `pnpm --filter @manhunt/api simulate` plays a full match over WebSocket (two players, a ping, a failed catch and a successful one) and narrates it in the console. If the API isn't on port 3000: `API_URL=http://localhost:3100 pnpm --filter @manhunt/api simulate`.

## Production

**Server.** Any Linux machine with Docker and a public IP (a small VPS is enough), and a domain whose DNS `A` record points to it, here `api.manhunt.run`.

1. Copy `docker-compose.yml` and `Caddyfile` to the server, next to a `.env` made from `.env.example`. In that `.env`, set `API_DOMAIN`, strong `DB_PASSWORD` and `REDIS_PASSWORD`, and `API_IMAGE=ghcr.io/<owner>/manhunt-api:latest`.
2. `docker compose --profile prod up -d`: Postgres, Redis, the API (it applies migrations on startup) and Caddy, the only service open to the internet. Caddy gets the HTTPS certificate for `API_DOMAIN` by itself (ports 80 and 443 must be open).
3. Check it: `https://<API_DOMAIN>/health`.

From then on, every push to `main` can update the server on its own: see **deploy** in [CI/CD](#cicd-githubworkflowsciyml).

**App.** Built with EAS: see [Builds](apps/mobile/README.md#builds).

## Rules

1. **Lobby (`LOBBY`)**: the host creates a lobby and shares its 6-character code. The host joins as a hunter, everyone else as a runner; the host sets the rules (area radius and timings), switches teams and kicks players. Everyone shares their location, so the lobby shows who is ready: everyone starts together, within 25 m of the host (with up to 15 m of GPS error forgiven), and runs to hide from there. The host starts the match where they stand, and that point becomes the center of the play area. A match needs at least one hunter and one runner.
2. **Hiding (`HIDING`)**: runners get a `hidingSeconds` head start.
3. **Hunt (`ACTIVE`)**: lasts `durationSeconds`.
   - Hunters see each other live; runners play alone and see no other runner.
   - As the hunt begins and then every `pingIntervalSeconds` (at least 2 pings per hunt), hunters receive the free runners' positions (`ping:reveal`) and runners are told they were seen (`ping:notice`).
   - **Catching**: every runner gets a 4-digit code when the match starts, which only they see (all different). A tagged runner taps "I've been tagged" and shows the code; the hunter types it (`catch:attempt`) and the server knows whose it is, so nobody needs to know anyone's name. The right code catches them (`player:caught`), and they **join the hunters**: from then on they get the pings and see the other hunters, and after 30 s (so a runner hiding next to them can get away) they can catch too. Each hunter has 5 wrong codes for the whole match: the 5th puts them out (`ELIMINATED`, `player:eliminated`), so guessing codes doesn't pay.
   - **Play area**: whoever leaves it gets a warning (`area:warning`) and 60 s to come back (`AREA_GRACE_SECONDS`). Meanwhile, during the hunt, the other team sees where they are (`player:exposed`). Not back in time: they're out (`ELIMINATED`). This also covers turning the app off outside.
   - **Out of the match**: an eliminated player sees only their own result, and nothing more of the match (no pings, no positions) until it ends, when they see who won.
4. **End (`FINISHED`)**: hunters win if no runner is left (caught or eliminated), and the caught runners win with them; runners win if time runs out (only those still free) or every hunter is out. The host can also end the match at any point: nobody wins.

A user can only be in one unfinished match at a time.

## REST API

Every route requires `Authorization: Bearer <token>`, except those marked 🌐. The token is an opaque session token stored in Redis (details in [apps/api/README.md](apps/api/README.md#sessions)). Errors return `{ statusCode, code, message, details? }`, where `code` is one of `ErrorCode` in `@manhunt/types`.

| Method  | Route                          | Description                                                                                                                                                                                    |
| ------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🌐 POST | `/auth/register`               | `{ username, email, password, acceptTerms: true, language? }` → `{ email, resendAfterSeconds }`, and emails a 6-digit code. Records which policy version was accepted                          |
| 🌐 POST | `/auth/verify-email`           | `{ email, code }` → `{ accessToken, user }`                                                                                                                                                    |
| 🌐 POST | `/auth/resend-code`            | `{ email }` → a new code (at most one a minute)                                                                                                                                                |
| 🌐 POST | `/auth/login`                  | `{ identifier, password }` (username **or** email) → `{ accessToken, user }`. Unverified email: `EMAIL_NOT_VERIFIED` and a new code. One device at a time: it ends the user's previous session |
| 🌐 POST | `/auth/forgot-password`        | `{ email }` → emails a code to reset the password                                                                                                                                              |
| 🌐 POST | `/auth/verify-reset-code`      | `{ email, code }` → `{ resetToken }`                                                                                                                                                           |
| 🌐 POST | `/auth/reset-password`         | `{ resetToken, password }`: sets the new password (204)                                                                                                                                        |
| GET     | `/auth/me`                     | The current user                                                                                                                                                                               |
| PATCH   | `/auth/me`                     | `{ language }`: the language of the emails                                                                                                                                                     |
| POST    | `/auth/logout`                 | Ends this session: the token stops working and its sockets are closed (204)                                                                                                                    |
| POST    | `/lobbies`                     | Creates a lobby: `{ radiusMeters?, hidingSeconds?, durationSeconds?, pingIntervalSeconds?, pingRadiusMeters? }`                                                                                |
| POST    | `/lobbies/join`                | `{ joinCode }` → joins the lobby                                                                                                                                                               |
| POST    | `/lobbies/:id/leave`           | Leave the lobby (not the host)                                                                                                                                                                 |
| DELETE  | `/lobbies/:id`                 | Close the lobby (host)                                                                                                                                                                         |
| PATCH   | `/lobbies/:id/settings`        | `{ radiusMeters, hidingSeconds, durationSeconds, pingIntervalSeconds, pingRadiusMeters }`: change the rules (host)                                                                             |
| PATCH   | `/lobbies/:id/players/:userId` | `{ team }`: switch a player's team (host)                                                                                                                                                      |
| DELETE  | `/lobbies/:id/players/:userId` | Kick a player (host)                                                                                                                                                                           |
| GET     | `/matches/current`             | `{ match }` with your unfinished match (lobby or live), or `null`                                                                                                                              |
| GET     | `/matches/:id`                 | Match details (participants only)                                                                                                                                                              |
| POST    | `/matches/:id/start`           | `{ lat, lng, accuracy? }`, the host's position: `LOBBY → HIDING` (host)                                                                                                                        |
| POST    | `/matches/:id/end`             | `HIDING/ACTIVE → FINISHED` with no winner (host)                                                                                                                                               |
| POST    | `/matches/:id/leave`           | Leave a match in progress (not the host): you're out (204)                                                                                                                                     |
| POST    | `/matches/:id/location`        | `{ lat, lng, accuracy? }`: like `location:update`, for a phone in the background                                                                                                               |
| 🌐 GET  | `/health` · `/health/live`     | Readiness (Postgres + Redis) · liveness                                                                                                                                                        |

## WebSocket (Socket.IO, namespace `/realtime`)

The app keeps one connection for the whole session: `io(URL + '/realtime', { auth: { token } })`. To follow a match (its lobby included), emit `match:subscribe` after connecting and after every reconnection. Every client event is answered with an ack: `{ ok: true, data } | { ok: false, error: { code, message } }`. The types are `ClientToServerEvents` and `ServerToClientEvents`.

**Client → server**

| Event               | Payload                                                     | Ack `data`                                                                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `match:subscribe`   | `{ matchId }`                                               | `MatchSnapshot`: the match, your team and status, other hunters, latest ping, next ping, your catch code (runners), your area deadline, the other team outside the area. Players who are out get only the match |
| `match:unsubscribe` | `{ matchId }`                                               | `null`: stops the match's events (leaving its screen)                                                                                                                                                           |
| `location:update`   | `{ lat, lng, accuracy? }` (every 3-10 s; also in the lobby) | `{ at }`                                                                                                                                                                                                        |
| `catch:attempt`     | `{ code }` (hunters)                                        | `{ runnerId, runnersRemaining }`: whose code it was                                                                                                                                                             |

**Server → client**

| Event               | To                        | When                                                                                    |
| ------------------- | ------------------------- | --------------------------------------------------------------------------------------- |
| `match:updated`     | the lobby                 | Any change (players, teams, phase, catches). Payload: the full `MatchDto`               |
| `match:closed`      | the lobby / kicked player | The host closed the lobby or kicked you                                                 |
| `player:position`   | hunters                   | Another hunter reported their position (runners see no one)                             |
| `ping:reveal`       | hunters                   | The free runners' positions + `nextPingAt`                                              |
| `ping:notice`       | runners                   | "The hunters just saw you" + `nextPingAt`                                               |
| `catch:code`        | each runner               | Your catch code, when the match starts (also in the snapshot)                           |
| `player:caught`     | the lobby                 | A catch: the runner joins the hunters (`runnerId`, `hunterId`, `runnersRemaining`)      |
| `player:eliminated` | the lobby                 | Someone is out (`userId`, `team`, `reason`: `WRONG_CODES`, `LEFT_AREA` or `LEFT_MATCH`) |
| `area:warning`      | that player               | You left the area: come back before `eliminatesAt` (`null`: back inside)                |
| `player:exposed`    | the other team            | During the hunt, where a player outside the area is (`position: null` when back)        |
| `match:finished`    | the lobby                 | `winnerTeam` (`null` if the host ended it)                                              |

Times always travel as absolute ISO dates (`hidingEndsAt`, `endsAt`, `nextPingAt`); clients compute their own countdowns.

## API architecture

Folder structure, what each file is responsible for, and the life of a match: [apps/api/README.md](apps/api/README.md).

## CI/CD (`.github/workflows/ci.yml`)

1. **quality**: lint, types, unit tests and build for the API.
2. **mobile**: lint, types and tests for the app.
3. **e2e**: full matches against Postgres and Redis services.
4. **docker**: builds the image; on `main` it's pushed to `ghcr.io/<owner>/manhunt-api` (`latest` and `sha-xxxxxxx`).
5. **deploy** (optional): enabled by defining the GitHub variables `DEPLOY_HOST`, `DEPLOY_USER` and `DEPLOY_PATH` and the secret `DEPLOY_SSH_KEY`. It SSHes into the server and runs `docker compose pull && up -d`. The server needs `docker-compose.yml` and a `.env` (see `.env.example`).
