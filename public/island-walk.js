// Coordinates share the square artwork's space. Waypoints follow paths and bridges.
const layouts = {
  harbor: {
    points: {
      spawn: [81, 80],
      dock: [69, 84],
      bridge: [54, 79],
      lower: [43, 75],
      bend: [25, 68],
      marketBend: [20, 64],
      well: [27, 57],
      left: [24, 51],
      upperLeft: [24, 43],
      market: [37, 30],
      top: [50, 23],
      crest: [57, 16],
      lighthousePath: [70, 20],
      right: [82, 21],
      pierGate: [49, 25],
      pierBend: [60, 30],
      pier: [73, 41],
    },
    edges: [
      ['spawn', 'dock'],
      ['dock', 'bridge'],
      ['bridge', 'lower'],
      ['lower', 'bend'],
      ['bend', 'marketBend'],
      ['marketBend', 'well'],
      ['well', 'left'],
      ['left', 'upperLeft'],
      ['upperLeft', 'market'],
      ['market', 'top'],
      ['top', 'crest'],
      ['crest', 'lighthousePath'],
      ['lighthousePath', 'right'],
      ['top', 'pierGate'],
      ['pierGate', 'pierBend'],
      ['pierBend', 'pier'],
    ],
    nodes: ['lower', 'left', 'market', 'crest', 'right', 'pier'],
  },
  civic: {
    points: {
      spawn: [78, 80],
      dock: [73, 74],
      village: [74, 68],
      bridge: [65, 61],
      southBridge: [57, 58],
      plazaSteps: [50, 56],
      center: [50, 48],
      west: [26, 53],
      westAlley: [31, 44],
      garden: [30, 32],
      court: [50, 32],
      courtSteps: [50, 38],
      market: [77, 44],
      westBridge: [36, 60],
      lowerStep: [28, 68],
      lower: [29, 75],
      east: [80, 69],
      courtEast: [65, 41],
    },
    edges: [
      ['spawn', 'dock'],
      ['dock', 'village'],
      ['village', 'bridge'],
      ['bridge', 'southBridge'],
      ['southBridge', 'plazaSteps'],
      ['plazaSteps', 'center'],
      ['plazaSteps', 'westBridge'],
      ['west', 'westAlley'],
      ['westAlley', 'garden'],
      ['center', 'courtSteps'],
      ['courtSteps', 'court'],
      ['courtSteps', 'courtEast'],
      ['courtEast', 'market'],
      ['west', 'westBridge'],
      ['westBridge', 'lowerStep'],
      ['lowerStep', 'lower'],
      ['village', 'east'],
    ],
    nodes: ['lower', 'west', 'garden', 'market', 'court', 'east'],
  },
  science: {
    points: {
      spawn: [38, 77],
      dock: [19, 79],
      radioTurn: [30, 76],
      lowerTrail: [33, 68],
      stairs: [39, 62],
      stairBend: [45, 54],
      crossroads: [49, 48],
      center: [53, 42],
      bridge: [60, 48],
      lab: [73, 52],
      padWalk: [83, 54],
      east: [93, 49],
      upper: [45, 35],
      turn: [39, 28],
      tower: [38, 22],
    },
    edges: [
      ['spawn', 'radioTurn'],
      ['radioTurn', 'dock'],
      ['spawn', 'lowerTrail'],
      ['lowerTrail', 'stairs'],
      ['stairs', 'stairBend'],
      ['stairBend', 'crossroads'],
      ['crossroads', 'center'],
      ['crossroads', 'bridge'],
      ['bridge', 'lab'],
      ['lab', 'padWalk'],
      ['padWalk', 'east'],
      ['center', 'upper'],
      ['upper', 'turn'],
      ['turn', 'tower'],
    ],
    nodes: ['dock', 'stairs', 'center', 'lab', 'tower', 'east'],
  },
  history: {
    points: {
      spawn: [31, 84],
      gate: [49, 74],
      market: [29, 71],
      village: [22, 62],
      junction: [49, 64],
      schoolPath: [61, 58],
      school: [72, 51],
      schoolCourt: [93, 49],
      upperBend: [52, 50],
      bridge: [46, 44],
      archiveGate: [37, 38],
      archive: [54, 28],
      palace: [28, 29],
    },
    edges: [
      ['spawn', 'gate'],
      ['gate', 'market'],
      ['market', 'village'],
      ['gate', 'junction'],
      ['junction', 'schoolPath'],
      ['schoolPath', 'school'],
      ['school', 'schoolCourt'],
      ['junction', 'upperBend'],
      ['upperBend', 'bridge'],
      ['bridge', 'archiveGate'],
      ['archiveGate', 'archive'],
      ['archiveGate', 'palace'],
    ],
    nodes: ['market', 'gate', 'school', 'schoolCourt', 'palace', 'archive'],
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
