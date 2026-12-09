import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers/server.mjs';

// Phase 08: the home islands group several server categories, so the public list accepts a comma list.
test('public campaign list filters by one category or a comma list', async t => {
  const ctx = await start(t);
  await ctx.login({ ops: 'operator' });
  const make = async (title, category) => {
    let c = await ctx.request('ops', '/manage/campaigns', ctx.draft({ title, category }));
    for (const state of ['pending', 'approved', 'scheduled'])
      c = await ctx.request('ops', '/manage/campaigns/' + c.id + '/state', { state, version: c.version, reason: 'Phase 08 필터' });
    return c;
  };
  await make('필터 카페', 'cafe');
  await make('필터 식당', 'restaurant');
  await make('필터 뷰티', 'beauty');
  ctx.clock.now = new Date(ctx.at(2));
  const titles = async query => (await ctx.request('anon', '/campaigns' + query)).map(c => c.title).filter(t => t.startsWith('필터')).sort();

  assert.deepEqual(await titles('?state=open'), ['필터 뷰티', '필터 식당', '필터 카페']);
  assert.deepEqual(await titles('?category=cafe'), ['필터 카페']);
  assert.deepEqual(await titles('?category=cafe,restaurant'), ['필터 식당', '필터 카페']);
  assert.deepEqual(await titles('?category=%20beauty%20,%20cafe%20'), ['필터 뷰티', '필터 카페'], 'spaces around keys are ignored');
  assert.deepEqual(await titles('?category=cafe,,'), ['필터 카페'], 'empty keys are ignored');
  assert.deepEqual(await titles('?category=nothing'), [], 'an unknown key matches nothing');
  assert.deepEqual(await titles('?category=cafe,beauty&state=open'), ['필터 뷰티', '필터 카페'], 'other filters still apply');
  assert.deepEqual(await titles('?category=cafe,beauty&state=closed'), []);
});
