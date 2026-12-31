import type { INestApplicationContext } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { Pool, PoolClient } from 'pg';

// Statements that only open, close or set the workspace of a transaction
const OVERHEAD = /^\s*(begin|commit|rollback|savepoint|release|select set_config)/i;

// What a call asked of the database
export interface Cost {
  // Without the statements that only open, close or set the workspace of a transaction
  statements: number;
  // How often it waited for the database, those included
  trips: number;
}

let cost: Cost = { statements: 0, trips: 0 };

// Counts what the app asks of the database from here on
export function countQueries(app: INestApplicationContext): void {
  // The pool is private to PrimaryDatabaseService; every connection it hands out is watched once
  const { pool } = app.get(PrimaryDatabaseService, { strict: false }) as unknown as { pool: Pool };
  const watched = new WeakSet<PoolClient>();
  pool.on('acquire', (client) => {
    if (watched.has(client)) return;
    watched.add(client);
    const query = client.query.bind(client) as (...args: unknown[]) => Promise<unknown>;
    let waiting = 0;
    client.query = ((...args: unknown[]) => {
      const [first] = args;
      const text = typeof first === 'string' ? first : (first as { text: string }).text;
      if (!OVERHEAD.test(text)) cost.statements += 1;
      if (waiting === 0) cost.trips += 1;
      waiting += 1;
      return query(...args).finally(() => {
        waiting -= 1;
      });
    }) as typeof client.query;
  });
}

// Runs a call and says what it asked of the database
export async function costOf(call: () => Promise<unknown>): Promise<Cost> {
  cost = { statements: 0, trips: 0 };
  await call();
  return { ...cost };
}
