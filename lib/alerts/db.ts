import postgres from "postgres";

type Sql = ReturnType<typeof postgres>;
const store = globalThis as unknown as { sql?: Sql; ready?: Promise<unknown> };

function connect() {
  const url = new URL(process.env.DATABASE_URL!);
  // Neon añade ajustes que este cliente enviaría como desconocidos y la conexión fallaría.
  for (const name of [...url.searchParams.keys()]) if (name !== "sslmode") url.searchParams.delete(name);
  return postgres(url.toString(), { max: 3, idle_timeout: 20, connect_timeout: 10, prepare: false, onnotice: () => {} });
}

/** La conexión, con las tablas creadas la primera vez. */
export async function db() {
  const sql = (store.sql ??= connect());
  store.ready ??= sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(720001)`;
    await tx`
      create table if not exists alerts (
        id uuid primary key default gen_random_uuid(),
        secret_hash text not null,
        username text,
        email text,
        lang text not null,
        tz text not null,
        confirmed boolean not null default false,
        refresh_token text,
        access_token text,
        access_until timestamptz,
        marks jsonb not null default '{}',
        phase jsonb,
        injured boolean not null default false,
        sent_for text,
        sent_level int not null default 0,
        checked_at timestamptz,
        created_at timestamptz not null default now()
      )`;
    await tx`alter table alerts alter column email drop not null`;
    await tx`alter table alerts add column if not exists push jsonb`;
    await tx`alter table alerts add column if not exists paused_until timestamptz`;
    await tx`alter table alerts add column if not exists note jsonb`;
    await tx`alter table alerts add column if not exists hevy_user text`;
    await tx`alter table alerts add column if not exists cheered text`;
    await tx`alter table alerts add column if not exists start_days int`;
    await tx`alter table alerts add column if not exists ready boolean not null default false`;
    await tx`alter table alerts add column if not exists ready_problem text`;
    await tx`alter table alerts add column if not exists unit text not null default 'kg'`;
    await tx`alter table alerts add column if not exists easy jsonb`;
    await tx`create table if not exists mails (email_hash text not null, at timestamptz not null default now())`;
    await tx`create index if not exists mails_at on mails (at)`;
  });
  try {
    await store.ready;
  } catch (error) {
    store.ready = undefined;
    throw error;
  }
  return sql;
}
