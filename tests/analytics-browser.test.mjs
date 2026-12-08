import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium, until } from './helpers/chromium.mjs';
import { start, standardCampaign } from './helpers/server.mjs';

// Phase 07-G: analytics screens in real Chromium on desktop and phone widths, against a server whose data was
// made through the real APIs (no demo data). Needs the built app (npm run build:phase02) and STAMPY_CHROME.
test('analytics, reports and the local reward shop render from server data on desktop and mobile', async t => {
  const ctx = await start(t);
  const { request, login, at, clock } = ctx;
  await login({ ops: 'operator', reward: 'reward-admin', rookie: 'rookie', active: 'active', excellent: 'excellent', owner: 'active-business' });
  const { campaign } = await standardCampaign(ctx, { title: '분석 브라우저 캠페인' });
  await standardCampaign(ctx, { title: '분석 브라우저 두 번째' }, 100);
  clock.now = new Date(at(140));
  await request('reward', '/admin/console/rewards', { id: 'browser-tea', name: '브라우저 차 교환권', description: '', cost: 2, perAccountLimit: null, active: true, reason: '등록' });
  await request('reward', '/admin/console/rewards/browser-tea/stock', { delta: 2, reason: '입고', idempotencyKey: 'browser-stock-01' });

  const { api, cdp, evaluate, open, waitFor, widthFits, exceptions } = await chromium(t, null, { origin: ctx.origin });
  const text = () => evaluate('document.querySelector("main")?.innerText ?? document.body.innerText');
  const clickButton = label => evaluate(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === ${JSON.stringify(label)}).click()`);
  await open('/');
  for (const [width, mobile] of [[1440, false], [390, true]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 844 : 960, deviceScaleFactor: 1, mobile });

    await api('/dev/session', { id: 'active-business' });
    await open('/business/analytics?period=all');
    await waitFor('.an-tiles');
    const dash = await text();
    for (const expected of ['요약 · 캠페인 2개', '선정자 대비 승인 완료율', '진행 단계별 인원', '분석 브라우저 캠페인', '지표 기준 버전 kpi-2026.12-v1'])
      assert(dash.includes(expected), width + ' dashboard shows ' + expected);
    for (const leak of ['rookie', 'blog.example.test/rookie']) assert(!dash.includes(leak), 'dashboard leaks ' + leak);
    assert(await widthFits(), width + ' dashboard fits');

    await open('/business/campaigns/' + campaign.id + '?tab=report');
    await waitFor('.an-recs');
    assert((await text()).includes('판단할 데이터가 부족해요'));
    await clickButton('중간 보고서 만들기');
    await until(async () => (await text()).includes('을(를) 만들었어요'), 'report created');
    await until(() => evaluate(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.trim() === 'PDF')`), 'report row');
    assert(await widthFits(), width + ' campaign report fits');
    if (!mobile) {
      await clickButton('CSV');
      await until(async () => (await text()).includes('CSV를 내려받았어요'), 'csv downloaded');
    }

    await api('/dev/session', { id: 'rookie' });
    await open('/my/stats');
    await waitFor('.an-counts');
    assert((await text()).includes('기간별 내 활동'));
    assert(await widthFits(), width + ' reviewer stats fit');
    await open('/rewards');
    await waitFor('.rv-list');
    const shop = await text();
    assert(shop.includes('브라우저 차 교환권') && shop.includes('사용 가능 스탬프'), 'reward shop shows the server catalog');
    assert(await widthFits(), width + ' reward shop fits');

    await api('/dev/session', { id: 'operator' });
    await open('/admin/analytics?section=content&period=all');
    await waitFor('.an-panel');
    assert((await text()).includes('콘텐츠'));
    await open('/admin/analytics?section=reports');
    await until(async () => (await text()).includes('중간 보고서 · 분석 브라우저 캠페인'), 'admin report history');
    assert(await widthFits(), width + ' admin analytics fits');
  }
  assert.deepEqual(exceptions, []);
  assert.deepEqual(ctx.errors, []);
});
