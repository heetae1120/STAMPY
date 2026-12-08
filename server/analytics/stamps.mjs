// Stamp ledger classification shared by reviewer and admin analytics. The ledger is append-only; each row is
// classified by what it is linked to. Expiry is not implemented, so EXPIRE is always 0.
//   EARN    review approval (review_id set)
//   SPEND   reward redemption debit (reward_redemptions.debit_entry_id)
//   REFUND  redemption cancel/reject refund (reward_redemptions.refund_entry_id)
//   ADJUST  operator adjustment (stamp_adjustments.ledger_entry_id) or an older unlinked manual row (legacy)
// Stamps are an in-service reward currency. They are not cash and are never shown as convertible to money.
export const LEDGER_SOURCE = `CASE WHEN l.review_id IS NOT NULL THEN 'earn'
  WHEN EXISTS (SELECT 1 FROM reward_redemptions r WHERE r.debit_entry_id=l.id) THEN 'spend'
  WHEN EXISTS (SELECT 1 FROM reward_redemptions r WHERE r.refund_entry_id=l.id) THEN 'refund'
  WHEN EXISTS (SELECT 1 FROM stamp_adjustments a WHERE a.ledger_entry_id=l.id) THEN 'adjust' ELSE 'legacy_adjust' END`;
export const SOURCES = ['earn', 'spend', 'refund', 'adjust', 'legacy_adjust'];
export const SOURCE_LABELS = { earn: '리뷰 승인 적립', spend: '리워드 교환 사용', refund: '교환 취소·반려 환급', adjust: '운영 보정', legacy_adjust: '이전 방식 보정', expire: '소멸(미운영)' };

// Totals per source. `amount` keeps its sign (spend is negative).
export function sumBySource(rows) {
  const out = Object.fromEntries([...SOURCES, 'expire'].map(k => [k, 0]));
  for (const r of rows) out[r.source] += r.amount;
  return out;
}
