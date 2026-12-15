// A small Bible database for Siege's tests, built from the app's own data by
// tool/build_siege_db.py with only a few books, then opened with SQLite from
// Node in the shape of D1.
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Db } from '../worker/siege/tools';

export const TEST_BOOKS = ['GEN', 'EXO', 'PSA', 'ISA', 'HAB', 'WIS', 'MAT', 'JHN', 'ROM', '1CO', 'GAL', 'EPH', '1TI', 'HEB', 'JUD', '1JN'];

let path: string | null = null;

export function siegeDb(): Db {
  if (!path || !existsSync(path)) {
    path = join(mkdtempSync(join(tmpdir(), 'siege-')), 'bible.db');
    const script = new URL('../../tool/build_siege_db.py', import.meta.url).pathname;
    execFileSync('python3', [script, path, '--books', TEST_BOOKS.join(',')], { stdio: 'pipe' });
  }
  const db = new DatabaseSync(path, { readOnly: true });
  const run = (sql: string) => db.prepare(sql);
  return {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          const values = args as (string | number | null)[];
          return {
            async all<T>() {
              return { results: run(sql).all(...values) as T[] };
            },
            async first<T>() {
              return (run(sql).get(...values) as T | undefined) ?? null;
            },
          };
        },
      };
    },
  };
}
