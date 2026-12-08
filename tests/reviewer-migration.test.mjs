
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { openDatabase, seed } from '../server/db.mjs';

test('Phase 03 file database upgrades in place and preserves existing stamp balances',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'stampy-phase04-upgrade-'));
 const location=join(folder,'pgdata');
 let db=await PGlite.create(location);
 t.after(async()=>{if(db)await db.close();await rm(folder,{recursive:true,force:true});});
 await db.exec('CREATE TABLE schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
 for(const name of ['001_campaign_core.sql','002_business_platform.sql']){
   const sql=await readFile(new URL('../server/migrations/'+name,import.meta.url),'utf8');
   await db.exec(sql);
   await db.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)',[name,createHash('sha256').update(sql).digest('hex')]);
 }
 await seed(db);
 await db.exec("INSERT INTO stamp_ledger(id,account_id,amount,reason) VALUES(gen_random_uuid(),'rookie',2,'Phase 03 보존 테스트')");
 await db.close();db=null;
 db=await openDatabase(location);
 const get=async sql=>(await db.query(sql)).rows[0].n;
 const migrations=(await readdir(new URL('../server/migrations/',import.meta.url))).filter(name=>/^\d+_.+\.sql$/.test(name));
 assert.equal(await get('SELECT count(*)::int AS n FROM schema_migrations'),migrations.length);
 assert.equal(await get("SELECT count(*)::int AS n FROM admin_role_assignments WHERE role_id='SUPER_ADMIN'"),0);
 await seed(db);
 assert.equal(await get("SELECT count(*)::int AS n FROM admin_role_assignments WHERE role_id='SUPER_ADMIN' AND account_id='operator'"),1);
 assert.equal(await get("SELECT sum(amount)::int AS n FROM stamp_ledger WHERE account_id='rookie'"),2);
 assert.equal(await get('SELECT count(*)::int AS n FROM service_products'),7);
 assert.equal(await get('SELECT count(*)::int AS n FROM reviewer_achievement_definitions'),7);
 await db.close();db=null;
 db=await openDatabase(location);
 assert.equal(await get('SELECT count(*)::int AS n FROM reviewer_levels'),5);
});
