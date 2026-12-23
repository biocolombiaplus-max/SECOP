import { SCHEMA } from "./schema";

type Row = Record<string, any>;
interface Driver {
  query(sql: string, params: unknown[]): Promise<Row[]>;
  exec(sql: string): Promise<void>;
}

async function connect(): Promise<Driver> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const { default: pg } = await import("pg");
    const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 20000 });
    pool.on("error", (e) => console.error("[db]", e.message));
    return {
      query: async (s, p) => (await pool.query(s, p as any[])).rows,
      // El candado evita que dos instancias creen las tablas a la vez.
      exec: async (s) => {
        const c = await pool.connect();
        try {
          await c.query("begin");
          await c.query("select pg_advisory_xact_lock(727401)");
          await c.query(s);
          await c.query("commit");
        } catch (e) {
          await c.query("rollback").catch(() => {});
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  if (process.env.VERCEL) throw new Error("Falta la variable DATABASE_URL: conecta una base de datos Postgres al proyecto.");
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdirSync } = await import("node:fs");
  const dir = process.env.DATA_DIR || ".data/db";
  if (!dir.startsWith("memory:")) mkdirSync(dir, { recursive: true });
  const db = await PGlite.create(dir);
  return {
    query: async (s, p) => (await db.query(s, p as any[])).rows as Row[],
    exec: async (s) => void (await db.exec(s)),
  };
}

const g = globalThis as unknown as { __db?: Promise<Driver> };
function driver() {
  g.__db ??= connect()
    .then(async (d) => (await d.exec(SCHEMA), d))
    .catch((e) => {
      g.__db = undefined;
      throw e;
    });
  return g.__db;
}

export async function q<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await (await driver()).query(sql, params)) as T[];
}
export async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(sql, params))[0];
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  return (await one<{ value: T }>("select value from settings where key=$1", [key]))?.value;
}
export async function setSetting(key: string, value: unknown) {
  await q("insert into settings(key,value) values($1,$2::jsonb) on conflict(key) do update set value=excluded.value", [
    key,
    JSON.stringify(value),
  ]);
}
