// Ejecuta las migraciones SQL pendientes de /migrations en orden.
// Uso: npm run migrate   (lee DATABASE_URL desde .env o del entorno)
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

if (!process.env.DATABASE_URL && fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL');
  process.exit(1);
}

const url = new URL(process.env.DATABASE_URL);
url.searchParams.delete('channel_binding');
url.searchParams.delete('sslmode');
const client = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: true } });
await client.connect();

try {
  await client.query(`create table if not exists schema_migrations (
    name text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await client.query('select name from schema_migrations')).rows.map((r) => r.name));
  const dir = path.resolve('migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let applied = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query('insert into schema_migrations (name) values ($1)', [f]);
      await client.query('commit');
      console.log('✔ aplicada', f);
      applied++;
    } catch (e) {
      await client.query('rollback');
      throw new Error(`Falló ${f}: ${e.message}`);
    }
  }
  console.log(applied ? `Listo: ${applied} migración(es) aplicada(s).` : 'La base de datos ya está al día.');
} finally {
  await client.end();
}
