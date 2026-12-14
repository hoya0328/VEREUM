// 첫 주소는 새 화면(오늘의 한 장)으로 열어요. 옛 화면은 /?ui=legacy 에서 계속 쓸 수 있어요(기록 키·복구).
if (new URLSearchParams(location.search).get('ui') !== 'legacy') location.replace('/edition.html' + location.hash);
