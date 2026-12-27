// Optional development harness for environments without a Docker daemon.
// This spawns an actual PostgreSQL 17.12 server, not a JS/WASM database.
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = process.env.PGDATA || fileURLToPath(new URL('./data/db',import.meta.url));
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'postgres',
  password: process.env.DEMO_PG_PASSWORD || 'commerce_dev_only',
  port: Number(process.env.DEMO_PG_PORT || 5432),
  persistent: true,
  autoRehydrateSymlinks: true,
  postgresFlags: ['-h', '127.0.0.1', '-c', 'unix_socket_directories='],
  initdbFlags: ['--locale=C', '--encoding=UTF8'],
});
if (!existsSync(`${dir}/PG_VERSION`)) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
if (!(await client.query("select from pg_database where datname='commerce'")).rowCount) await client.query('CREATE DATABASE commerce');
console.log((await client.query('select version()')).rows[0]);
await client.end();
let stopping = false;
const stop = async () => { if (stopping) return; stopping = true; await pg.stop(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
console.log('PG READY');
