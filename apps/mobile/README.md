# @manhunt/mobile

The Manhunt app, built with Expo (React Native), for iOS and Android only. Develop on a real phone with **Expo Go** or on an Android Studio emulator.

## Getting started

1. Start the API (see the [main README](../../README.md)): `pnpm docker:up`, then `pnpm --filter @manhunt/api dev`.
2. Start the app:
   ```bash
   pnpm --filter @manhunt/mobile start
   ```
3. Scan the QR code with Expo Go (Android) or the camera (iOS). The phone and the computer must be on the **same Wi-Fi**. For an Android emulator, use `pnpm --filter @manhunt/mobile android`.

**Which API does the app call?** No setup needed: it uses the IP of the machine running `expo start` and port 3000. Override it in `apps/mobile/.env` (see `.env.example`):

| Variable               | When to use it                                  |
| ---------------------- | ----------------------------------------------- |
| `EXPO_PUBLIC_API_PORT` | The API isn't on port 3000 (e.g. `PORT=3100`)   |
| `EXPO_PUBLIC_API_URL`  | You use `expo start --tunnel` or a deployed API |

> On Windows, if the phone can't connect, allow Node.js through the firewall for private networks.

## Structure

One folder per part of the app you can see. Inside each folder, the file name says what it is:

| Suffix         | What it holds                                               |
| -------------- | ----------------------------------------------------------- |
| `*-screen.tsx` | A whole screen (a route in `app/` points to it)             |
| `*.api.ts`     | Calls to the REST API                                       |
| `*.queries.ts` | React Query hooks over those calls (cache, loading, errors) |
| `*.store.ts`   | State shared by several components (Zustand)                |
| `use-*.ts`     | A hook with one job (connect to the match, track the GPS…)  |
| `components/`  | Pieces used only by that feature's screens                  |
| `*.test.ts(x)` | Tests, next to the file they test                           |

```
src/
├── app/                       Routes (Expo Router). One line each: URL → screen
│   ├── _layout.tsx            Loads the session and decides: (auth) or (app)
│   ├── (auth)/                login, register, verify-email, forgot-password, new-password
│   └── (app)/                 index (home), join, match/[id], settings, rules
│
├── features/
│   ├── auth/                  Who is signed in
│   │   ├── session.store.ts   ★ The session in memory: logIn, register, verifyEmail, logOut, expire
│   │   ├── session-storage.ts The session saved on the phone (SecureStore, encrypted)
│   │   ├── auth.api.ts        /auth endpoints: sign-up, email codes, login, password reset
│   │   ├── auth-screen.tsx    Login and sign-up screen
│   │   ├── verify-email-screen.tsx, forgot-password-screen.tsx, new-password-screen.tsx
│   │   └── components/        The two forms
│   │
│   ├── home/                  Home: your match, create / join, how to play, the rules
│   │
│   ├── match/                 One match, from the lobby to the results
│   │   ├── match-screen.tsx   ★ match/[id]: follows the match and shows the lobby,
│   │   │                        PlayScreen or ResultsScreen depending on the status
│   │   ├── match.store.ts     ★ Everything about the match on screen + its actions
│   │   ├── use-match-connection.ts  Subscribes; server event → store action
│   │   ├── use-location-tracking.ts GPS → store, and position → server
│   │   ├── background-location.ts   Keeps sending it with the phone locked
│   │   ├── play-screen.tsx    Hiding and hunt: map, HUD, catches
│   │   ├── results-screen.tsx Who won
│   │   ├── match.api.ts       /matches endpoints, and their hooks in match.queries.ts
│   │   ├── match-navigation.ts  Open a match, back home
│   │   ├── components/        Map, HUD, catch panel, player row…
│   │   └── rules/             Pure match logic: distances, timers, players
│   │
│   ├── lobby/                 What only happens before the match starts
│   │   ├── lobby-screen.tsx   ★ Code, teams, rules, who is ready, Start
│   │   ├── join-lobby-screen.tsx  Join with a code
│   │   ├── lobby.api.ts       /lobbies endpoints, and their hooks in lobby.queries.ts
│   │   ├── readiness.ts       Who can start from where they are
│   │   ├── match-settings.ts  Rule ranges and how they fit together
│   │   └── components/        Invite code, teams, rules grid
│   │
│   ├── realtime/              The socket to the server, open for the whole session
│   │   ├── use-realtime-connection.ts ★ Opens/closes it, background, session ended
│   │   ├── realtime.store.ts  The socket and its status (connected, reconnecting…)
│   │   └── socket.ts          Typed Socket.IO client
│   │
│   ├── location/              Location access: allowed, blocked, GPS off, approximate…
│   │   ├── location-access.store.ts  Read on use and on returning to the app; `fix()`
│   │   └── location-access-notice.tsx The message + the one button that fixes it
│   │
│   ├── settings/              Profile, language, privacy, log out
│   └── legal/                 Link to the privacy policy and terms, on the website
│
├── i18n/                      Translations (six languages) and the language in use
├── lib/                       Technical building blocks, no match logic
│   ├── http/                  HTTP client + ApiError
│   ├── location/              Location permission and GPS readings
│   ├── query-client.ts        React Query cache
│   ├── use-form.ts, forms.ts  Forms validated with the shared zod schemas
│   └── config.ts, format.ts, haptics.ts
│
├── ui/                        Design system: theme, Button, Card, ListRow, Icon…
└── test-utils/                Fixtures and helpers to fill the stores in tests
```

