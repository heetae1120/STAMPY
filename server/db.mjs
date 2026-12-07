
import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { STICKERS } from '../app/data/catalog.ts';

export const identities = [
  { id: 'rookie', nickname: '신규 리뷰어', role: 'reviewer' },
  { id: 'active', nickname: '활동 중인 리뷰어', role: 'reviewer' },
  { id: 'excellent', nickname: '우수 리뷰어', role: 'reviewer' },
  { id: 'new-business', nickname: '신규 사업자', role: 'business', org: 'new-shop' },
  { id: 'active-business', nickname: '캠페인 진행 사업자', role: 'business', org: 'active-shop' },
  { id: 'operator', nickname: '운영자', role: 'admin' },
];

export async function openDatabase(location) {
  if (location !== 'memory://') await mkdir(dirname(resolve(location)), { recursive: true });
  const db = await PGlite.create(location);
  try {
    await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    const dir = new URL('./migrations/', import.meta.url);
    for (const name of (await readdir(dir)).filter(file => /^\d+_.+\.sql$/.test(file)).sort()) {
      const sql = await readFile(new URL(name, dir), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      await db.transaction(async tx => {
        const record = (await tx.query('SELECT checksum FROM schema_migrations WHERE name=$1', [name])).rows[0];
        if (record) {
          if (record.checksum !== checksum) throw new Error('Migration checksum changed: ' + name);
          return;
        }
        await tx.exec(sql);
        await tx.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)', [name, checksum]);
      });
    }
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

export async function seed(db) {
  await db.transaction(async tx => {
    await tx.exec("INSERT INTO organizations VALUES ('new-shop','새로운 매장'),('active-shop','개발용 체험 매장') ON CONFLICT DO NOTHING");
    for (const account of identities) {
      await tx.query('INSERT INTO accounts(id,nickname) VALUES($1,$2) ON CONFLICT DO NOTHING', [account.id, account.nickname]);
      await tx.query('INSERT INTO account_roles VALUES($1,$2) ON CONFLICT DO NOTHING', [account.id, account.role]);
      if (account.org) await tx.query('INSERT INTO memberships VALUES($1,$2) ON CONFLICT DO NOTHING', [account.id, account.org]);
      if (account.role === 'reviewer') await tx.query('INSERT INTO stamp_wallets VALUES($1) ON CONFLICT DO NOTHING', [account.id]);
    }
    for (const sticker of STICKERS) await tx.query('INSERT INTO sticker_defs VALUES($1) ON CONFLICT DO NOTHING', [sticker.id]);
  });
}
