import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import test from "node:test";
import pg from "pg";
import { migrate } from "../packages/server/src/migrate.ts";

const url = process.env.DATABASE_URL;

test("concurrent migrations on an empty database apply each file exactly once", { skip: !url }, async (t) => {
  const name = `nhk_mig_${randomUUID().replaceAll("-", "")}`;
  const admin = new pg.Pool({ connectionString: url });
  try {
    try {
      await admin.query(`create database ${name} template template0`);
    } catch (error) {
      if (error instanceof pg.DatabaseError && error.code === "42501") {
        t.skip("Database role lacks CREATE DATABASE permission");
        return;
      }
      throw error;
    }
    try {
      const databaseUrl = new URL(url!);
      if (databaseUrl.protocol === "socket:") databaseUrl.searchParams.set("db", name);
      else databaseUrl.pathname = `/${name}`;
      const pool = new pg.Pool({ connectionString: databaseUrl.toString() });
      try {
        const files = readdirSync("db/migrations").filter((file) => file.endsWith(".sql")).sort();
        const applied = await Promise.all([migrate(pool), migrate(pool), migrate(pool)]);
        assert.deepEqual(applied.filter((run) => run.length > 0), [files]);
        const { rows } = await pool.query<{ version: string }>("select version from schema_migrations order by version");
        assert.deepEqual(rows.map(({ version }) => version), files);
        assert.deepEqual(await migrate(pool), []);
      } finally {
        await pool.end();
      }
    } finally {
      await admin.query(`drop database ${name}`);
    }
  } finally {
    await admin.end();
  }
});
