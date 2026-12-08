// Rule-based rerun recommendations for one campaign. Every rule reads only the KPI counts and rates of that
// campaign and states the numbers it used, so the business can check the reasoning. Review tone, ratings or
// "positive" content are never inputs. Nothing is applied automatically: a recommendation can at most prefill
// the clone form (quota), which the business still edits and saves itself.
export const RECOMMENDATION_VERSION = 'rec-2026.12-v1';
export const MIN_VALID = 5;

const pct = v => v == null ? '계산 불가' : (Math.round(v * 10) / 10) + '%';
const ratio = v => v == null ? '계산 불가' : (Math.round(v * 100) / 100) + '배';
const ppl = v => v + '명';
const STATES = { scheduled: '모집 예정', open: '모집 중', closed: '모집 마감', selecting: '선정 중', experiencing: '체험 중', reviewing: '리뷰 진행',
  completed: '완료', cancelled: '취소', archived: '보관' };
const CHANNEL = { blog: '블로그', instagram: '인스타그램', youtube: '유튜브', shortform: '숏폼' };

export function recommend(a) {
  const { counts: k, rates: r, channels = [], partial, campaign } = a;
  const out = [];
  const add = (id, level, title, reason, evidence, action) => out.push({ id, level, title, reason, evidence, ...(action ? { action } : {}) });
  if (partial) add('partial', 'info', '진행 중인 캠페인이에요', '모집·체험·리뷰가 끝나지 않아 아래 추천은 현재까지의 기록 기준이에요.',
    [{ label: '캠페인 상태', value: STATES[campaign.state] || campaign.state }]);
  if (k.valid < MIN_VALID) {
    add('insufficient', 'info', '판단할 데이터가 부족해요', `유효 신청자가 ${MIN_VALID}명 미만이면 비율이 크게 흔들려 재진행 판단에 쓰지 않아요.`,
      [{ label: '유효 신청자', value: ppl(k.valid) }, { label: '기준', value: ppl(MIN_VALID) + ' 이상' }]);
    return out;
  }
  if (r.competition != null && r.competition < 1) {
    const quota = Math.max(1, k.valid);
    add('low_demand', 'warn', '모집 기간 연장 또는 모집 인원 축소를 검토해 보세요',
      '모집 인원보다 유효 신청자가 적었어요. 같은 조건이라면 모집 기간을 늘리거나 인원을 실제 신청 규모에 맞추는 편이 안전해요.',
      [{ label: '모집 경쟁률', value: ratio(r.competition) }, { label: '유효 신청자', value: ppl(k.valid) }, { label: '모집 목표', value: ppl(k.quota) }],
      { type: 'clone', quota, label: `모집 인원 ${quota}명으로 재진행 초안 만들기` });
  } else if (r.fill_rate != null && r.fill_rate < 80) {
    add('low_fill', 'warn', '선정 인원이 목표에 못 미쳤어요',
      '신청자는 충분했지만 선정이 목표보다 적었어요. 선정 기준(채널·이력 조건)을 다시 확인해 보세요.',
      [{ label: '모집 충족률', value: pct(r.fill_rate) }, { label: '선정', value: ppl(k.selected) }, { label: '모집 목표', value: ppl(k.quota) }]);
  }
  if (r.competition != null && r.competition >= 3 && (r.fill_rate ?? 0) >= 100) {
    const quota = Math.min(k.valid, Math.ceil(k.quota * 1.5));
    add('high_demand', 'good', '같은 조건 재진행이나 모집 인원 확대를 검토해 보세요',
      '모집 인원 대비 신청이 3배 이상이었고 목표 인원을 모두 선정했어요. 제공 수량이 허락하면 인원을 늘려도 신청이 충분할 가능성이 높아요.',
      [{ label: '모집 경쟁률', value: ratio(r.competition) }, { label: '모집 충족률', value: pct(r.fill_rate) }],
      { type: 'clone', quota, label: `모집 인원 ${quota}명으로 재진행 초안 만들기` });
  }
  if (r.experience_rate != null && r.experience_rate < 80) {
    add('experience', 'warn', '체험 안내와 일정 조율을 강화해 보세요',
      '선정 후 체험을 완료하지 못한 인원이 20%를 넘었어요. 방문 가능 시간·수령 안내를 더 일찍, 더 구체적으로 알려 주세요.',
      [{ label: '체험 완료율', value: pct(r.experience_rate) }, { label: '체험 완료', value: ppl(k.experienced) }, { label: '노쇼', value: ppl(k.no_show) },
        { label: '체험 이행 대상', value: ppl(k.obligated) }]);
  }
  if (r.submission_rate != null && r.submission_rate < 80) {
    add('submission', 'warn', '리뷰 제출 안내를 강화하거나 작성 기간을 늘려 보세요',
      '체험을 마친 인원 중 리뷰를 제출하지 않은 비율이 20%를 넘었어요.',
      [{ label: '리뷰 제출율', value: pct(r.submission_rate) }, { label: '리뷰 미제출', value: ppl(k.not_submitted) }, { label: '리뷰 의무 대상', value: ppl(k.review_obligated) }]);
  }
  if (r.on_time_rate != null && r.on_time_rate < 70) {
    add('deadline', 'warn', '리뷰 작성 기간 연장을 검토해 보세요',
      '마감이 지난 대상 중 기한 안에 승인까지 끝난 비율이 70% 미만이에요.',
      [{ label: '마감 준수율', value: pct(r.on_time_rate) }, { label: '기한 내 완료', value: ppl(k.on_time) }, { label: '마감 도래 대상', value: ppl(k.due_base) }]);
  }
  if (k.submitted > 0 && k.changes_people / k.submitted >= 0.5) {
    add('guide', 'warn', '미션과 가이드 문구를 더 분명하게 써 보세요',
      '리뷰를 제출한 인원의 절반 이상이 보완 요청을 받았어요. 필수 미션·제공 표기 안내가 모호했을 수 있어요.',
      [{ label: '보완 요청 받은 인원', value: ppl(k.changes_people) }, { label: '리뷰 제출 인원', value: ppl(k.submitted) },
        { label: '보완 요청 횟수', value: k.changes_requests + '회' }]);
  }
  const withContent = channels.filter(c => c.approved_contents > 0);
  if (withContent.length >= 2) {
    const top = [...withContent].sort((x, y) => y.approved_contents - x.approved_contents)[0];
    add('channel', 'info', `${CHANNEL[top.channel] || top.channel} 채널에서 승인 콘텐츠가 가장 많았어요`,
      '다음 캠페인 채널 구성을 정할 때 참고해 보세요. 콘텐츠 반응(조회·좋아요)은 수집하지 않으므로 채널 성과로 단정하지 않아요.',
      withContent.map(c => ({ label: CHANNEL[c.channel] || c.channel, value: c.approved_contents + '건' })));
  }
  if (!out.some(x => x.level === 'warn') && (r.mission_completion ?? 0) >= 80) {
    add('steady', 'good', '현재 운영 방식을 유지해도 좋아요',
      '선정자 대비 승인 완료율이 80% 이상이고 주의가 필요한 지표가 없어요.',
      [{ label: '선정자 대비 승인 완료율', value: pct(r.mission_completion) }], { type: 'clone', quota: k.quota, label: '같은 조건으로 재진행 초안 만들기' });
  }
  return out;
}
