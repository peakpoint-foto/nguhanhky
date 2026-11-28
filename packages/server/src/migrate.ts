import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Pool } from "pg";

export async function migrate(pool: Pool, migrationsDir = path.join(process.cwd(), "db", "migrations")): Promise<string[]> {
  const client = await pool.connect();
  try {
    await client.query("begin isolation level read committed");
    await client.query("select pg_advisory_xact_lock(hashtext('nhk.schema_migrations'))");
    await client.query(`
      create table if not exists schema_migrations (
        version text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      )
    `);
    const applied = new Map<string, string>();
    const rows = await client.query<{ version: string; checksum: string }>("select version, checksum from schema_migrations");
    for (const row of rows.rows) applied.set(row.version, row.checksum);

    const files = fs.readdirSync(migrationsDir).filter((file) => file.endsWith(".sql")).sort();
    const ran: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      const checksum = crypto.createHash("sha256").update(content).digest("hex");
      if (applied.has(file)) {
        if (applied.get(file) !== checksum) throw new Error(`MIGRATION_CHECKSUM_MISMATCH:${file}`);
        continue;
      }
      await client.query(content);
      await client.query("insert into schema_migrations(version, checksum) values($1,$2)", [file, checksum]);
      ran.push(file);
    }
    await client.query("commit");
    return ran;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
