import { invalid } from '../validation.mjs';

// Analytics periods. All calendar boundaries are Asia/Seoul (UTC+9, no daylight saving). Every period is a
// half-open range [start, end): an event at exactly `end` belongs to the next period. Weeks start on Monday.
export const TIME_ZONE = 'Asia/Seoul';
const KST = 9 * 3600000, DAY = 86400000;
export const PRESETS = ['today', 'yesterday', '7d', '30d', 'this_week', 'last_week', 'this_month', 'last_month', '3m', 'custom', 'all'];
const LABELS = { today: '오늘', yesterday: '어제', '7d': '최근 7일', '30d': '최근 30일', this_week: '이번 주', last_week: '지난주',
  this_month: '이번 달', last_month: '지난달', '3m': '최근 3개월', custom: '직접 선택', all: '전체 기간' };

// KST calendar parts of an instant.
export function kstParts(ms) {
  const d = new Date(ms + KST);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: (d.getUTCDay() + 6) % 7 };
}
// UTC instant of 00:00 KST on the given calendar day (month and day may overflow; Date.UTC normalises them).
export const kstMidnight = (y, m, d) => Date.UTC(y, m, d) - KST;
export const kstDay = ms => { const p = kstParts(ms); return kstMidnight(p.y, p.m, p.d); };
export function kstDateText(ms) {
  const p = kstParts(ms);
  return p.y + '-' + String(p.m + 1).padStart(2, '0') + '-' + String(p.d).padStart(2, '0');
}
function parseDate(value, field) {
  const m = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) invalid(field, 'YYYY-MM-DD 형식으로 입력해 주세요.');
  const ms = kstMidnight(+m[1], +m[2] - 1, +m[3]);
  if (kstDateText(ms) !== value) invalid(field, '없는 날짜예요.');
  return ms;
}

// Returns the [start, end) range of a preset. `start` is null only for `all`.
function range(preset, now, from, to) {
  const today = kstDay(now), p = kstParts(now), tomorrow = today + DAY;
  const monday = today - p.dow * DAY;
  switch (preset) {
    case 'today': return [today, tomorrow];
    case 'yesterday': return [today - DAY, today];
    case '7d': return [today - 6 * DAY, tomorrow];
    case '30d': return [today - 29 * DAY, tomorrow];
    case 'this_week': return [monday, monday + 7 * DAY];
    case 'last_week': return [monday - 7 * DAY, monday];
    case 'this_month': return [kstMidnight(p.y, p.m, 1), kstMidnight(p.y, p.m + 1, 1)];
    case 'last_month': return [kstMidnight(p.y, p.m - 1, 1), kstMidnight(p.y, p.m, 1)];
    case '3m': return [kstMidnight(p.y, p.m - 2, 1), kstMidnight(p.y, p.m + 1, 1)];
    case 'custom': {
      const start = parseDate(from, 'from'), last = parseDate(to, 'to');
      if (last < start) invalid('to', '끝 날짜가 시작 날짜보다 빨라요.');
      if (last - start > 366 * DAY) invalid('to', '직접 선택은 최대 1년까지 볼 수 있어요.');
      return [start, last + DAY];
    }
    case 'all': return [null, tomorrow];
  }
}
// The comparison range: the previous calendar unit for day/week/month presets, otherwise the same length
// immediately before. `all` has no previous period.
function previousRange(preset, start, end) {
  if (start === null) return null;
  const p = kstParts(start);
  if (preset === 'this_month' || preset === 'last_month') return [kstMidnight(p.y, p.m - 1, 1), start];
  if (preset === '3m') return [kstMidnight(p.y, p.m - 3, 1), start];
  return [start - (end - start), start];
}
const iso = ms => ms === null ? null : new Date(ms).toISOString();
const text = (start, end) => start === null ? '전체' : kstDateText(start) + ' ~ ' + kstDateText(end - 1);

// Resolves ?period=&from=&to=&compare= into a period object. `partial` marks a range that has not ended yet,
// so a comparison against a complete previous period is read with care.
export function resolvePeriod(query, now, fallback = '30d') {
  const get = k => (query?.get ? query.get(k) : query?.[k]) ?? undefined;
  const preset = get('period') || fallback;
  if (!PRESETS.includes(preset)) invalid('period', '지원하지 않는 기간이에요.');
  const nowMs = new Date(now).getTime();
  const [start, end] = range(preset, nowMs, get('from'), get('to'));
  const compare = get('compare') || 'previous';
  if (!['previous', 'none'].includes(compare)) invalid('compare', '비교 기준은 previous 또는 none이에요.');
  const prev = compare === 'none' ? null : previousRange(preset, start, end);
  return { preset, label: LABELS[preset], start: iso(start), end: iso(end), text: text(start, end), timeZone: TIME_ZONE,
    partial: end > nowMs, days: start === null ? null : Math.round((end - start) / DAY),
    previous: prev && { start: iso(prev[0]), end: iso(prev[1]), text: text(prev[0], prev[1]), partial: false } };
}

// Trend buckets: days up to 62 days, Monday weeks up to ~6 months, months beyond.
export function bucketUnit(period) {
  if (period.days === null || period.days > 190) return 'month';
  return period.days > 62 ? 'week' : 'day';
}
// SQL expression giving the KST bucket start date (text YYYY-MM-DD) of a timestamptz column.
export function bucketSql(column, unit) {
  const local = `(${column} AT TIME ZONE '${TIME_ZONE}')`;
  if (unit === 'day') return `to_char(${local}, 'YYYY-MM-DD')`;
  if (unit === 'week') return `to_char(date_trunc('week', ${local}), 'YYYY-MM-DD')`;
  return `to_char(date_trunc('month', ${local}), 'YYYY-MM-DD')`;
}
// Every bucket label in [start, end), so empty days show as 0 events rather than disappearing.
export function bucketLabels(period, unit, firstEvent = null) {
  let start = period.start ? Date.parse(period.start) : firstEvent ? kstDay(Date.parse(firstEvent)) : null;
  if (start === null) return [];
  const end = Date.parse(period.end), out = [];
  const p = kstParts(start);
  if (unit === 'week') start = kstDay(start) - p.dow * DAY;
  if (unit === 'month') start = kstMidnight(p.y, p.m, 1);
  for (let t = start, i = 0; t < end && i < 400; i++) {
    out.push(kstDateText(t));
    const q = kstParts(t);
    t = unit === 'day' ? t + DAY : unit === 'week' ? t + 7 * DAY : kstMidnight(q.y, q.m + 1, 1);
  }
  return out;
}

// Comparison of one value against the previous period.
//  - delta: absolute difference; pct: relative change, null when the previous value is 0 (no "infinite growth");
//  - pp: percentage-point difference, only for rates (values already on a 0-100 scale).
// Either side being null (not computable) makes the whole comparison null.
export function compare(current, previous, { rate = false } = {}) {
  if (current == null || previous == null) return { current: current ?? null, previous: previous ?? null, delta: null, pct: null, pp: null };
  const delta = current - previous;
  return { current, previous, delta, pct: rate || previous === 0 ? null : delta / previous * 100, pp: rate ? delta : null };
}
