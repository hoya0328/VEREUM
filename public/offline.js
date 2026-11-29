const retry = document.querySelector('#offline-reconnect');
retry.addEventListener('click', () => location.replace('/#home'));
window.addEventListener('online', () => {
  document.querySelector('#offline-status').textContent =
    '연결이 돌아왔어요. 앱으로 돌아가 기록을 확인해주세요.';
  retry.textContent = '앱으로 돌아가기';
});
