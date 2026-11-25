import { badge } from './adventure-ui.js';
import { retryStatus } from './experience-state.js';
import { knowledgeReveal, sourceLinks } from './knowledge-reveal.js';

export function learningScreen(ctx, collectible) {
  const e = ctx.encounter;
  if (!e)
    return '<section class="learning-empty"><h1 tabindex="-1">발견을 불러오고 있어요</h1><button class="button secondary" data-action="reload">다시 연결하기</button></section>';
  if (e.phase === 'abandoned')
    return '<section class="learning-empty"><h1 tabindex="-1">잠시 보관한 발견이에요</h1><p>다시 만나볼 카드에서 이어갈 수 있어요.</p><button class="button primary" data-action="learning-back">탐험으로 돌아가기</button></section>';
  if (['won', 'lost', 'revealed'].includes(e.phase)) return outcome(ctx, collectible);
  const hint = e.phase === 'hint';
  return `<section class="lesson-layout discovery-lesson learning-screen ${hint ? 'has-hint' : ''}"><article class="question-panel">
    <div class="learning-meta">${badge(e.card.difficulty)}<span>${e.mode.startsWith('daily') ? '오늘의 발견' : '섬에서 만난 발견'}</span></div>
    <h1 tabindex="-1">${ctx.esc(e.prompt)}</h1>
    ${hint ? `<section class="thinking-hint" aria-labelledby="feedback-heading"><h2 id="feedback-heading" tabindex="-1">힌트와 함께 한 번 더</h2><p>${ctx.esc(e.hint)}</p><small>${e.answers.map((i) => String.fromCharCode(65 + i)).join(', ')}번은 정답이 아니에요. 추가 라이프는 쓰지 않아요.</small></section>` : '<p class="question-life-rule">오답 시 카드당 하루 최대 1라이프 · 힌트 재도전은 무료</p>'}
    <div class="choices">${e.choices.map((choice, index) => `<button class="choice ${e.answers.includes(index) ? 'incorrect' : ''}" data-action="explore-answer" data-choice="${index}" ${e.answers.includes(index) ? 'disabled' : ''}><span class="choice-letter">${String.fromCharCode(65 + index)}</span><span>${ctx.esc(choice)}${e.answers.includes(index) ? '<small class="choice-feedback">선택한 오답</small>' : ''}</span></button>`).join('')}</div>
    <div class="learning-secondary">${hint ? '<button class="text-button" data-action="reveal">정답과 해설을 보고 마치기</button>' : '<button class="text-button" data-action="leave">나중에 풀기</button>'}</div>
  </article></section>`;
}

function outcome(ctx, collectible) {
  const e = ctx.encounter,
    s = ctx.state,
    won = e.phase === 'won';
  const title = won
    ? e.reward.card
      ? '새로운 발견을 모았어요'
      : '내 카드를 다시 읽었어요'
    : '하나 더 알게 됐어요';
  return `<section class="single-result outcome-screen"><header class="outcome-heading"><span class="outcome-kicker">${won ? '나의 지식 한 장' : '배움은 그대로 남아요'}</span><h1 tabindex="-1">${title}</h1><div class="outcome-reward"><span>${e.acknowledged ? '이미 받은 보상' : '이번 발견의 보상'}</span><strong>+${e.reward.points ?? 0}P</strong><span>+${e.reward.xp ?? 0}XP</span></div></header>
    <div class="single-result-layout"><div class="result-card ${won ? '' : 'uncollected-result'}">${collectible(ctx, e.card, { large: true, missing: !won })}</div>
    <article class="knowledge-reveal"><div class="result-takeaway"><h2>${ctx.esc(e.card.title)}</h2><p>${ctx.esc(e.learning?.oneLine ?? e.summary ?? e.explanation)}</p></div>
      ${e.learning?.example ? `<section class="result-example"><h3>이럴 때 떠올려요</h3><p>${ctx.esc(e.learning.example)}</p></section>` : ''}
      ${!won ? `<p class="outcome-retry" data-countdown="${e.retryAt}">${ctx.esc(retryStatus({ retryAt: e.retryAt, now: s.serverTime, lives: s.lives.available, active: Boolean(s.activeEncounter) }).text)}</p><p class="small muted">카드는 정답으로 모아요. 오늘 같은 카드는 라이프를 더 쓰지 않아요.</p>` : ''}
    </article><div class="result-toolbar"><div class="result-actions"><button class="button primary" data-action="finish" data-next="islands">${s.lives.available ? '다음 발견 만나기' : '섬 지도 보기'} ${ctx.icon('arrow')}</button><button class="button secondary" data-action="finish" data-next="home">마을로</button></div>${won ? '<button class="text-button result-collection-link" data-action="finish" data-next="cards">도감에서 내 카드 보기 →</button>' : ''}</div>
    <section class="result-reading" aria-label="발견 더 읽기">${e.confusion ? `<details class="confusion-details"><summary>헷갈린 말도 알아보기</summary><p>${ctx.esc(e.confusion)}</p></details>` : ''}<details class="result-details"><summary>더 깊이 읽기 · 해설과 출처</summary><div class="result-details-body">${knowledgeReveal(ctx, e, { includeOneLine: false })}${sourceLinks(ctx, e)}</div></details></section></div>
  </section>`;
}
