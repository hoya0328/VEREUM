import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadReadingSize,
  applyReadingSize,
  readingPreferences,
} from '../public/reading-preferences.js';

test('읽기 크기는 허용한 기기 설정만 보관하며 기록이나 개인 메모를 사용하지 않는다', () => {
  const stored = new Map();
  const storage = {
    getItem: (key) => stored.get(key),
    setItem: (key, value) => stored.set(key, value),
  };
  const root = { dataset: {} };
  assert.equal(loadReadingSize(storage), 'standard');
  assert.equal(applyReadingSize('larger', { storage, root }), true);
  assert.equal(loadReadingSize(storage), 'larger');
  assert.equal(root.dataset.readingSize, 'larger');
  assert.deepEqual([...stored], [['vereum-reading-size', 'larger']]);
  assert.throws(() => applyReadingSize('javascript:bad', { storage, root }), TypeError);
  assert.equal(root.dataset.readingSize, 'larger');
  stored.set('vereum-reading-size', '<script>');
  assert.equal(loadReadingSize(storage), 'standard');
});

test('브라우저 저장이 차단되어도 읽기 화면에 즉시 적용하며 조작부 상태를 설명한다', () => {
  const storage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  const root = { dataset: {} };
  assert.equal(loadReadingSize(storage), 'standard');
  assert.equal(applyReadingSize('large', { storage, root }), false);
  assert.equal(root.dataset.readingSize, 'large');
  const html = readingPreferences({ readingSize: 'large' });
  assert.match(html, /data-size="large" aria-pressed="true"/);
  assert.match(html, /role="group" aria-label="질문과 지식 글자 크기"/);
  assert.match(html, /질문·선택지·힌트와 카드 본문/);
  assert.match(
    readingPreferences({ readingSize: 'large' }, { expanded: true }),
    /reading-preferences" open/,
  );
});
