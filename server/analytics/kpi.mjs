import { compare, kstDateText, kstDay, kstMidnight, kstParts } from './period.mjs';

// Shared KPI engine. Every number shown to businesses, reviewers and admins comes from these definitions so
// the same metric never has two formulas. Source rows are the real server records (applications, operations,
// reviews, review_submissions, review_decisions, audit_events); public demo activity never reaches the server.
//
// Rules:
//  - A rate whose denominator is 0 is null ("계산 불가"), never 0%.
//  - Values keep full precision; rounding happens only on display.
//  - People and contents are counted separately. A review is one submission unit however many revisions or
//    URLs it has; URLs are counted separately as "승인 콘텐츠 URL".
//  - Bump METRIC_VERSION whenever a formula changes; reports store the version they were computed with.
export const METRIC_VERSION = 'kpi-2026.12-v1';

const B = 'business', R = 'reviewer', A = 'admin';
export const METRICS = [
  { id: 'competition', name: '모집 경쟁률', unit: 'ratio', numerator: 'valid', denominator: 'quota',
    description: '모집 인원 1명당 유효 신청자 수', source: 'applications, campaigns.quota',
    includes: '신청 상태 applied·reserve·selected·excluded', excludes: '리뷰어가 직접 취소한 신청(cancelled)', basis: 'cohort', visibility: [B, A] },
  { id: 'fill_rate', name: '모집 충족률', unit: 'percent', numerator: 'selected', denominator: 'quota',
    description: '모집 목표 대비 현재 선정 인원', source: 'applications.status, campaigns.quota',
    includes: '현재 selected 상태', excludes: '선정 후 취소된 신청', basis: 'cohort', visibility: [B, A] },
  { id: 'selection_rate', name: '선정율', unit: 'percent', numerator: 'selected', denominator: 'valid',
    description: '유효 신청자 중 선정된 비율', source: 'applications.status',
    includes: '유효 신청자', excludes: '취소 신청', basis: 'cohort', visibility: [B, R, A] },
  { id: 'experience_rate', name: '체험 완료율', unit: 'percent', numerator: 'experienced', denominator: 'obligated',
    description: '체험 이행 대상 선정자 중 체험(방문·수령·원고 확인)을 완료한 비율', source: 'operations.state',
    includes: "operations.state='completed'", excludes: '운영자가 활동 예외로 기록한 선정자(reviewer_activity_exceptions)', basis: 'cohort', visibility: [B, R, A] },
  { id: 'submission_rate', name: '리뷰 제출율', unit: 'percent', numerator: 'submitted', denominator: 'review_obligated',
    description: '체험을 완료해 리뷰 의무가 생긴 인원 중 리뷰를 1회 이상 제출한 비율', source: 'reviews, review_submissions',
    includes: '1차 이상 제출', excludes: '체험 미완료자, 활동 예외', basis: 'cohort', visibility: [B, R, A] },
  { id: 'approval_rate', name: '리뷰 승인율', unit: 'percent', numerator: 'approved', denominator: 'submitted',
    description: '제출된 리뷰 제출물 중 최종 승인된 비율. 검수 대기·보완 중인 제출물도 분모에 포함', source: 'reviews.status',
    includes: '최종 상태 approved', excludes: '재제출 횟수(한 리뷰는 1건)', basis: 'cohort', visibility: [B, A] },
  { id: 'decided_approval_rate', name: '검수 완료 기준 승인율', unit: 'percent', numerator: 'approved', denominator: 'decided',
    description: '최종 판정(승인·반려)이 난 리뷰 중 승인 비율', source: 'reviews.status',
    includes: 'approved, rejected', excludes: '검수 대기(submitted), 보완 중(changes)', basis: 'cohort', visibility: [A] },
  { id: 'mission_completion', name: '선정자 대비 승인 완료율', unit: 'percent', numerator: 'approved', denominator: 'obligated',
    description: '체험 이행 대상 선정자 중 필수 미션(리뷰)이 승인 완료된 비율', source: 'applications, reviews',
    includes: '승인 완료 인원', excludes: '활동 예외', basis: 'cohort', visibility: [B, A] },
  { id: 'on_time_rate', name: '마감 준수율', unit: 'percent', numerator: 'on_time', denominator: 'due_base',
    description: '리뷰 마감이 지났거나 이미 승인된 리뷰 의무 대상 중, 1차 제출이 마감 이전이고 최종 승인된 비율',
    source: 'review_submissions(1차), campaigns.review_due, reviews.status',
    includes: '마감 도래 또는 승인 완료', excludes: '마감 전이면서 아직 승인되지 않은 인원', basis: 'cohort', visibility: [B, R, A] },
];
export const METRIC_BY_ID = Object.fromEntries(METRICS.map(m => [m.id, m]));
// Counts shown with the rates. Everything is a number of people unless the label says otherwise.
export const COUNT_LABELS = {
  total: '전체 신청', valid: '유효 신청자', cancelled: '신청 취소', selected: '선정', unselected: '미선정', selection_cancelled: '선정 취소',
  excepted: '활동 예외', obligated: '체험 이행 대상', experienced: '체험 완료', no_show: '노쇼', disputed: '분쟁', delayed: '체험 지연',
  in_progress: '체험 진행 중', review_obligated: '리뷰 의무 대상', submitted: '리뷰 제출 인원', not_submitted: '리뷰 미제출',
  submission_versions: '제출 버전(재제출 포함)', approved: '승인 완료 인원', approved_contents: '승인 콘텐츠 URL', pending: '검수 대기',
  in_changes: '보완 요청 중', changes_people: '보완 요청 받은 인원', changes_requests: '보완 요청 횟수', resubmitted: '재제출 인원',
  rejected: '반려', decided: '최종 판정', due_base: '마감 도래 대상', on_time: '기한 내 완료', quota: '모집 목표',
};

