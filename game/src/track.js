// Sunset Bay Circuit: a closed Catmull-Rom spline sampled into a racing line.
// Every kart measures progress against these samples, so laps, positions and
// the minimap all agree with what is drawn.
export const TRACK_WIDTH = 168;
export const SAMPLE_COUNT = 720;

const CONTROL_POINTS = [
  [0, -760], [520, -800], [980, -620], [1120, -240], [900, 60],
  [1020, 420], [760, 720], [300, 620], [60, 860], [-420, 820],
  [-760, 520], [-560, 180], [-900, -80], [-1080, -460], [-720, -760], [-320, -640],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrackSamples() {
  const points = [];
  const perSegment = SAMPLE_COUNT / CONTROL_POINTS.length;
  for (let i = 0; i < CONTROL_POINTS.length; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + CONTROL_POINTS.length) % CONTROL_POINTS.length];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % CONTROL_POINTS.length];
    const p3 = CONTROL_POINTS[(i + 2) % CONTROL_POINTS.length];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      points.push({ x, y, angle: 0, nx: 0, ny: 0, curve: 0 });
    }
  }
  for (let i = 0; i < points.length; i++) {
    const prev = points[(i - 1 + points.length) % points.length];
    const next = points[(i + 1) % points.length];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    points[i].angle = Math.atan2(dy, dx);
    points[i].nx = -dy / len;
    points[i].ny = dx / len;
  }
  for (let i = 0; i < points.length; i++) {
    const a = points[(i - 6 + points.length) % points.length].angle;
    const b = points[(i + 6) % points.length].angle;
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    points[i].curve = diff;
  }
  return points;
}

export const TRACK = buildTrackSamples();

export function sampleAt(index) {
  const n = TRACK.length;
  return TRACK[((Math.round(index) % n) + n) % n];
}

export function pointAt(index, lateral = 0) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: s.angle };
}

/** Nearest sample to (x,y), searching a window around the kart's last index. */
export function nearestSample(x, y, aroundIndex, window = 48) {
  const n = TRACK.length;
  let best = aroundIndex, bestDist = Infinity;
  for (let offset = -window; offset <= window; offset++) {
    const idx = ((aroundIndex + offset) % n + n) % n;
    const s = TRACK[idx];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) { bestDist = d; best = idx; }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

export function wrapDelta(delta) {
  const n = TRACK.length;
  let d = delta % n;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
}

// Scenery anchors are fixed so the circuit looks identical every race.
export const TREES = [];
export const CONES = [];
{
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 220; i++) {
    const x = -1450 + rand() * 2900, y = -1150 + rand() * 2300;
    let clear = true;
    for (let j = 0; j < TRACK.length; j += 6) {
      const s = TRACK[j];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < 190 ** 2) { clear = false; break; }
    }
    if (clear) TREES.push({ x, y, r: 22 + rand() * 30, tone: rand() });
  }
  for (let i = 0; i < TRACK.length; i += 45) {
    const side = i % 90 === 0 ? 1 : -1;
    const p = pointAt(i, side * (TRACK_WIDTH / 2 + 26));
    CONES.push({ x: p.x, y: p.y });
  }
}
