export function feedbackForm(ctx, card) {
  if (!card.owned && !card.learning && !card.explanation) return '';
  const { esc } = ctx;
  if (ctx.sentFeedback?.has(card.id) || card.feedbackToday)
    return '<p class="feedback-thanks" role="status">의견을 남겼어요. 내용 검토에 참고할게요.</p>';
  const draft = ctx.feedbackDrafts?.get(card.id);
  const requestId = draft?.requestId ?? crypto.randomUUID();
  const reasons = [
    ['unclear', '설명이 모호해요'],
    ['correction', '정답이나 내용이 달라요'],
    ['difficulty', '난도가 맞지 않아요'],
    ['other', '다른 의견이에요'],
  ];
  return `<details class="content-feedback" ${draft ? 'open' : ''}><summary>이 설명에 의견 남기기</summary><form data-content-feedback data-card="${esc(card.id)}" data-request="${requestId}"><label for="feedback-reason">어떤 점이 아쉬웠나요?</label><select id="feedback-reason" name="reason">${reasons.map(([id, label]) => `<option value="${id}" ${draft?.reason === id ? 'selected' : ''}>${label}</option>`).join('')}</select><label for="feedback-message">덧붙일 내용 <span class="muted">선택</span></label><textarea id="feedback-message" name="message" rows="3" maxlength="1200" placeholder="어떤 부분이 궁금하거나 달랐는지 알려주세요.">${esc(draft?.message ?? '')}</textarea><p class="small muted">600자까지 남길 수 있어요. 개인정보는 적지 마세요. 개별 답변 대신 콘텐츠 검토에 참고해요.</p><div class="feedback-actions"><button class="text-button" type="button" data-action="discard-feedback" data-card="${esc(card.id)}">취소</button><button class="button secondary" type="submit">의견 남기기</button></div></form></details>`;
}
