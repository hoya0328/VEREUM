const DAY = 86_400_000;
const validScope = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(value);

/** Presentation preferences only. Never store card IDs, notes, answers or recovery keys. */
export function createHomeContinuity({ storage } = {}) {
  const dismissedBackup = new Set();
  let scope = null,
    rediscoveryDismissed = false;
  const local = () => storage ?? globalThis.localStorage;
  function sync(state) {
    if (scope !== state?.recordScope) {
      scope = state?.recordScope ?? null;
      rediscoveryDismissed = false;
    }
  }
  function backupHidden() {
    if (!validScope(scope)) return false;
    if (dismissedBackup.has(scope)) return true;
    try {
      return local()?.getItem('vereum-record-reminder:' + scope) === 'dismissed';
    } catch {
      return false;
    }
  }
  return {
    snapshot(state) {
      sync(state);
      const owned = (state?.collection ?? []).filter((card) => card.owned === true);
      return {
        showBackup:
          Boolean(state?.player?.avatar) &&
          owned.length === 1 &&
          !state?.recordSafety?.configured &&
          !backupHidden(),
        rediscovery: rediscoveryDismissed ? null : rediscoveryCard(state),
      };
    },
    dismissBackup(state) {
      sync(state);
      if (!validScope(scope)) return;
      dismissedBackup.add(scope);
      try {
        local()?.setItem('vereum-record-reminder:' + scope, 'dismissed');
      } catch {
        // A blocked browser preference must never block learning.
      }
    },
    dismissRediscovery(state) {
      sync(state);
      rediscoveryDismissed = true;
    },
  };
}

export function rediscoveryCard(state) {
  const now = Number(state?.serverTime);
  if (!Number.isFinite(now) || !validScope(state?.recordScope)) return null;
  const candidates = (state.collection ?? []).filter(
    (card) =>
      card.owned === true &&
      typeof card.id === 'string' &&
      /^[a-z0-9-]+$/.test(card.id) &&
      Number.isFinite(card.acquiredAt) &&
      now - card.acquiredAt >= 2 * DAY,
  );
  candidates.sort(
    (a, b) => Number(Boolean(b.noted)) - Number(Boolean(a.noted)) || a.acquiredAt - b.acquiredAt,
  );
  const card = candidates[0];
  // Deliberately project public owned-card content. Search text can contain private notes.
  return card
    ? { id: card.id, title: card.title, summary: card.summary ?? '', noted: Boolean(card.noted) }
    : null;
}

export function firstRecordReminder(ctx) {
  if (!ctx.continuity?.showBackup) return '';
  return `<section class="first-record-reminder" aria-labelledby="first-record-title"><div><h2 id="first-record-title">첫 발견을 오래 간직하려면</h2><p>쿠키를 지우거나 폰을 바꿀 때를 위해 복구 방법을 알아두세요.</p></div><div class="continuity-actions"><button class="button secondary" data-action="about">기록 보관 방법</button><button class="text-button" data-action="dismiss-backup-reminder">나중에</button></div></section>`;
}

export function rediscovery(ctx) {
  const card = ctx.continuity?.rediscovery;
  if (!card) return '';
  return `<section class="knowledge-rediscovery" aria-labelledby="rediscovery-title"><div class="section-top"><h2 id="rediscovery-title">전에 알게 된 말</h2><button class="text-button" data-action="dismiss-rediscovery">오늘은 접어두기</button></div><button class="rediscovery-card" data-action="explore-card" data-card="${ctx.esc(card.id)}"><strong>${ctx.esc(card.title)}</strong><span>${ctx.esc(card.summary)}</span><small>${card.noted ? '이 카드에 남긴 내 메모도 함께 읽어요.' : '한 번 더 읽어보기'}</small></button><p class="small muted">다시 풀지 않아도 괜찮아요. 읽기에는 라이프를 쓰지 않아요.</p></section>`;
}

export function mapTrails(ctx) {
  const trails = (ctx.state.trails ?? []).filter((trail) => trail.regionId === ctx.selectedIsland);
  if (!trails.length) return '';
  return `<section class="map-knowledge-trails" aria-labelledby="map-trails-title"><div class="section-top"><h2 id="map-trails-title">이 섬에서 이어갈 여정</h2><button class="text-button" data-action="trails-open">모두 보기</button></div><div>${trails.map((trail) => `<button data-action="trail-open" data-trail="${ctx.esc(trail.id)}"><span>${ctx.esc(trail.title)}</span><small>${trail.completed}/${trail.total}장</small></button>`).join('')}</div><p class="small muted">여정은 수집 목표예요. 물음표에서는 난도 안에서 무작위로 만나요.</p></section>`;
}
