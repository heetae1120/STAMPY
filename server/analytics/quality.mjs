// Data quality checks. Every check is a read-only query over the source records; nothing here repairs or
// deletes data. Findings link to the record so an operator can investigate and correct it through the normal,
// audited screens (stamp adjustment, stock adjustment, dispute, etc.).
export const QUALITY_CHECKS = [
  { id: 'over_quota', label: '모집 인원 초과 선정', severity: 'error', sql: `
    SELECT c.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM campaigns c
    JOIN applications a ON a.campaign_id=c.id AND a.status='selected' GROUP BY c.id HAVING count(*)>c.quota` },
  { id: 'missing_stamp_award', label: '승인 리뷰의 스탬프 지급 누락', severity: 'error', sql: `
    SELECT r.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM reviews r
    JOIN applications a ON a.id=r.application_id JOIN campaigns c ON c.id=a.campaign_id
    WHERE r.status='approved' AND c.stamps>0 AND NOT EXISTS (SELECT 1 FROM stamp_ledger l WHERE l.review_id=r.id)` },
  { id: 'award_amount_mismatch', label: '리뷰 지급량과 캠페인 보상 불일치', severity: 'error', sql: `
    SELECT l.id::text AS id, c.title||' · 지급 '||l.amount||' / 기준 '||c.stamps AS detail, '/admin/rewards?account='||l.account_id AS link
    FROM stamp_ledger l JOIN reviews r ON r.id=l.review_id JOIN applications a ON a.id=r.application_id JOIN campaigns c ON c.id=a.campaign_id
    WHERE l.amount<>c.stamps OR l.campaign_id IS DISTINCT FROM c.id OR l.account_id<>a.reviewer_id` },
  { id: 'missing_sticker', label: '승인 리뷰의 스티커 기록 누락', severity: 'warn', sql: `
    SELECT r.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM reviews r
    JOIN applications a ON a.id=r.application_id JOIN campaigns c ON c.id=a.campaign_id
    WHERE r.status='approved' AND NOT EXISTS (SELECT 1 FROM user_stickers s WHERE s.account_id=a.reviewer_id AND s.sticker_id=c.sticker_id)` },
  { id: 'negative_balance', label: '스탬프 잔액 음수', severity: 'error', sql: `
    SELECT account_id AS id, '잔액 '||sum(amount) AS detail, '/admin/rewards?account='||account_id AS link
    FROM stamp_ledger GROUP BY account_id HAVING sum(amount)<0` },
  { id: 'redemption_ledger_mismatch', label: '교환·환급 원장 연결 불일치', severity: 'error', sql: `
    SELECT r.id::text AS id, r.item_name AS detail, '/admin/rewards?status=all' AS link FROM reward_redemptions r
    JOIN stamp_ledger d ON d.id=r.debit_entry_id LEFT JOIN stamp_ledger f ON f.id=r.refund_entry_id
    WHERE d.amount<>-r.cost OR d.account_id<>r.account_id OR (f.id IS NOT NULL AND (f.amount<>r.cost OR f.account_id<>r.account_id))` },
  { id: 'stock_mismatch', label: '리워드 재고와 이동 기록 불일치', severity: 'error', sql: `
    SELECT i.id AS id, i.name||' · 재고 '||i.stock||' / 이동 합계 '||COALESCE(sum(m.delta),0) AS detail, '/admin/rewards' AS link
    FROM reward_items i LEFT JOIN reward_stock_movements m ON m.item_id=i.id GROUP BY i.id HAVING i.stock<>COALESCE(sum(m.delta),0)` },
  { id: 'redemption_stock_mismatch', label: '교환과 재고 차감·복원 기록 불일치', severity: 'error', sql: `
    SELECT r.id::text AS id, r.item_name AS detail, '/admin/rewards?status=all' AS link FROM reward_redemptions r
    WHERE (SELECT count(*) FROM reward_stock_movements m WHERE m.redemption_id=r.id AND m.kind='redemption')<>1
       OR (SELECT count(*) FROM reward_stock_movements m WHERE m.redemption_id=r.id AND m.kind='release')<>(CASE WHEN r.status IN ('cancelled','rejected') THEN 1 ELSE 0 END)` },
  { id: 'approved_without_experience', label: '체험 완료 기록 없는 리뷰 승인', severity: 'warn', sql: `
    SELECT r.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM reviews r
    JOIN applications a ON a.id=r.application_id JOIN campaigns c ON c.id=a.campaign_id LEFT JOIN operations o ON o.application_id=a.id
    WHERE r.status='approved' AND (o.state IS DISTINCT FROM 'completed')` },
  { id: 'selection_without_operation', label: '선정자와 체험 기록 불일치', severity: 'warn', sql: `
    SELECT a.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM applications a JOIN campaigns c ON c.id=a.campaign_id
    LEFT JOIN operations o ON o.application_id=a.id WHERE (a.status='selected') <> (o.application_id IS NOT NULL)` },
  { id: 'review_without_selection', label: '선정되지 않은 신청의 리뷰', severity: 'warn', sql: `
    SELECT r.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM reviews r
    JOIN applications a ON a.id=r.application_id JOIN campaigns c ON c.id=a.campaign_id WHERE a.status<>'selected'` },
  { id: 'invalid_channel', label: '캠페인에 없는 콘텐츠 채널', severity: 'warn', sql: `
    SELECT a.id::text AS id, c.title||' · '||a.channel AS detail, '/admin?campaign='||c.id AS link FROM applications a
    JOIN campaigns c ON c.id=a.campaign_id WHERE NOT a.channel=ANY(c.channels)` },
  { id: 'decision_before_submission', label: '제출보다 앞선 검수 기록', severity: 'warn', sql: `
    SELECT d.id::text AS id, '리뷰 '||d.review_id||' · '||d.revision||'차' AS detail, '/admin/audit?target='||d.review_id AS link
    FROM review_decisions d JOIN review_submissions s ON s.review_id=d.review_id AND s.revision=d.revision WHERE d.created_at<s.submitted_at` },
  { id: 'submission_before_experience', label: '체험 완료보다 앞선 리뷰 제출', severity: 'warn', sql: `
    SELECT r.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM reviews r
    JOIN applications a ON a.id=r.application_id JOIN campaigns c ON c.id=a.campaign_id JOIN operations o ON o.application_id=a.id
    JOIN review_submissions s ON s.review_id=r.id AND s.revision=1 WHERE o.completed_at IS NOT NULL AND s.submitted_at<o.completed_at` },
  { id: 'completed_without_cost', label: '비용이 등록되지 않은 종료 캠페인', severity: 'info', sql: `
    SELECT c.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM campaigns c
    WHERE c.state='completed' AND NOT EXISTS (SELECT 1 FROM campaign_cost_records k WHERE k.campaign_id=c.id)` },
  { id: 'development_fixtures', label: '개발 시드 기록', severity: 'info', sql: `
    SELECT c.id::text AS id, c.title AS detail, '/admin?campaign='||c.id AS link FROM campaigns c WHERE c.details->>'brand'='Phase 02 시드'
    UNION ALL SELECT i.id, i.name, '/admin/rewards' FROM reward_items i WHERE i.id LIKE 'dev-%'` },
];
const SAMPLE = 20;

export async function qualityReport(tx, now) {
  const checks = [];
  for (const check of QUALITY_CHECKS) {
    const rows = (await tx.query(check.sql)).rows;
    checks.push({ id: check.id, label: check.label, severity: check.severity, count: rows.length, samples: rows.slice(0, SAMPLE) });
  }
  return { checkedAt: now, checks,
    notes: ['공개 데모 사이트의 활동은 브라우저에만 저장되고 이 서버로 전송되지 않아요. 서버 통계에는 서버 DB 기록만 포함돼요.',
      '문제는 자동으로 고치지 않아요. 연결된 화면에서 원인을 확인하고 기존 보정·재고 조정 절차로 처리해 주세요.'] };
}
