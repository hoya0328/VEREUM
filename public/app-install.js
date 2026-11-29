let promptEvent = null,
  installed = false;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  promptEvent = event;
});
window.addEventListener('appinstalled', () => {
  installed = true;
  promptEvent = null;
});
export function installHelp() {
  const standalone =
    installed || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  return `<section class="install-help"><h2>${standalone ? '홈 화면에서 만나는 VEREUM' : '홈 화면에 VEREUM 두기'}</h2><img class="install-app-icon" src="/assets/illustrated/app-icon-192.png" width="72" height="72" alt="VEREUM 앱 아이콘"><p>${standalone ? '앱 화면으로 사용하고 있어요. 오늘의 카드와 모은 지식을 바로 만날 수 있어요.' : '홈 화면에서 바로 시작하고, 앱처럼 별도 화면으로 사용할 수 있어요.'}</p>${!standalone && promptEvent ? '<button class="button primary wide" data-action="install-app">홈 화면에 추가하기</button>' : ''}${!standalone ? '<div class="install-methods"><h3>iPhone · Safari</h3><p>공유 메뉴에서 ‘홈 화면에 추가’를 선택해주세요. ‘웹 앱으로 열기’가 보이면 켜주세요.</p><h3>Android · Chrome</h3><p>브라우저 메뉴에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택해주세요.</p></div>' : ''}<p class="small muted">질문과 기록을 열 때는 연결이 필요해요. 오프라인에서는 연결 안내 화면을 보여드려요.</p></section>`;
}
export async function promptInstall() {
  if (!promptEvent) return false;
  const event = promptEvent;
  promptEvent = null;
  await event.prompt();
  return (await event.userChoice).outcome === 'accepted';
}
export async function registerOfflineNotice() {
  if (!('serviceWorker' in navigator)) return false;
  try {
    await navigator.serviceWorker.register('/service-worker.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    return true;
  } catch {
    return false;
  }
}
