import { badge } from './adventure-ui.js';
import { cardImage } from './island-world.js';
import { knowledgeReveal, sourceLinks } from './knowledge-reveal.js';
import { feedbackForm } from './content-feedback.js';
import { readingPreferences } from './reading-preferences.js';
import { renderConnections } from './knowledge-connections.js';

export function cardReader(ctx, card, after = '') {
  const { esc, icon } = ctx;
  const region = ctx.state.regions.find((r) => r.id === card.regionId);
  const journal = card.journal ?? { saved: false, note: '', revision: 0 };
  const draft = ctx.noteDrafts?.get(card.id);
  const note = draft?.text ?? journal.note;
  const hasKnowledge = Boolean(card.learning || card.explanation);
  const image = card.owned ? cardImage(card) : '/assets/illustrated/card-back.webp';
  return `<article class="knowledge-reader" data-reader-card="${esc(card.id)}">
    <header class="reader-heading"><p class="reader-domain">${esc(region?.domain ?? '이전 탐험')}</p><h2>${esc(card.title)}</h2><div class="reader-meta">${badge(card.difficulty)}<span>${card.owned ? '모은 카드' : '미수집 카드'}${card.number != null ? ` · No.${String(card.number).padStart(3, '0')}` : ''}</span></div></header>
    <div class="reader-lead"><img src="${esc(image)}" class="reader-thumbnail" alt="${card.owned ? esc(card.title) + ' 일러스트' : '미수집 카드 뒷면'}"><div><h3>${hasKnowledge ? '어떤 뜻일까요?' : '아직 만나지 않은 지식'}</h3><p class="reader-definition">${esc(card.learning?.oneLine ?? card.summary ?? (hasKnowledge ? card.explanation : '문제를 마치면 뜻과 사용 예를 읽을 수 있어요.'))}</p>${card.owned ? `<button class="button secondary reader-save" data-action="save-card" data-card="${esc(card.id)}" aria-pressed="${journal.saved}">${icon('bookmark')}<span>${journal.saved ? '저장한 카드' : '따로 저장하기'}</span></button>` : ''}</div></div>
    ${card.owned ? `<div class="reader-utilities"><button class="button secondary" data-action="card-compare" data-card="${esc(card.id)}">${icon('cards')}나란히 읽기</button><button class="button secondary" data-action="card-postcard" data-card="${esc(card.id)}">${icon('download')}엽서 만들기</button><button class="button secondary" data-action="qa-definition-copy" data-card="${esc(card.id)}">뜻 한 줄 복사</button></div><details class="reader-art"><summary>일러스트 크게 보기</summary><img src="${esc(image)}" alt="${esc(card.title)} 카드 일러스트" loading="lazy"></details>` : ''}
    ${hasKnowledge ? readingPreferences(ctx) : ''}
    ${hasKnowledge ? `<section class="reader-knowledge">${knowledgeReveal(ctx, card, { includeOneLine: false })}${sourceLinks(ctx, card)}</section>` : '<p class="small muted">정답을 맞히면 일러스트 카드 한 장이 도감에 남아요.</p>'}
    ${card.owned ? `<form class="card-note" data-card-note data-card="${esc(card.id)}" data-revision="${draft?.baseRevision ?? journal.revision}"><label for="card-note-input">나의 메모</label><p class="small muted">이 말이 떠오른 순간을 적어두세요. 나에게만 보여요.</p><textarea id="card-note-input" name="note" data-note-input rows="3" maxlength="1200" placeholder="다음에 이 지식을 쓰고 싶은 순간은?">${esc(note)}</textarea><div class="note-controls"><span class="small muted" data-note-count>${[...note].length}/600자</span><div class="note-actions"><button class="text-button" type="button" data-action="discard-note" data-card="${esc(card.id)}" ${draft ? '' : 'hidden'}>작성 취소</button><button class="button secondary" type="submit">메모 저장</button></div></div><p class="note-status small" data-note-status role="status">${draft ? '작성 중인 내용이에요. 아직 저장하지 않았어요.' : journal.note ? '저장한 메모예요.' : '저장 전 메모는 앱을 닫으면 사라져요.'}</p>${draft?.conflict ? `<section class="note-conflict" role="status"><h3>다른 화면에서 바뀐 메모</h3><p>${esc(journal.note || '저장된 메모가 없어요.')}</p><p class="small">위 작성 내용은 그대로 남겼어요. 아래 버튼으로 이 변경을 확인한 다음 저장해주세요.</p><button type="button" class="button secondary" data-action="note-reviewed" data-card="${esc(card.id)}" data-revision="${journal.revision}">변경 내용을 확인했어요</button></section>` : ''}</form>` : ''}
    ${card.owned ? renderConnections(ctx, card.connections) : ''}
    ${feedbackForm(ctx, card)}${after}
  </article>`;
}
