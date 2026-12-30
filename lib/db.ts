// Server only. The one database: the byte board and the list of launched coins. Without DATABASE_URL both say that they are not open yet.
import postgres from "postgres"; import { Down } from "./get.ts";
const SCHEMA = `
create table if not exists people (wallet text primary key, name text not null, code text not null unique, referrer text references people(wallet), counts boolean not null default false, seasoned boolean, hidden boolean not null default false, at timestamptz not null default now(), check (referrer is distinct from wallet));
create index if not exists people_referrer on people(referrer) where referrer is not null;
create table if not exists entries (id text primary key, n integer not null check (n between 1 and 55350), bit smallint not null check (bit between 0 and 7), old_value smallint not null, new_value smallint not null, accepted boolean not null, ms real not null, wallet text references people(wallet), name text, handle text, link text, owner boolean not null, hidden boolean not null default false, at timestamptz not null default now(), check ((wallet is null) <> (handle is null)));
create unique index if not exists entries_one_owner on entries(n) where owner;
create index if not exists entries_at on entries(at desc);
create index if not exists entries_wallet on entries(wallet, at);
create table if not exists tickets (nonce text primary key, wallet text not null, name text not null, n integer not null, bit smallint not null, ref text, message text not null, until timestamptz not null);
create table if not exists hits (who text not null, what text not null, at timestamptz not null default now());
create index if not exists hits_who on hits(who, what, at);
create index if not exists hits_at on hits(at);
create table if not exists alarms (id bigint generated always as identity primary key, n integer not null, bit smallint not null, browser boolean not null, server boolean, at timestamptz not null default now(), seen boolean not null default false, unique (n, bit));
create table if not exists launches (mint text primary key, name text not null, symbol text not null, pair text not null, wallet text not null, hidden boolean not null default false, at timestamptz not null default now(), live timestamptz);
create index if not exists launches_live on launches(live desc);`;
type Sql = postgres.Sql; let client: Sql | undefined, ready: Promise<Sql> | undefined;
export const hasDb = () => !!process.env.DATABASE_URL;
/** Makes the tables on first use. Two servers that start at the same time wait for each other. */
export async function db(): Promise<Sql> {
  if (!hasDb()) throw new Down("The board is not open yet.");
  client ??= postgres(process.env.DATABASE_URL!, { max: 4, idle_timeout: 20, connect_timeout: 8, prepare: false, onnotice: () => {} }); const sql = client;
  ready ??= sql.begin(async (t) => { await t`select pg_advisory_xact_lock(55350)`; await t.unsafe(SCHEMA); }).then(() => sql, (e) => { ready = undefined; console.error("database", (e as { code?: string }).code ?? "unknown"); throw new Down("The board does not answer right now."); });
  return ready;
}