## Where the data lives

Each kind of state lives in one place:

| Kind                   | Example                     | Where                         | How you read it                          |
| ---------------------- | --------------------------- | ----------------------------- | ---------------------------------------- |
| **Server data** (REST) | Your current match          | React Query (`*.queries.ts`)  | `const { data } = useCurrentMatch()`     |
| **Shared app state**   | The session, the live match | Zustand stores (`*.store.ts`) | `const user = useSession((s) => s.user)` |
| **One screen's state** | Form fields, a loading flag | `useState` in that component  | —                                        |
| **Saved on the phone** | The session                 | `auth/session-storage.ts`     | Only through the session store           |

A store is a plain object with data and functions. Components read only the part they need (so they redraw only when that part changes), and any code can call its actions, even outside React:

```ts
useSession.getState().expire(); // e.g. from the HTTP client on a 401
useMatch.getState().updateMatch(m); // e.g. from a socket event
```

### The socket

One Socket.IO connection per session, opened by `useRealtimeConnection` in the `(app)` layout:

- **Signed in, app in the foreground** → connected. The server can reach the phone at any time.
- **App in the background** → disconnected (saves battery); it reconnects on return.
- **Session ended elsewhere** (logout, or a login on another device) → the server closes the
  socket, the app checks `/auth/me`, gets a 401 and shows the login with "Session ended".
- **Logged out** → the `(app)` layout unmounts and the socket closes.

Coming back to the app also refetches stale REST data (`focusManager` in `lib/query-client.ts`).

### The life of a match on the phone

```
match/[id] opens  →  MatchScreen
                       ├─ useMatchConnection   subscribes over the app's socket (match:subscribe),
                       │                       and turns every server event into a store action:
                       │                         'player:caught' → playerCaught()
                       │                         'ping:reveal'   → pingRevealed()  …
                       ├─ useLocationTracking  in the lobby, and while live and free: GPS → myPosition,
                       │                       and sends it to the server every few seconds
                       └─ picks what to show from match.status:
                            LOBBY → LobbyScreen · HIDING/ACTIVE → PlayScreen · FINISHED → ResultsScreen
leaving the screen →  match:unsubscribe, store emptied (the socket stays open)
```

- After every (re)connection the app subscribes again and gets a full snapshot, so a dropped connection never leaves stale state.
- **GPS only runs when needed:** in the lobby (every 10 s, so everyone sees who is in range) and while the match is live and you're still free. Then the position is sent when you move (at most every 3 s) and every 10 s even when you stand still, so the server always has a recent position to validate catches.
- **Countdowns use the server's clock:** the offset is measured from the snapshot.
- **Types and validation come from `@manhunt/types`**, the same as the API.

### Where do I change…?

