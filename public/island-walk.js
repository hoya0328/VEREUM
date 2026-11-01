// Coordinates share the square artwork's space. Waypoints follow paths and bridges.
const layouts = {
  harbor: {
    points: {
      spawn: [65, 88],
      dock: [54, 84],
      lower: [40, 80],
      bend: [29, 73],
      left: [26, 56],
      upperLeft: [24, 43],
      market: [36, 30],
      top: [48, 24],
      crest: [58, 16],
      right: [80, 20],
      pierGate: [53, 27],
      pierBend: [61, 32],
      pier: [70, 40],
    },
    edges: [
      ['spawn', 'dock'],
      ['dock', 'lower'],
      ['lower', 'bend'],
      ['bend', 'left'],
      ['left', 'upperLeft'],
      ['upperLeft', 'market'],
      ['market', 'top'],
      ['top', 'crest'],
      ['crest', 'right'],
      ['top', 'pierGate'],
      ['pierGate', 'pierBend'],
      ['pierBend', 'pier'],
    ],
    nodes: ['lower', 'left', 'market', 'crest', 'right', 'pier'],
  },
  civic: {
    points: {
      spawn: [77, 85],
      dock: [74, 78],
      village: [77, 69],
      bridge: [65, 61],
      center: [51, 51],
      west: [28, 51],
      garden: [24, 30],
      court: [51, 32],
      market: [74, 44],
      westBridge: [35, 63],
      lowerStep: [35, 70],
      lower: [32, 74],
      east: [81, 67],
    },
    edges: [
      ['spawn', 'dock'],
      ['dock', 'village'],
      ['village', 'bridge'],
      ['bridge', 'center'],
      ['center', 'west'],
      ['west', 'garden'],
      ['garden', 'court'],
      ['center', 'court'],
      ['center', 'market'],
      ['west', 'westBridge'],
      ['westBridge', 'lowerStep'],
      ['lowerStep', 'lower'],
      ['bridge', 'east'],
    ],
    nodes: ['lower', 'west', 'garden', 'market', 'court', 'east'],
  },
  science: {
    points: {
      spawn: [36, 83],
      dock: [17, 80],
      stairs: [38, 66],
      stairBend: [41, 58],
      center: [50, 46],
      bridge: [63, 48],
      lab: [70, 50],
      east: [90, 52],
      upper: [46, 36],
      turn: [39, 28],
      tower: [37, 19],
    },
    edges: [
      ['spawn', 'dock'],
      ['dock', 'stairs'],
      ['stairs', 'stairBend'],
      ['stairBend', 'center'],
      ['center', 'bridge'],
      ['bridge', 'lab'],
      ['lab', 'east'],
      ['center', 'upper'],
      ['upper', 'turn'],
      ['turn', 'tower'],
    ],
    nodes: ['dock', 'stairs', 'center', 'lab', 'tower', 'east'],
  },
};
export function islandLayout(region) {
  const l = layouts[region];
  if (!l) throw new Error('Unknown island');
  return l;
}
export function walkPath(region, from, node) {
  const l = islandLayout(region),
    to = l.nodes[node];
  if (!l.points[from] || !to) throw new Error('Invalid walking destination');
  const distance = new Map(Object.keys(l.points).map((p) => [p, Infinity])),
    previous = new Map(),
    pending = new Set(distance.keys());
  distance.set(from, 0);
  while (pending.size) {
    const current = [...pending].sort((a, b) => distance.get(a) - distance.get(b))[0];
    pending.delete(current);
    if (current === to) break;
    for (const edge of l.edges) {
      if (!edge.includes(current)) continue;
      const next = edge.find((p) => p !== current),
        a = l.points[current],
        b = l.points[next],
        d = distance.get(current) + Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d < distance.get(next)) {
        distance.set(next, d);
        previous.set(next, current);
      }
    }
  }
  if (!Number.isFinite(distance.get(to))) throw new Error('Unreachable destination');
  const keys = [to];
  while (keys[0] !== from) keys.unshift(previous.get(keys[0]));
  return { destination: to, points: keys.map((key) => l.points[key]), distance: distance.get(to) };
}
export function positionScene(root, region, { point = 'spawn', node = null } = {}) {
  const l = islandLayout(region),
    player = root?.querySelector('.map-explorer');
  if (!player) return;
  const [x, y] = l.points[point] ?? l.points.spawn;
  player.style.left = x + '%';
  player.style.top = y + '%';
  root.querySelectorAll('[data-action="node"]').forEach((button) => {
    const index = Number(button.dataset.node),
      [nx, ny] = l.points[l.nodes[index]],
      collected = button.classList.contains('collected'),
      arrived = index === node && !collected;
    button.style.left = nx + '%';
    button.style.top = ny - 7 + '%';
    button.classList.toggle('is-arrived', arrived);
    button.querySelector('strong').textContent = collected ? '✓' : arrived ? '!' : '?';
  });
}
export async function walkExplorer(root, region, from, node, signal) {
  const route = walkPath(region, from, node),
    player = root.querySelector('.map-explorer'),
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (signal.aborted) return null;
  const target = root.querySelector('[data-node="' + node + '"]');
  root.dataset.walking = 'true';
  player.classList.add('is-walking');
  target.classList.add('is-target');
  const abort = () => {
    throw new DOMException('Walk cancelled', 'AbortError');
  };
  try {
    const totalDuration = Math.min(2400, Math.max(650, route.distance * 23));
    for (let i = 1; i < route.points.length; i++) {
      if (signal.aborted) abort();
      const a = route.points[i - 1],
        b = route.points[i];
      player.classList.toggle('face-left', b[0] < a[0]);
      if (!reduced) {
        const duration = (totalDuration * Math.hypot(b[0] - a[0], b[1] - a[1])) / route.distance;
        const animation = player.animate(
          [
            { left: a[0] + '%', top: a[1] + '%' },
            { left: b[0] + '%', top: b[1] + '%' },
          ],
          { duration, easing: 'linear' },
        );
        const cancel = () => animation.cancel();
        signal.addEventListener('abort', cancel, { once: true });
        try {
          await animation.finished;
        } finally {
          signal.removeEventListener('abort', cancel);
          animation.cancel();
        }
      }
      player.style.left = b[0] + '%';
      player.style.top = b[1] + '%';
    }
    if (signal.aborted) abort();
    positionScene(root, region, { point: route.destination, node });
    root.dataset.walking = 'arrived';
    root.querySelector('[data-walk-status]').textContent = '발견! 문제 카드를 펼쳐요.';
    if (!reduced)
      await new Promise((resolve, reject) => {
        const timer = setTimeout(done, 320);
        function done() {
          signal.removeEventListener('abort', cancel);
          resolve();
        }
        function cancel() {
          clearTimeout(timer);
          reject(new DOMException('Walk cancelled', 'AbortError'));
        }
        signal.addEventListener('abort', cancel, { once: true });
      });
    return route.destination;
  } finally {
    player.classList.remove('is-walking');
    target.classList.remove('is-target');
    delete root.dataset.walking;
  }
}
