function shopItem(ctx, item) {
  const { esc, state } = ctx;
  const player = state.player;
  const id = esc(item.id);
  const image = item.slot === 'outfit' ? `/assets/${player.avatar}-ocean.webp` : item.image;
  const purchase = item.equipped
    ? '<span class="owned-label">✓ 착용 중</span>'
    : item.owned
      ? `<button class="button secondary small-button" data-action="equip" data-item="${id}" data-slot="${esc(item.slot)}">착용하기</button>`
      : `<button class="button primary small-button" data-action="purchase" data-item="${id}" ${player.points < item.price ? 'disabled' : ''}>${item.price}P로 구입</button>`;
  return `<article class="shop-item">
    <button class="item-preview" data-action="preview" data-item="${id}" aria-label="${esc(item.name)} 미리보기"><img src="${esc(image)}" alt="${esc(item.name)}"></button>
    <div class="item-info"><span class="eyebrow">${item.slot === 'outfit' ? '의상' : '소품'}</span><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p>
      <div class="item-actions"><button class="text-button" data-action="preview" data-item="${id}">미리보기</button>${purchase}</div>
      ${!item.owned && player.points < item.price ? `<p class="shortfall">${item.price - player.points}P 더 모으면 구입할 수 있어요.</p>` : ''}
    </div></article>`;
}

export function renderWardrobe(ctx) {
  const { state, character, heading } = ctx;
  const p = state.player;
  return `${heading('나를 닮은 탐험', '배움으로, 나다운 탐험가.', '배움으로 모은 포인트로 나답게 꾸며요.')}
    <div class="wardrobe-layout"><section class="dressing-room">
      <div class="section-top"><span class="label">지금의 탐험가</span><span class="tag">Lv.${p.level}</span></div>
      <div class="dressing-stage">${character({ size: 'dressed', decorative: false })}<span class="stage-shadow"></span></div>
      <div class="dressing-identity"><h2>바람길 탐험가</h2><p class="muted small">${p.outfit === 'ocean-cape' ? '바다빛 망토' : '기본 탐험복'}${p.accessory ? ' · 별빛 배지' : ''}</p><p class="equipped-note">마을에서도 이 모습으로 함께해요.</p></div>
      <p class="avatar-locked-note">${p.avatar === 'male' ? '남성형' : '여성형'} 외형은 고정 · 옷과 소품은 자유롭게</p>${state.growth ? `<div class="profile-growth"><span>다음 레벨까지 ${state.growth.remaining}XP</span><progress max="${state.growth.span}" value="${state.growth.earned}" aria-label="다음 레벨까지 ${state.growth.remaining}XP"></progress></div>` : ''}
    </section><section class="shop">
      <div class="section-top"><h2>작은 탐험 상점</h2><span class="wallet"><span class="point-icon">P</span><strong>${p.points}</strong></span></div>
      <p class="muted small">미리 입어보고 골라요. 가진 물건은 언제든 무료로 바꿔요.</p>
      <div class="inventory-tray">${state.catalog.map((item) => shopItem(ctx, item)).join('')}</div>
      <div class="default-items"><h3>기본 아이템</h3><div><button class="button secondary small-button" data-action="reset-outfit" ${p.outfit === 'base' ? 'disabled' : ''}>기본 탐험복 ${p.outfit === 'base' ? '착용 중' : '입기'}</button><button class="button secondary small-button" data-action="reset-accessory" ${!p.accessory ? 'disabled' : ''}>소품 빼기</button></div><p class="small muted">아이템을 바꿔도 구입한 물건은 사라지지 않아요.</p></div>
      <div class="points-guide"><h3>포인트는 이렇게 모아요</h3><p><span>문제의 배움 완료</span><strong>20P</strong></p><p><span>카드 첫 획득 보너스</span><strong>+5P</strong></p><small>같은 카드 재도전으로 기본 포인트가 중복 지급되지 않아요. 옷과 소품에 따른 학습 능력·보상 차이는 없어요.</small></div>
    </section></div><div class="profile-settings"><button data-action="preferences">탐험 난도 설정</button><button data-action="about">내 기록 안내</button></div>`;
}