| I want to change…                        | File                                          |
| ---------------------------------------- | --------------------------------------------- |
| What happens when a server event arrives | `match/match.store.ts` (the action)           |
| Which events the app listens to          | `match/use-match-connection.ts`               |
| When the socket connects or disconnects  | `realtime/use-realtime-connection.ts`         |
| How location access is asked or fixed    | `location/location-access.store.ts`           |
| How often the position is sent           | `match/rules/location-reporting.ts`           |
| The lobby                                | `lobby/lobby-screen.tsx`                      |
| Which rule values the host can pick      | `lobby/match-settings.ts`                     |
| The play / results screens               | `match/play-screen.tsx`, `results-screen.tsx` |
| Login, logout, what happens on a 401     | `auth/session.store.ts`                       |
| A REST call                              | `*/…api.ts`, and its hook in `*.queries.ts`   |
| Colors, spacing, fonts                   | `ui/theme.ts`                                 |

## Scripts

| Command                          | What it does                                                               |
| -------------------------------- | -------------------------------------------------------------------------- |
| `pnpm start`                     | Dev server (QR code for Expo Go)                                           |
| `pnpm test`                      | Tests (jest-expo + Testing Library)                                        |
| `pnpm lint` / `pnpm check-types` | ESLint (Expo config) and TypeScript                                        |
| `pnpm icons`                     | Regenerates every icon and the splash from `assets/brand/manhunt-icon.svg` |

## Builds

Installable apps are built with [EAS](https://docs.expo.dev/build/introduction/) (`npx eas-cli`), on Expo's servers. The first time: `eas login` and `eas init` (links the project to your Expo account).

| Profile      | What it makes                                                                     | For                                        |
| ------------ | --------------------------------------------------------------------------------- | ------------------------------------------ |
| `preview`    | Android: an `.apk` to install directly. iOS: an ad hoc build (registered devices) | Sending the app to testers by link or file |
| `production` | Android: an `.aab` for Google Play. iOS: a build for TestFlight / App Store       | The stores (`eas submit`)                  |

`eas build --profile preview --platform android` leaves the file on the build's page at expo.dev, with a link and a QR code to install it. The version code goes up by itself on every production build.

What a build needs:

| Variable                      | Where                                                                                   | Value                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`         | `eas.json` (`base` profile): it goes inside the app, so it's public                     | The API, always `https://`: `https://api.manhunt.run`                         |
| `GOOGLE_MAPS_ANDROID_API_KEY` | The EAS environment named like the profile (expo.dev → project → Environment variables) | Google Maps key with **Maps SDK for Android** enabled, restricted to this app |

A build without them, or still with the placeholder, stops with an error instead of making an app that can't connect or whose map crashes. iOS uses Apple Maps and needs no key, but it needs a paid Apple Developer account.

The app id is `run.manhunt.app` (`app.json`). It can't change once the app is on Google Play.

## Logo and icons

The source of truth is **`assets/brand/manhunt-icon.svg`** (a hooded figure inside a crosshair). To change the icon, replace or edit that SVG, keeping its `layer:` comments, then run `pnpm icons`. The script writes:

| File                                                     | Used for                                                                                 |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `images/icon.png` (1024, square, opaque)                 | App icon: iOS and the default everywhere else. iOS rounds the corners itself             |
| `images/android-icon-background.png` + `-foreground.png` | Android adaptive icon. The figure sits in the central 66% that every launcher mask keeps |
| `images/android-icon-monochrome.png`                     | Android 13+ themed icons (single color, tinted by the system)                            |
| `images/splash-icon.png`                                 | Splash screen, over the `#030303` set in `app.json`                                      |
| `images/logo.png`                                        | In-app logo (login and sign-up), with rounded corners                                    |
| `store/play-store-512.png`                               | Google Play listing. Uploaded by hand, not used by the app                               |

There are no per-density sizes (Android `mipmap-*`, the iOS `AppIcon` set) or desktop formats (`.ico`, `.icns`) in the repo: `expo prebuild` and EAS generate the native sizes from these files, and the app has no desktop build.

## Privacy

The privacy policy and terms of use are published on the website (`LEGAL_URL` in `src/features/legal/legal-link.ts`); sign-up and settings link to them. If they change materially, bump `TERMS_VERSION` in `packages/types/src/auth.ts`: the API records which version each user accepted.

## Current limitations

- **Background location needs a development build.** In Expo Go the position is only sent while the app is open.
