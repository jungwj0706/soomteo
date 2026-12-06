import "server-only";
import fs from "fs";
import path from "path";
import postgres, { type TransactionSql } from "postgres";
import { SEED_VERSION, createSeed } from "./seed";
import type { AppState } from "./types";

const filePath = path.join(process.cwd(), ".data", "state.json");
const databaseUrl = process.env.DATABASE_URL;

let queue: Promise<unknown> = Promise.resolve();
let sql: ReturnType<typeof postgres> | null = null;
let schemaReady: Promise<void> | null = null;

function db() {
  if (!sql) {
    const local = /localhost|127\.0\.0\.1/.test(databaseUrl ?? "");
    sql = postgres(databaseUrl!, {
      prepare: false,
      max: 1,
      idle_timeout: 20,
      ssl: local ? false : "require",
    });
  }
  return sql;
}

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    const query = db();
    schemaReady = query`
      create table if not exists app_state (
        id int primary key,
        body jsonb not null
      )
    `
      .then(() => undefined)
      .catch((error: unknown) => {
        schemaReady = null;
        throw error;
      });
  }
  return schemaReady;
}

async function loadIn(tx: TransactionSql): Promise<AppState> {
  await tx`select pg_advisory_xact_lock(871234)`;
  const rows = await tx<{ body: AppState }[]>`select body from app_state where id = 1 for update`;
  const body = rows[0]?.body;
  if (body?.policy?.seedVersion === SEED_VERSION) return body;
  const next = createSeed(new Date());
  if (rows[0]) await tx`update app_state set body = ${tx.json(next)} where id = 1`;
  else await tx`insert into app_state (id, body) values (1, ${tx.json(next)})`;
  return next;
}

async function readDatabase(): Promise<AppState> {
  await ensureSchema();
  return db().begin((tx) => loadIn(tx));
}

async function updateDatabase<T>(mutator: (state: AppState) => T): Promise<T> {
  await ensureSchema();
  return db().begin(async (tx) => {
    const state = await loadIn(tx);
    const value = mutator(state);
    await tx`update app_state set body = ${tx.json(state)} where id = 1`;
    return value;
  });
}

function ensureFile(): AppState {
  if (fs.existsSync(filePath)) {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as AppState;
    if (parsed.policy?.seedVersion === SEED_VERSION) return parsed;
  }
  const state = createSeed(new Date());
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state));
  return state;
}

function writeFile(state: AppState) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state));
}

function requireDatabaseOnVercel() {
  if (process.env.VERCEL && !databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
}

export function readState(): Promise<AppState> {
  requireDatabaseOnVercel();
  if (databaseUrl) return readDatabase();
  return Promise.resolve(ensureFile());
}

export function updateState<T>(mutator: (state: AppState) => T): Promise<T> {
  requireDatabaseOnVercel();
  if (databaseUrl) return updateDatabase(mutator);
  const run = queue.then(() => {
    const state = ensureFile();
    const value = mutator(state);
    writeFile(state);
    return value;
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function resetState(): Promise<AppState> {
  return updateState((state) => {
    const next = createSeed(new Date());
    for (const key of Object.keys(state)) delete state[key as keyof AppState];
    Object.assign(state, next);
    return state;
  });
}
