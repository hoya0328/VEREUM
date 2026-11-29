const day = (value) =>
  new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(value);

export function recordSafetyPanel(ctx) {
  const safety = ctx.state.recordSafety ?? { configured: false };
  const used = Boolean(safety.lastRecoveredAt);
  const expired = !used && safety.createdAt && safety.expiresAt <= ctx.state.serverTime;
  const title = safety.configured
    ? '사용할 수 있는 복구키가 있어요'
    : used
      ? '이전 복구키는 사용했어요'
      : expired
        ? '복구키가 만료됐어요'
        : '복구키를 미리 보관해두세요';
  const description = safety.configured
    ? `${day(safety.expiresAt)}까지 · 한 번 사용 가능`
    : used
      ? '한 번 사용한 키는 다시 쓸 수 없어요. 다음 복구를 위해 새로 만들어주세요.'
      : expired
        ? '현재 연결에서 새 복구키를 만들어 안전하게 보관해주세요.'
        : '복구키로 카드·메모·포인트·꾸미기 기록을 다시 연결해요.';
  return `<section class="record-safety"><h2>내 기록을 잃지 않게</h2><p>같은 주소와 브라우저에서는 이어서 사용할 수 있어요. 쿠키를 지우거나 기기를 바꿀 때는 복구키가 필요해요.</p><div class="recovery-status ${safety.configured ? 'is-protected' : ''}">${ctx.icon('shield')}<div><h3>${title}</h3><p>${description}</p></div></div>${ctx.state.player.avatar ? `<button class="button primary wide" data-action="recovery-issue">${safety.createdAt ? '새 복구키 만들기' : '복구키 만들기'}</button>` : ''}<p class="small muted">복구키는 다시 표시하지 않아요. 보관하지 못했다면 새로 만들어주세요.</p><button class="button secondary wide" data-action="restore-records">복구키로 기록 가져오기</button><div class="record-privacy"><h3>기록은 어디에 있나요?</h3><p>기록은 현재 연결된 서버에 보관돼요. 복구키도 같은 서버에서만 사용할 수 있어요. 복구하면 이전 브라우저의 연결은 끊어져요.</p><p>복구키가 없으면 쿠키를 잃은 게스트의 본인 확인은 할 수 없어요. 복구키를 다른 사람에게 알려주지 마세요.</p><a class="text-button" href="/api/export" download>내 기록 JSON 내보내기</a><p class="small muted">내보내기는 열람·보관용이며 로그인이나 복구 수단은 아니에요.</p><a class="text-button" href="/licenses.html" target="_blank" rel="noopener">오픈소스 라이선스</a></div></section>`;
}

export function recoveryConsent(ctx) {
  return `<section class="record-safety"><h2>새 복구키를 만들까요?</h2><p>현재 카드·메모·포인트·꾸미기 기록을 다시 연결할 수 있는 비밀키예요.</p><ul class="rules-list"><li>이미 만든 복구키는 사용할 수 없게 돼요.</li><li>새 키는 한 번만 보여드려요. 개인 암호 보관함 등 안전한 곳에 보관해주세요.</li><li>180일 안에 한 번 사용할 수 있어요.</li><li>키를 사용하는 기기로 기록을 옮기며 이전 브라우저의 연결은 끊겨요.</li></ul><button class="button primary wide" data-action="confirm-recovery-issue">확인했어요. 복구키 만들기</button></section>`;
}

export function recoveryKeyView(ctx, result) {
  return `<section class="record-safety recovery-key-view"><h2>복구키를 보관해주세요</h2><p>이 화면을 닫으면 키를 다시 볼 수 없어요. 다른 사람에게 보내지 마세요.</p><label for="recovery-key-value">나의 일회용 복구키</label><textarea id="recovery-key-value" data-recovery-value readonly rows="3" spellcheck="false">${ctx.esc(result.key)}</textarea><button class="button primary wide" data-action="copy-recovery">복구키 복사</button><p class="small muted">${day(result.expiresAt)}까지 · 한 번 사용 가능</p><button class="button secondary wide" data-action="recovery-kept">안전한 곳에 보관했어요</button></section>`;
}

export function recoveryForm(ctx) {
  return `<section class="record-safety"><h2>내 기록 가져오기</h2><p>미리 보관한 복구키를 입력해주세요. 같은 서버에 보관한 기록을 이 기기로 가져옵니다.</p><form data-record-recovery><label for="record-recovery-key">복구키</label><div class="recovery-input-row"><input id="record-recovery-key" name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="100" placeholder="VRM1-로 시작하는 복구키" required><button type="button" class="button secondary" data-action="show-recovery-key" aria-pressed="false">보기</button></div><label class="recovery-consent"><input type="checkbox" name="confirm" required><span>이 기기의 연결 기록을 바꾸는 데 동의해요. 현재 기록과 합치지 않으며, 이전 브라우저는 연결이 끊겨요.</span></label><p class="small muted">이 기기에 다른 기록이 있다면 그 기록의 복구키를 먼저 보관해주세요. 서버의 기존 기록은 지우지 않아요.</p><button class="button primary wide" type="submit">이 기기로 기록 가져오기</button></form></section>`;
}
