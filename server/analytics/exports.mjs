import { audit } from '../records.mjs';
import { requireThat } from '../validation.mjs';

// CSV and export bookkeeping shared by business, reviewer and admin analytics.
// - Every cell is quoted; a cell starting with = + - @ tab CR LF gets a leading apostrophe so spreadsheet apps
//   do not run it as a formula (CSV injection).
// - Files start with a UTF-8 BOM and use CRLF so Excel opens Korean text correctly.
export function csvCell(value) {
  const s = value == null ? '' : typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : String(value);
  return '"' + s.replace(/^[\s﻿]*[=+\-@\u0009\u000D\u000A]/u, m => "'" + m).replaceAll('"', '""') + '"';
}
export const csvText = (header, rows) => '﻿' + [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');

// Limits per actor across all analytics exports and report downloads.
export const EXPORT_LIMIT = { count: 30, minutes: 10 };

// Checks the rate limit, records the export in analytics_export_events and the audit log.
export async function recordExport(tx, actor, scope, organization, dataset, params, rows) {
  const { n } = (await tx.query(`SELECT count(*)::int AS n FROM analytics_export_events
    WHERE actor_id=$1 AND created_at > now() - make_interval(mins => $2)`, [actor.id, EXPORT_LIMIT.minutes])).rows[0];
  requireThat(n < EXPORT_LIMIT.count, `내보내기는 ${EXPORT_LIMIT.minutes}분에 ${EXPORT_LIMIT.count}번까지 할 수 있어요. 잠시 후 다시 시도해 주세요.`, 429, 'RATE_LIMITED');
  await tx.query(`INSERT INTO analytics_export_events(actor_id,scope,organization_id,dataset,params,rows) VALUES($1,$2,$3,$4,$5,$6)`,
    [actor.id, scope, organization, dataset, JSON.stringify(params), rows]);
  await audit(tx, actor.id, null, 'analytics.export', dataset, scope + ' 분석 내보내기', { scope, organization, dataset, rows, params });
}
// Readable number for CSV: rates rounded to 0.1, ratios to 0.01; null stays empty ("계산 불가").
export const fixed = (v, digits = 1) => v == null ? '' : Number(v.toFixed(digits));
export const queryParams = (query, keys) => Object.fromEntries(keys.filter(k => query.get(k)).map(k => [k, query.get(k)]));
