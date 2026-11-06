// A collectible's name/art can reveal a recognition answer. Keep them for results.
// Older immutable snapshots do not have quizTitle and use the same safe fallback.
export function questionTitle(card) {
  if (card?.quizTitle === '이 장면의 이름') return card.quizTitle;
  if (card?.difficulty === 'bronze') return '생활 속 개념 찾기';
  return (
    card?.quizTitle ||
    (card?.difficulty === 'silver' ? '비슷한 개념 구별하기' : '조건과 맥락 살펴보기')
  );
}

export function questionPreview(card, region) {
  return {
    title: questionTitle(card),
    // Bronze SVGs contain the answer as visible text, not just an image alt.
    hideCollectibleArt: true,
    fallbackImage: region.image,
  };
}