// One row per application with only the fields the metrics need (no reviewer identity or contact data).
// Pass campaign ids, or { reviewer } for one reviewer's own applications.
export async function applicationRows(tx, campaignIds) {
  const own = !Array.isArray(campaignIds);
  if (!own && !campaignIds.length) return [];
  return (await tx.query(`SELECT a.campaign_id, a.channel, a.status, a.created_at, a.selected_at,
      x.application_id IS NOT NULL AS excepted,
      EXISTS(SELECT 1 FROM audit_events e WHERE e.action='application.decision' AND e.target=a.id::text AND e.changes->>'from'='selected') AS was_selected,
      o.state AS op_state, o.completed_at AS op_done,
      r.status AS review_status, r.revision,
      s1.submitted_at AS first_submitted,
      (SELECT max(d.created_at) FROM review_decisions d WHERE d.review_id=r.id AND d.decision='approved') AS approved_at,
      (SELECT count(*)::int FROM review_decisions d WHERE d.review_id=r.id AND d.decision='changes') AS changes_n,
      (SELECT count(*)::int FROM review_submissions s WHERE s.review_id=r.id) AS versions,
      CASE WHEN r.status='approved' THEN 1 + COALESCE(jsonb_array_length(sl.content->'additional'),0) ELSE 0 END AS urls,
      c.experience_end, c.review_due${own ? `, c.title, c.kind, c.category, c.details->>'brand' AS brand, sl.content AS approved_content` : ''}
    FROM applications a JOIN campaigns c ON c.id=a.campaign_id
    LEFT JOIN reviewer_activity_exceptions x ON x.application_id=a.id
    LEFT JOIN operations o ON o.application_id=a.id
    LEFT JOIN reviews r ON r.application_id=a.id
    LEFT JOIN review_submissions s1 ON s1.review_id=r.id AND s1.revision=1
    LEFT JOIN review_submissions sl ON sl.review_id=r.id AND sl.revision=r.revision
    WHERE ${own ? 'a.reviewer_id=$1' : 'a.campaign_id=ANY($1::uuid[])'}`, [own ? campaignIds.reviewer : campaignIds])).rows;
}

const ms = v => v == null ? null : new Date(v).getTime();
const avg = list => list.length ? list.reduce((s, v) => s + v, 0) / list.length : null;
// A negative interval means the source records are out of order (reported by the data quality checks); it is
// left out of averages rather than shown as negative time.
const span = (list, from, to) => { if (from && to && ms(to) >= ms(from)) list.push((ms(to) - ms(from)) / 3600000); };

// Counts for a set of application rows. `quota` is the summed recruitment target of the campaigns involved.
export function summarize(rows, quota, now) {
  const t = Object.fromEntries(Object.keys(COUNT_LABELS).map(k => [k, 0]));
  t.quota = quota;
  const nowMs = ms(now);
  const toExperience = [], toSubmit = [], toApprove = [];
  for (const a of rows) {
    t.total++;
    if (a.status === 'cancelled') { t.cancelled++; continue; }
    t.valid++;
    if (a.was_selected && a.status !== 'selected') t.selection_cancelled++;
    if (a.status !== 'selected') { t.unselected++; continue; }
    t.selected++;
    if (a.excepted) { t.excepted++; continue; }
    t.obligated++;
    if (a.op_state === 'no_show') t.no_show++;
    else if (a.op_state === 'disputed') t.disputed++;
    else if (a.op_state !== 'completed') { if (nowMs >= ms(a.experience_end)) t.delayed++; else t.in_progress++; }
    if (a.op_state !== 'completed') continue;
    t.experienced++;
    t.review_obligated++;
    span(toExperience, a.selected_at, a.op_done);
    const approved = a.review_status === 'approved';
    if (approved || nowMs >= ms(a.review_due)) t.due_base++;
    if (!a.review_status) { t.not_submitted++; continue; }
    t.submitted++;
    t.submission_versions += a.versions;
    if (a.revision > 1) t.resubmitted++;
    if (a.changes_n > 0) { t.changes_people++; t.changes_requests += a.changes_n; }
    span(toSubmit, a.op_done, a.first_submitted);
    if (a.review_status === 'submitted') t.pending++;
    if (a.review_status === 'changes') t.in_changes++;
    if (a.review_status === 'rejected') { t.rejected++; t.decided++; }
    if (approved) {
      t.approved++; t.decided++; t.approved_contents += a.urls;
      if (ms(a.first_submitted) <= ms(a.review_due)) t.on_time++;
      span(toApprove, a.first_submitted, a.approved_at);
    }
  }
  return { counts: t, durations: { selectionToExperienceHours: avg(toExperience), experienceToSubmissionHours: avg(toSubmit),
    submissionToApprovalHours: avg(toApprove) } };
}

