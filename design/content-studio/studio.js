import { questions } from './catalog.js';
import { sources } from './sources.js';
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
const labels = { bronze: '브론즈', silver: '실버', gold: '골드' },
  regions = { harbor: '생활경제', civic: '사회제도', science: '과학기술' };
$('#reviewed-count').textContent =
  `${questions.filter((q) => q.prototypeEnabled && q.review?.factChecked).length}개`;
const reviewEvidence = (q) =>
  `<section><h3>문항별 대조 근거</h3><p>${q.review?.factChecked ? 'AI 편집자가 아래 원문의 해당 범위와 대조했어요. 실사용 난도 보정과 공개 승인 여부는 별도예요.' : '아직 원문 대조를 마치지 않았어요.'}</p>${(
    q.evidence ?? []
  )
    .filter((e) => {
      try {
        const url = new URL(e.url);
        return url.protocol === 'https:' && !url.username && !url.password;
      } catch {
        return false;
      }
    })
    .map(
      (e) =>
        `<p><a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.label)}</a> · 확인 ${esc(e.checkedAt)}<br>${esc(e.locator)}<br>${esc(e.claim ?? '')}</p>`,
    )
    .join('')}</section>`;
let page = 0,
  filtered = [];
function render() {
  const region = $('#region').value,
    grade = $('#grade').value,
    term = $('#search').value.trim();
  filtered = questions.filter(
    (q) =>
      (region === 'all' || q.regionId === region) &&
      (grade === 'all' || q.difficulty === grade) &&
      (!term || (q.title + q.takeaway + q.topic).includes(term)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 12));
  page = Math.min(page, pages - 1);
  $('#grid').innerHTML = filtered
    .slice(page * 12, page * 12 + 12)
    .map(
      (q) =>
        `<button class="card ${q.difficulty}" data-id="${q.id}"><img src="/assets/cards/${q.id}.svg" alt="${esc(q.title)} 카드 아트 시안" loading="lazy"><span class="meta">${regions[q.regionId]} · ${labels[q.difficulty]}</span><strong>${esc(q.title)}</strong><p>${esc(q.takeaway)}</p><small>문제와 힌트 · ${q.review?.factChecked ? 'AI 편집 검수' : '검수 대기'}</small></button>`,
    )
    .join('');
  $('#count').textContent =
    `${filtered.length}개 문항 · 현재 ${page * 12 + 1 > filtered.length ? 0 : page * 12 + 1}~${Math.min((page + 1) * 12, filtered.length)}개`;
  $('#page').textContent = `${page + 1} / ${pages}`;
  $('#prev').disabled = !page;
  $('#next').disabled = page >= pages - 1;
}
for (const id of ['#region', '#grade', '#search'])
  $(id).addEventListener(id === '#search' ? 'input' : 'change', () => {
    page = 0;
    render();
  });
$('#prev').onclick = () => {
  page--;
  render();
};
$('#next').onclick = () => {
  page++;
  render();
};
$('#grid').onclick = (event) => {
  const button = event.target.closest('[data-id]');
  if (!button) return;
  const q = questions.find((x) => x.id === button.dataset.id);
  $('#detail').innerHTML =
    `<div><img src="/assets/cards/${q.id}.svg" alt="${esc(q.title)} 카드 시안"><p>${regions[q.regionId]} · ${labels[q.difficulty]}</p><small>편집자용 초안 · 보상과 기록 없음</small></div><article><h2 id="detail-title" tabindex="-1">${esc(q.title)}</h2><p class="prompt">${esc(q.prompt)}</p><div class="choices">${q.choices.map((choice, i) => `<button data-choice="${i}">${String.fromCharCode(65 + i)}. ${esc(choice)}</button>`).join('')}</div><div id="feedback" role="status"></div><details><summary>힌트 미리보기</summary><p class="hint">${esc(q.hint)}</p></details><details><summary>해설과 검수 메모</summary><h3>오늘 남길 지식</h3><p>${esc(q.explanation)}</p><h3>후속 확인 항목</h3><p>정답·오답의 배타성, 생활 속 구체 예시, 난도, 사실과 예외, 출처 문단별 근거, 그림의 개념 전달력을 확인해야 해요.</p><p>출처 탐색 묶음: ${q.sourceCandidates
      .map((id) => sources[id])
      .filter((s) => s && s.url.startsWith('https://'))
      .map(
        (s) =>
          `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a> (${esc(s.access)})`,
      )
      .join(' · ')}. 후보 링크만으로 검증을 마친 것이 아니에요.</p></details></article>`;
  $('#detail article').insertAdjacentHTML('beforeend', reviewEvidence(q));
  $('#detail .choices').onclick = (e) => {
    const b = e.target.closest('[data-choice]');
    if (!b) return;
    const right = Number(b.dataset.choice) === q.correct;
    b.classList.add(right ? 'right' : 'wrong');
    $('#feedback').innerHTML = right
      ? `<div class="feedback"><strong>오늘 남길 지식</strong><p>${esc(q.explanation)}</p></div>`
      : `<p class="hint">다른 관점으로 생각해보세요. ${esc(q.hint)}</p>`;
  };
  $('dialog').showModal();
  $('#detail-title').focus();
};
$('#close').onclick = () => $('dialog').close();
render();
