// Temporary switch: /?ui=edition opens the new "오늘의 한 장" screens. Nothing is stored.
if (new URLSearchParams(location.search).get('ui') === 'edition') location.replace('/edition.html');