// Metric values from counts. Percent metrics are on a 0-100 scale; null when the denominator is 0.
export function rates(counts) {
  const out = {};
  for (const m of METRICS) {
    const d = counts[m.denominator];
    out[m.id] = d ? counts[m.numerator] / d * (m.unit === 'percent' ? 100 : 1) : null;
  }
  return out;
}
export const metricsFor = (rows, quota, now) => { const s = summarize(rows, quota, now); return { ...s, rates: rates(s.counts) }; };

// Per-campaign results plus two multi-campaign summaries:
//  - weighted: summed numerators over summed denominators (large campaigns count more);
//  - simple: the plain mean of each campaign's rate, over campaigns where that rate is computable.
export function campaignBreakdown(campaigns, rows, now) {
  const byId = new Map(campaigns.map(c => [c.id, []]));
  for (const r of rows) byId.get(r.campaign_id)?.push(r);
  const per = campaigns.map(c => ({ id: c.id, ...metricsFor(byId.get(c.id), c.quota, now) }));
  const weighted = metricsFor(rows, campaigns.reduce((s, c) => s + c.quota, 0), now);
  const simple = {};
  for (const m of METRICS) {
    const values = per.map(p => p.rates[m.id]).filter(v => v != null);
    simple[m.id] = { value: avg(values), campaigns: values.length };
  }
  return { per, weighted, simple };
}

// Channel breakdown (application channel). Approved URLs are attributed to the channel the reviewer applied with.
export function channelBreakdown(rows, now) {
  const groups = new Map();
  for (const r of rows) { if (!groups.has(r.channel)) groups.set(r.channel, []); groups.get(r.channel).push(r); }
  return [...groups].map(([channel, list]) => {
    const { counts } = summarize(list, 0, now);
    return { channel, valid: counts.valid, selected: counts.selected, submitted: counts.submitted, approved: counts.approved,
      approved_contents: counts.approved_contents };
  }).sort((a, b) => b.valid - a.valid || a.channel.localeCompare(b.channel));
}

// Funnel in people. Each stage is a subset of the previous one.
export function funnel(counts) {
  return [['valid', '유효 신청'], ['selected', '선정'], ['experienced', '체험 완료'], ['submitted', '리뷰 제출'], ['approved', '승인 완료']]
    .map(([id, label]) => ({ id, label, value: counts[id] }));
}

// Bucket start (KST date text) of an instant.
export function bucketOf(value, unit) {
  const t = ms(value), p = kstParts(t);
  if (unit === 'day') return kstDateText(kstDay(t));
  if (unit === 'week') return kstDateText(kstDay(t) - p.dow * 86400000);
  return kstDateText(kstMidnight(p.y, p.m, 1));
}
// Event-based trend: when things happened, regardless of which campaign cohort they belong to.
export const TREND_EVENTS = [['applications', '신청', 'created_at'], ['selections', '선정', 'selected_at'],
  ['experiences', '체험 완료', 'op_done'], ['submissions', '리뷰 1차 제출', 'first_submitted'], ['approvals', '리뷰 승인', 'approved_at']];
export function trends(rows, period, unit, labels) {
  const start = period.start ? ms(period.start) : -Infinity, end = ms(period.end);
  const series = TREND_EVENTS.map(([id, label, field]) => {
    const counts = new Map(labels.map(l => [l, 0]));
    for (const r of rows) {
      const at = ms(r[field]);
      if (at == null || at < start || at >= end) continue;
      if (field === 'op_done' && r.op_state !== 'completed') continue;
      const key = bucketOf(at, unit);
      if (counts.has(key)) counts.set(key, counts.get(key) + 1);
    }
    return { id, label, points: labels.map(l => ({ bucket: l, value: counts.get(l) })) };
  });
  return { unit, series };
}
// Event counts inside [start, end) for headline comparisons.
export function eventCounts(rows, range) {
  if (!range) return null;
  const start = range.start ? ms(range.start) : -Infinity, end = ms(range.end);
  return Object.fromEntries(TREND_EVENTS.map(([id, , field]) => [id, rows.filter(r => {
    const at = ms(r[field]);
    return at != null && at >= start && at < end && (field !== 'op_done' || r.op_state === 'completed');
  }).length]));
}
// Compares two rate maps metric by metric (percentage-point difference for percent metrics).
export function compareRates(current, previous) {
  return Object.fromEntries(METRICS.map(m => [m.id, compare(current[m.id], previous?.[m.id] ?? null, { rate: m.unit === 'percent' })]));
}
export function compareCounts(current, previous) {
  return Object.fromEntries(Object.keys(current).map(k => [k, compare(current[k], previous?.[k] ?? null)]));
}
