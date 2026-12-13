// Database schema (Drizzle). After changing it:
//   pnpm --filter @manhunt/api db:generate   -> writes a SQL migration to ./drizzle
// Pending migrations run automatically when the API starts (RUN_MIGRATIONS=true).
import type {
  EliminationReason,
  Language,
  MatchStatus,
  PlayerStatus,
  Team,
} from '@manhunt/types';
import { sql } from 'drizzle-orm';
import {
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const timestamptz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: varchar('username', { length: 50 }).notNull(),
    // Stored lowercase (the validation schema normalizes it).
    email: varchar('email', { length: 254 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    // Consent record: when the user accepted the privacy policy, and which version.
    termsAcceptedAt: timestamptz('terms_accepted_at').notNull().defaultNow(),
    termsVersion: varchar('terms_version', { length: 20 }).notNull(),
    // Null until the user types the code sent to their email: until then
    // they can't log in.
    emailVerifiedAt: timestamptz('email_verified_at'),
    // The app's language: the emails go out in it.
    language: varchar('language', { length: 5 })
      .$type<Language>()
      .notNull()
      .default('en'),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('users_username_lower_uq').on(sql`lower(${t.username})`),
    uniqueIndex('users_email_lower_uq').on(sql`lower(${t.email})`),
  ],
);

export const matches = pgTable(
  'matches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hostId: uuid('host_id')
      .notNull()
      .references(() => users.id),
    joinCode: varchar('join_code', { length: 8 }).notNull(),
    status: varchar('status', { length: 20 })
      .$type<MatchStatus>()
      .notNull()
      .default('LOBBY'),

    // Play area: a circle, centered on the host when the match starts.
    centerLat: doublePrecision('center_lat'),
    centerLng: doublePrecision('center_lng'),
    radiusMeters: integer('radius_meters').notNull(),

    hidingSeconds: integer('hiding_seconds').notNull(),
    durationSeconds: integer('duration_seconds').notNull(),
    pingIntervalSeconds: integer('ping_interval_seconds').notNull(),
    pingRadiusMeters: integer('ping_radius_meters').notNull().default(0),
    /** Secret of the match: where each runner's ping zone sits. Never leaves the server. */
    pingSeed: uuid('ping_seed').notNull().defaultRandom(),

    winnerTeam: varchar('winner_team', { length: 20 }).$type<Team>(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    startedAt: timestamptz('started_at'),
    hidingEndsAt: timestamptz('hiding_ends_at'),
    endsAt: timestamptz('ends_at'),
    endedAt: timestamptz('ended_at'),
  },
  (t) => [
    // Unique among unfinished matches only: finished ones free their code.
    uniqueIndex('matches_join_code_uq')
      .on(t.joinCode)
      .where(sql`${t.status} <> 'FINISHED'`),
    index('matches_status_idx').on(t.status),
    check(
      'matches_status_ck',
      sql`${t.status} in ('LOBBY','HIDING','ACTIVE','FINISHED')`,
    ),
    check(
      'matches_center_ck',
      sql`${t.status} = 'LOBBY' or (${t.centerLat} is not null and ${t.centerLng} is not null)`,
    ),
    check(
      'matches_winner_ck',
      sql`${t.winnerTeam} is null or ${t.winnerTeam} in ('HUNTER','RUNNER')`,
    ),
  ],
);

export const matchPlayers = pgTable(
  'match_players',
  {
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    team: varchar('team', { length: 15 }).$type<Team>().notNull(),
    status: varchar('status', { length: 15 })
      .$type<PlayerStatus>()
      .notNull()
      .default('ALIVE'),
    caughtBy: uuid('caught_by').references(() => users.id),
    caughtAt: timestamptz('caught_at'),
    eliminatedReason: varchar('eliminated_reason', {
      length: 20,
    }).$type<EliminationReason>(),
    eliminatedAt: timestamptz('eliminated_at'),
    joinedAt: timestamptz('joined_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.matchId, t.userId] }),
    index('match_players_user_idx').on(t.userId),
    check('match_players_team_ck', sql`${t.team} in ('HUNTER','RUNNER')`),
    check(
      'match_players_status_ck',
      sql`${t.status} in ('ALIVE','ELIMINATED')`,
    ),
    check(
      'match_players_eliminated_reason_ck',
      sql`${t.eliminatedReason} is null or ${t.eliminatedReason} in ('WRONG_CODES','LEFT_AREA','LEFT_MATCH')`,
    ),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type MatchRow = typeof matches.$inferSelect;
export type NewMatchRow = typeof matches.$inferInsert;
export type MatchPlayerRow = typeof matchPlayers.$inferSelect;
