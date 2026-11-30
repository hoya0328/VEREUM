const domainLabels = Object.freeze({
  harbor: '생활경제',
  civic: '사회와 미디어',
  science: '우주와 항공',
});
const gradeLabels = Object.freeze({ bronze: '브론즈', silver: '실버', gold: '골드' });
const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function noteDate(value) {
  return Number.isFinite(value) && Math.abs(value) <= 8640000000000000
    ? dateFormatter.format(value)
    : '저장일 미확인';
}

export function filterNotebookEntries(entries, query = '') {
  const search =
    typeof query === 'string'
      ? query.trim().normalize('NFC').toLocaleLowerCase('ko-KR').slice(0, 120)
      : '';
  const seen = new Set();
  return (Array.isArray(entries) ? entries : []).filter((entry) => {
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      !/^[a-z0-9-]+$/.test(entry.id) ||
      typeof entry.title !== 'string' ||
      typeof entry.note !== 'string' ||
      !entry.note.trim() ||
      seen.has(entry.id)
    )
      return false;
    seen.add(entry.id);
    return (
      !search ||
      [entry.title, entry.summary ?? '', entry.note, domainLabels[entry.regionId] ?? '']
        .join(' ')
        .normalize('NFC')
        .toLocaleLowerCase('ko-KR')
        .includes(search)
    );
  });
}

export function renderNotebook(ctx, data, query = '') {
  const { esc } = ctx;
  const all = filterNotebookEntries(data?.entries),
    entries = filterNotebookEntries(all, query);
  const searching = typeof query === 'string' && query.trim().length > 0;
  return `<section class="kn-notebook"><header class="kn-heading"><p>나의 지식 노트</p><h2>읽은 말에, 나의 생각을</h2><span>카드에 저장한 메모만 모았어요.</span></header>
    ${
      all.length
        ? `<form class="kn-search" data-notebook-search><label for="knowledge-note-query">단어·뜻·내 메모에서 찾기</label><div><input id="knowledge-note-query" name="query" type="search" maxlength="120" value="${esc(query)}" placeholder="어떤 순간을 적어두었나요?" autocomplete="off"><button class="button secondary" type="submit">찾기</button></div></form>
    <div class="kn-results"><p role="status">${searching ? '검색한 메모' : '저장한 메모'} <strong>${entries.length}개</strong></p><span>최근 저장한 순서</span></div>`
        : ''
    }
    <div class="kn-entries">${entries.length ? entries.map((entry) => `<article class="kn-entry"><header><span>${esc(domainLabels[entry.regionId] ?? '이전 탐험')}${entry.archived ? ' · 이전 카드' : ''}</span><time datetime="${Number.isFinite(entry.updatedAt) && Math.abs(entry.updatedAt) <= 8640000000000000 ? new Date(entry.updatedAt).toISOString() : ''}">${esc(noteDate(entry.updatedAt))}</time></header><h3>${esc(entry.title)}</h3>${entry.summary ? `<p class="kn-summary">${esc(entry.summary)}</p>` : ''}<div class="kn-memo"><p class="kn-note-copy">${esc(entry.note)}</p></div><button class="text-button kn-card-link" data-action="explore-card" data-card="${esc(entry.id)}">카드 열기<span aria-hidden="true">↗</span></button></article>`).join('') : `<div class="kn-empty"><h3>${all.length ? '이 검색어의 메모는 없어요' : '나만의 뜻을 남겨보세요'}</h3><p>${all.length ? '검색어를 짧게 바꾸거나 비워서 다시 찾아보세요.' : '모은 카드에서 떠오른 생각을 적으면, 이 노트에서 한 번에 읽을 수 있어요.'}</p>${all.length ? '' : '<button class="button secondary" data-action="nav" data-view="cards">모은 카드 보러 가기</button>'}</div>`}</div>
    ${all.length ? `<section class="kn-export"><h3>내 노트를 기기에 보관하기</h3><p>개인 메모가 포함된 텍스트 파일이에요. ${searching ? '지금 검색한 결과만' : '카드에 저장한 메모 전체를'} 기기에 저장해요.</p><button class="button secondary" data-action="notebook-download" ${entries.length ? '' : 'disabled'}>${searching ? '검색 결과' : '전체 메모'} ${entries.length}개 저장</button><small>공유하거나 외부 서비스에 보내지 않아요.</small></section>` : ''}</section>`;
}

/** Plain text only: deliberately exclude IDs, answers, private account fields and raw objects. */
export function createNotebookText(entries, { query = '' } = {}) {
  const notes = filterNotebookEntries(entries, query);
  return [
    'VEREUM · 나의 지식 노트',
    `${typeof query === 'string' && query.trim() ? '검색 결과' : '전체 메모'} ${notes.length}개`,
    '이 파일에는 내가 저장한 개인 메모가 포함되어 있어요.',
    '',
    ...notes.flatMap((entry, index) => [
      `${index + 1}. ${entry.title}`,
      `${domainLabels[entry.regionId] ?? '이전 탐험'}${gradeLabels[entry.difficulty] ? ' · ' + gradeLabels[entry.difficulty] : ''}${entry.archived ? ' · 이전 카드' : ''}`,
      `메모 저장일 ${noteDate(entry.updatedAt)}`,
      ...(entry.summary ? ['', '뜻', entry.summary] : []),
      '',
      '나의 메모',
      entry.note,
      '',
      '────────────────────────',
      '',
    ]),
  ].join('\n');
}

export function downloadNotebook(entries, { query = '' } = {}) {
  const count = filterNotebookEntries(entries, query).length;
  if (!count) throw new Error('저장할 메모가 없어요. 검색어를 바꿔주세요.');
  const text = createNotebookText(entries, { query });
  const blob = new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  const fileName = 'VEREUM-나의지식노트.txt';
  try {
    link.href = url;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  return { count, fileName };
}
