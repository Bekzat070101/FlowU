import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const migrations = new URL("./drizzle/", import.meta.url);

export function inTransaction(database, work) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function openDatabase(filename = process.env.FLOWU_DB || "./data/flowu.sqlite") {
  const path = resolve(filename);
  mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  database.exec(`PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS flowu_migrations (name TEXT NOT NULL PRIMARY KEY);`);
  const check = database.prepare("SELECT 1 FROM flowu_migrations WHERE name=?");
  const record = database.prepare("INSERT INTO flowu_migrations (name) VALUES (?)");
  const files = readdirSync(migrations).filter(name => name.endsWith(".sql")).sort();
  for (const name of files) {
    inTransaction(database, () => {
      if (check.get(name)) return;
      database.exec(readFileSync(new URL(name, migrations), "utf8"));
      record.run(name);
    });
  }
  return database;
}

function bindStatement(statement, values = []) {
  return {
    bind(...bindings) { return bindStatement(statement, bindings); },
    first() { return statement.get(...values) ?? null; },
    all() { return { results: statement.all(...values) }; },
    run() { return statement.run(...values); },
  };
}

export function workerDatabase(database) {
  return {
    prepare(sql) { return bindStatement(database.prepare(sql)); },
    batch(statements) {
      return inTransaction(database, () => statements.map(statement => statement.run()));
    },
  };
}
