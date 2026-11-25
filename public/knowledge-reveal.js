export function knowledgeReveal(ctx, content, { includeOneLine = true } = {}) {
  if (!content.learning) return `<p>${ctx.esc(content.explanation ?? '')}</p>`;
  return `<div class="learning-parts">${[
    ['oneLine', '오늘 배운 한 줄'],
    ['why', '왜 그럴까요?'],
    ['example', '이럴 때 떠올려요'],
    ['limit', '기억할 범위'],
  ]
    .filter(([key]) => (includeOneLine || key !== 'oneLine') && content.learning[key])
    .map(
      ([key, title]) =>
        `<section><h3>${title}</h3><p>${ctx.esc(content.learning[key])}</p></section>`,
    )
    .join('')}</div>`;
}

export function sourceLinks(ctx, content) {
  const entries = content.evidence?.length
    ? content.evidence
    : content.source
      ? [content.source]
      : [];
  const seen = new Set();
  return entries
    .flatMap((source) => {
      let url;
      try {
        url = new URL(source.url);
      } catch {
        return [];
      }
      if (url.protocol !== 'https:' || seen.has(url.href)) return [];
      seen.add(url.href);
      return [
        `<div class="knowledge-source"><a class="source" href="${ctx.esc(url.href)}" target="_blank" rel="noopener noreferrer">출처: ${ctx.esc(source.label || url.hostname)} ↗</a><span class="source-date">확인 ${ctx.esc(source.checkedAt ?? '')}</span>${source.locator ? `<p class="small muted">${ctx.esc(source.locator)}</p>` : ''}</div>`,
      ];
    })
    .join('');
}
