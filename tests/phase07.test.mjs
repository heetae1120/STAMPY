import assert from 'node:assert/strict';
import { test } from 'node:test';
import { start } from './helpers/server.mjs';
import { qualityReport } from '../server/analytics/quality.mjs';

const count = (report, id) => report.checks.find(c => c.id === id).count;

test('07-A reviewer reward shop runs on the server ledger; unit cost is internal and snapshotted', async t => {
  const ctx = await start(t);
  const { db, request, login, clock } = ctx;
  await login({ ops: 'operator', reward: 'reward-admin', analyst: 'analyst', rookie: 'rookie', campaign: 'campaign-admin' });
  const item = { id: 'tea-voucher', name: '차 교환권', description: '', cost: 3, perAccountLimit: null, active: true, reason: '등록' };
  // Unit cost needs cost.manage; reward managers have it, campaign managers do not even reach reward.manage.
  await request('campaign', '/admin/console/rewards', { ...item, unitCost: 4500 }, 403);
  let saved = await request('reward', '/admin/console/rewards', { ...item, unitCost: 4500 });
  assert.equal(saved.unit_cost, 4500);
  await request('reward', '/admin/console/rewards/tea-voucher/stock', { delta: 3, reason: '입고', idempotencyKey: 'tea-stock-001' });
  // Analysts read the catalog but not internal unit cost.
  const seen = (await request('analyst', '/admin/console/rewards')).items.find(i => i.id === 'tea-voucher');
  assert.equal('unit_cost' in seen, false);
  assert.equal((await request('reward', '/admin/console/rewards')).items.find(i => i.id === 'tea-voucher').unit_cost, 4500);

  await request('reward', '/admin/console/stamps/adjust', { accountId: 'rookie', amount: 10, reason: '테스트 지급', idempotencyKey: 'grant-rookie-07' });
  const shop = await request('rookie', '/reviewer/rewards');
  const before = shop.balance;
  const listed = shop.items.find(i => i.id === 'tea-voucher');
  assert.deepEqual(Object.keys(listed).sort(), ['cost', 'description', 'id', 'name', 'per_account_limit', 'redeemed', 'stock']);
  const first = await request('rookie', '/reviewer/rewards/tea-voucher/redeem', { idempotencyKey: 'tea-redeem-0001', expectedCost: 3 });
  assert.equal('unit_cost' in first, false);
  const again = await request('rookie', '/reviewer/rewards/tea-voucher/redeem', { idempotencyKey: 'tea-redeem-0001', expectedCost: 3 });
  assert.equal(again.id, first.id);
  assert.equal('unit_cost' in again, false);
  assert.equal((await request('rookie', '/reviewer/rewards')).balance, before - 3);

  // A later unit-cost change does not rewrite the past redemption's snapshot.
  saved = await request('reward', '/admin/console/rewards/tea-voucher', { ...item, unitCost: 5000, version: saved.version }, 200, 'PATCH');
  const second = await request('rookie', '/reviewer/rewards/tea-voucher/redeem', { idempotencyKey: 'tea-redeem-0002', expectedCost: 3 });
  const snap = (await db.query('SELECT id,unit_cost FROM reward_redemptions ORDER BY created_at, id')).rows;
  assert.equal(snap.find(r => r.id === first.id).unit_cost, 4500);
  assert.equal(snap.find(r => r.id === second.id).unit_cost, 5000);
  // Saving without unitCost keeps the stored value.
  saved = await request('reward', '/admin/console/rewards/tea-voucher', { ...item, cost: 3, version: saved.version }, 200, 'PATCH');
  assert.equal(saved.unit_cost, 5000);

  clock.now = new Date(clock.now.getTime() + 60000);
  const cancelled = await request('rookie', '/reviewer/redemptions/' + first.id + '/cancel', {});
  assert.equal(cancelled.status, 'cancelled');
  assert.equal('unit_cost' in cancelled, false);
  const decided = await request('reward', '/admin/console/redemptions/' + second.id + '/fulfilled', { reason: '발송 확인' });
  assert.equal(decided.status, 'fulfilled');
  assert.equal((await request('rookie', '/reviewer/rewards')).balance, before - 3);
  const mine = await request('rookie', '/reviewer/redemptions');
  assert.deepEqual(mine.map(r => r.status).sort(), ['cancelled', 'fulfilled']);
  assert(mine.every(r => !('unit_cost' in r)));

  // Ledger and stock stay consistent and nothing is flagged by the integrity checks.
  const report = await qualityReport(db, clock.now);
  for (const id of ['negative_balance', 'redemption_ledger_mismatch', 'stock_mismatch', 'redemption_stock_mismatch'])
    assert.equal(count(report, id), 0, id + ' ' + JSON.stringify(report.checks.find(c => c.id === id).samples));
  // Append-only: a redemption ledger row cannot be edited.
  await assert.rejects(db.query('UPDATE stamp_ledger SET amount=0 WHERE account_id=$1', ['rookie']));
  const c = await request('ops', '/manage/campaigns', ctx.draft());
  await db.query("INSERT INTO campaign_cost_records(campaign_id,organization_id,category,basis,amount,idempotency_key,created_by) VALUES($1,'active-shop','other','estimated',1000,'cost-key-0001','operator')", [c.id]);
  await assert.rejects(db.query('DELETE FROM campaign_cost_records'));
});

test('07-A integrity checks find real inconsistencies without changing them', async t => {
  const ctx = await start(t);
  const { db, clock } = ctx;
  const clean = await qualityReport(db, clock.now);
  for (const c of clean.checks) if (c.severity === 'error') assert.equal(c.count, 0, c.id + ' ' + JSON.stringify(c.samples));
  // Introduce a stock drift directly (simulating a past bug) and confirm it is reported, not repaired.
  await db.query("INSERT INTO reward_items(id,name,description,cost,active,stock) VALUES('drift-item','드리프트','',1,false,5)");
  const report = await qualityReport(db, clock.now);
  assert.equal(count(report, 'stock_mismatch'), 1);
  assert.equal((await db.query("SELECT stock FROM reward_items WHERE id='drift-item'")).rows[0].stock, 5);
});
