import { test } from 'node:test';
import assert from 'node:assert/strict';
import { islandLayout, walkPath } from '../public/island-walk.js';

test('네 섬의 모든 물음표는 부두/이전 도착점에서 길·다리를 통해 연결된다', () => {
  for (const region of ['harbor', 'civic', 'science', 'history']) {
    const l = islandLayout(region);
    assert.equal(l.nodes.length, 6);
    for (const from of ['spawn', ...l.nodes])
      for (let node = 0; node < 6; node++) {
        const route = walkPath(region, from, node);
        assert.deepEqual(route.points[0], l.points[from]);
        assert.deepEqual(route.points.at(-1), l.points[l.nodes[node]]);
        for (const [x, y] of route.points) assert(x >= 0 && x <= 100 && y >= 0 && y <= 100);
        for (let i = 1; i < route.points.length; i++) {
          const a = Object.keys(l.points).find((k) => l.points[k] === route.points[i - 1]),
            b = Object.keys(l.points).find((k) => l.points[k] === route.points[i]);
          assert(
            l.edges.some((edge) => edge.includes(a) && edge.includes(b)),
            'Cannot walk across water',
          );
        }
      }
  }
  assert.throws(() => walkPath('harbor', 'spawn', 6));
  assert.throws(() => walkPath('unknown', 'spawn', 0));
});

test('최소 지도폭 240px에서 46px 물음표 터치 영역이 서로 겹치지 않는다', () => {
  for (const region of ['harbor', 'civic', 'science', 'history']) {
    const l = islandLayout(region),
      nodes = l.nodes.map((key) => l.points[key]);
    for (let a = 0; a < nodes.length; a++)
      for (let b = a + 1; b < nodes.length; b++)
        assert(
          Math.abs(nodes[a][0] - nodes[b][0]) * 2.4 >= 46 ||
            Math.abs(nodes[a][1] - nodes[b][1]) * 2.4 >= 46,
          region + ' ' + a + '/' + b,
        );
  }
});
