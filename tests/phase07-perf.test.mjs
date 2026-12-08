import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { start, standardCampaign } from './helpers/server.mjs';

// Phase 07-G performance check. Builds a larger data set by copying one real API-made campaign (all child
// rows: applications, operations, reviews, submissions, decisions and the selection audit events) many times
// for many reviewer accounts, then times the analytics endpoints. Numbers are printed as test diagnostics.
// Sizes can be raised with STAMPY_PERF_CAMPAIGNS / STAMPY_PERF_REVIEWERS.
const CAMPAIGNS = Number(process.env.STAMPY_PERF_CAMPAIGNS || 150);
const REVIEWERS = Number(process.env.STAMPY_PERF_REVIEWERS || 20);
const LIMIT_MS = Number(process.env.STAMPY_PERF_LIMIT_MS || 5000);

async function copyRows(db, sourceCampaign, reviewers, campaigns) {
  const row = async (sql, params) => (await db.query(sql, params)).rows;
  const [base] = await row('SELECT to_jsonb(c) AS j FROM campaigns c WHERE id=$1', [sourceCampaign]);
  const apps = await row(`SELECT to_jsonb(a) AS j FROM applications a WHERE campaign_id=$1 AND reviewer_id='rookie'`, [sourceCampaign]);
  const app = apps[0].j;
  const [op] = await row('SELECT to_jsonb(o) AS j FROM operations o WHERE application_id=$1', [app.id]);
  const [rev] = await row('SELECT to_jsonb(r) AS j FROM reviews r WHERE application_id=$1', [app.id]);
  const subs = await row('SELECT to_jsonb(s) AS j FROM review_submissions s WHERE review_id=$1 ORDER BY revision', [rev.j.id]);
  const decs = await row('SELECT to_jsonb(d) AS j FROM review_decisions d WHERE review_id=$1 ORDER BY revision', [rev.j.id]);
  const insert = (table, j) => db.query(`INSERT INTO ${table} SELECT * FROM jsonb_populate_record(NULL::${table}, $1)`, [JSON.stringify(j)]);
  await db.transaction(async tx => {
    for (let i = 0; i < reviewers; i++) {
      await tx.query("INSERT INTO accounts(id,nickname) VALUES($1,$2)", ['perf-' + i, '성능 리뷰어 ' + i]);
      await tx.query("INSERT INTO account_roles(account_id,role) VALUES($1,'reviewer')", ['perf-' + i]);
    }
  });
  const t0 = Date.now();
  for (let c = 0; c < campaigns; c++) {
    await db.transaction(async tx => {
      const ins = (table, j) => tx.query(`INSERT INTO ${table} SELECT * FROM jsonb_populate_record(NULL::${table}, $1)`, [JSON.stringify(j)]);
      const cid = randomUUID();
      const shift = c * 86400000;
      const move = v => new Date(Date.parse(v) - shift).toISOString();
      await ins('campaigns', { ...base.j, id: cid, slug: base.j.slug + '-p' + c, title: '성능 캠페인 ' + c,
        ...Object.fromEntries(['recruit_start', 'recruit_end', 'announce_at', 'experience_start', 'experience_end', 'review_due', 'published_at', 'created_at'].map(k => [k, move(base.j[k])])) });
      for (let r = 0; r < reviewers; r++) {
        const aid = randomUUID(), rid = randomUUID();
        // Vary outcomes: every 4th not selected, every 5th not experienced, every 3rd approved.
        const selected = r % 4 !== 0, experienced = selected && r % 5 !== 0, approved = experienced && r % 3 === 0;
        await ins('applications', { ...app, id: aid, campaign_id: cid, reviewer_id: 'perf-' + r, status: selected ? 'selected' : 'applied',
          selected_at: selected ? move(app.selected_at) : null, created_at: move(app.created_at), consent_at: move(app.consent_at),
          channel: r % 2 ? 'instagram' : 'blog' });
        if (selected) await tx.query(`INSERT INTO audit_events(id,actor_id,campaign_id,action,target,reason,changes) VALUES($1,'operator',$2,'application.decision',$3,'선정',$4)`,
          [randomUUID(), cid, aid, JSON.stringify({ from: 'applied', to: 'selected' })]);
        if (!selected) continue;
        await ins('operations', { ...op.j, application_id: aid, state: experienced ? 'completed' : 'scheduled' });
        if (!experienced) continue;
        await ins('reviews', { ...rev.j, id: rid, application_id: aid, status: approved ? 'approved' : 'submitted', revision: approved ? rev.j.revision : 1 });
        for (const s of subs) if (approved || s.j.revision === 1) await ins('review_submissions', { ...s.j, review_id: rid, submitted_at: move(s.j.submitted_at) });
        if (approved) for (const d of decs) await ins('review_decisions', { ...d.j, id: randomUUID(), review_id: rid, created_at: move(d.j.created_at) });
      }
    });
  }
  return Date.now() - t0;
}

test('07-G analytics stay responsive on a larger data set', { timeout: 600000 }, async t => {
  const ctx = await start(t);
  const { db, request, login, at, clock } = ctx;
  await login({ ops: 'operator', rookie: 'rookie', active: 'active', excellent: 'excellent', owner: 'active-business', analyst: 'analyst' });
  const { campaign } = await standardCampaign(ctx);
  clock.now = new Date(at(140));
  const built = await copyRows(db, campaign.id, REVIEWERS, CAMPAIGNS);
  const { n } = (await db.query('SELECT count(*)::int AS n FROM applications')).rows[0];
  t.diagnostic(`data: ${CAMPAIGNS + 1} campaigns, ${n} applications (built in ${built} ms)`);
  assert(n >= CAMPAIGNS * REVIEWERS);

  const timings = {};
  const time = async (name, who, path, body) => {
    const t0 = performance.now();
    const res = await ctx.raw(who, path, body).catch(e => { throw new Error(name + ': ' + e.message + ' ' + (e.cause?.message || '') + ' ' + ctx.errors.join(' ')); });
    assert.equal(res.status, 200, name + ' ' + res.text.slice(0, 300) + ' ' + ctx.errors.join(' '));
    const data = res.data;
    timings[name] = Math.round(performance.now() - t0);
    return data;
  };
  const dash = await time('business dashboard (all)', 'owner', '/business/analytics?period=all');
  assert.equal(dash.summary.campaigns, CAMPAIGNS + 1);
  await time('business dashboard (3m)', 'owner', '/business/analytics?period=3m');
  await time('business campaign detail', 'owner', '/business/analytics/campaigns/' + dash.campaigns[0].id);
  await time('business compare (5)', 'owner', '/business/analytics/compare?ids=' + dash.campaigns.slice(0, 5).map(c => c.id).join(','));
  await time('business CSV (campaigns)', 'owner', '/business/analytics/export?dataset=campaigns&period=all');
  await time('report generate (period all)', 'owner', '/business/report-files', { kind: 'period', period: 'all' });
  await time('reviewer analytics', 'rookie', '/reviewer/analytics?period=all');
  for (const section of ['growth', 'retention', 'business', 'segments', 'content', 'stamps', 'rewards', 'costs', 'operations', 'quality'])
    await time('admin ' + section, 'ops', '/admin/console/analytics?section=' + section + '&period=all');
  for (const [name, ms] of Object.entries(timings)) t.diagnostic(`${name}: ${ms} ms`);
  for (const [name, ms] of Object.entries(timings)) assert(ms < LIMIT_MS, `${name} took ${ms} ms (limit ${LIMIT_MS})`);
});
