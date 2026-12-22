// Race state and simulation: kart physics, rival AI, items, laps and ranking.
// No DOM here, so the same code runs in the browser and in the Node test suite.
import { TRACK, TRACK_WIDTH, nearestSample, pointAt, sampleAt, wrapDelta } from './track.js';

export const TOTAL_LAPS = 3;
export const ITEMS = ['turbo', 'shield', 'peel', 'magnet'];
export const ITEM_LABEL = { turbo: 'TURBO', shield: 'SHIELD', peel: 'PEEL', magnet: 'MAGNET' };

const RACERS = [
  { name: 'YOU', color: '#ff4757', accent: '#ffd32a', helmet: '#ffffff' },
  { name: 'MIO', color: '#2ed573', accent: '#ffffff', helmet: '#1e3799' },
  { name: 'KAI', color: '#1e90ff', accent: '#ffa502', helmet: '#ffffff' },
  { name: 'ZOE', color: '#eccc68', accent: '#ff6b81', helmet: '#2f3542' },
  { name: 'REX', color: '#a55eea', accent: '#7bed9f', helmet: '#ffffff' },
  { name: 'IVY', color: '#ff7f50', accent: '#2f3542', helmet: '#ffeaa7' },
  { name: 'NOA', color: '#00d2d3', accent: '#ff9ff3', helmet: '#ffffff' },
  { name: 'SAM', color: '#f8efba', accent: '#e55039', helmet: '#3c6382' },
];

function makeKart(def, slot, isPlayer) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const startIndex = -14 - row * 11;
  const lateral = col === 0 ? -38 : 38;
  const p = pointAt(startIndex, lateral);
  return {
    ...def, isPlayer, slot,
    x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, steerVis: 0,
    trackIndex: ((startIndex % TRACK.length) + TRACK.length) % TRACK.length,
    progress: startIndex, lap: 1, position: slot + 1,
    speed: 0, offRoad: false, drift: 0, spin: 0, boost: 0, shield: 0, magnet: 0,
    item: null, itemTimer: 0, coins: 0, finished: false, finishTime: null,
    lane: lateral, skill: 0.9 + ((slot * 37) % 10) / 55, wobble: slot * 1.7,
    padCooldown: 0, skid: 0,
  };
}

export function createRace(seed = 1) {
  let rngState = (seed * 2654435761) >>> 0 || 1;
  const rand = () => { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; };
  const order = RACERS.map((r, i) => i);
  // Player starts mid-grid so the opening lap is a fight, not a parade.
  const slots = [4, 0, 1, 2, 3, 5, 6, 7];
  const karts = RACERS.map((def, i) => makeKart(def, slots[i], i === 0));
  const boxes = [];
  for (const frac of [0.08, 0.24, 0.41, 0.57, 0.73, 0.9]) {
    for (const lateral of [-46, 0, 46]) {
      const p = pointAt(frac * TRACK.length, lateral);
      boxes.push({ x: p.x, y: p.y, active: true, timer: 0, spin: rand() * 6 });
    }
  }
  const coins = [];
  for (const frac of [0.04, 0.17, 0.33, 0.5, 0.66, 0.82, 0.96]) {
    for (let i = 0; i < 6; i++) {
      const p = pointAt(frac * TRACK.length + i * 7, Math.sin(i * 1.1) * 42);
      coins.push({ x: p.x, y: p.y, active: true, timer: 0 });
    }
  }
  const pads = [0.13, 0.47, 0.78].map((frac) => {
    const p = pointAt(frac * TRACK.length, 0);
    return { x: p.x, y: p.y, angle: p.angle };
  });
  return {
    karts, boxes, coins, pads, peels: [], particles: [], skids: [],
    time: 0, phase: 'title', countdown: 3.6, message: '', messageTimer: 0,
    rand, difficulty: 1, playerPlaceAtFinish: null,
  };
}

export function playerKart(race) { return race.karts[0]; }

export function rankKarts(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function aiControl(race, kart, dt) {
  const lookAhead = 26 + Math.abs(kart.speed) * 0.055;
  const curveAhead = sampleAt(kart.trackIndex + 30).curve;
  const laneTarget = Math.max(-52, Math.min(52, kart.lane * 0.55 - curveAhead * 90));
  kart.lane += (laneTarget - kart.lane) * Math.min(1, dt * 0.7);
  const wobble = Math.sin(race.time * 0.6 + kart.wobble) * 14;
  const target = pointAt(kart.trackIndex + lookAhead, kart.lane + wobble);
  // Swerve around a kart directly ahead.
  let avoid = 0;
  for (const other of race.karts) {
    if (other === kart) continue;
    const dx = other.x - kart.x, dy = other.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const side = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 0 && ahead < 95 && Math.abs(side) < 42) avoid = side > 0 ? -1 : 1;
  }
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleDiff(desired, kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4 + avoid * 0.55));
  const sharpness = Math.abs(sampleAt(kart.trackIndex + 34).curve);
  const player = playerKart(race);
  const gap = (player.progress - kart.progress) / TRACK.length; // laps behind player
  const rubber = Math.max(-0.045, Math.min(0.06, gap * 0.14));
  const targetSpeed = 392 * kart.skill * (0.92 + race.difficulty * 0.07) * (1 + rubber)
    * (1 - Math.min(0.42, sharpness * 0.85));
  return {
    steer,
    throttle: kart.speed < targetSpeed ? 1 : 0,
    brake: kart.speed > targetSpeed + 55 ? 1 : 0,
    drift: Math.abs(diff) > 0.62 && kart.speed > 260,
  };
}

function applyItem(race, kart) {
  if (!kart.item || kart.spin > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'turbo') kart.boost = Math.max(kart.boost, 1.9);
  else if (item === 'shield') kart.shield = 7;
  else if (item === 'magnet') kart.magnet = 6;
  else if (item === 'peel') {
    race.peels.push({
      x: kart.x - Math.cos(kart.angle) * 46, y: kart.y - Math.sin(kart.angle) * 46,
      owner: kart.name, life: 25,
    });
  }
  if (kart.isPlayer) flash(race, `${ITEM_LABEL[item]}!`);
}

function flash(race, text) { race.message = text; race.messageTimer = 1.6; }

function stepKart(race, kart, control, dt) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let forward = kart.vx * fx + kart.vy * fy;
  let lateralVel = -kart.vx * fy + kart.vy * fx;
  kart.speed = forward;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 9;
    forward *= Math.max(0, 1 - dt * 2.4);
    lateralVel *= Math.max(0, 1 - dt * 3);
  } else {
    const steerAuthority = Math.min(1, Math.abs(forward) / 130);
    const turnRate = (control.drift ? 2.55 : 1.95) * steerAuthority * (forward < 0 ? -1 : 1);
    kart.angle += control.steer * turnRate * dt;
    kart.drift = control.drift && Math.abs(forward) > 200 ? Math.min(1, kart.drift + dt * 5) : Math.max(0, kart.drift - dt * 6);
    const maxSpeed = kart.boost > 0 ? 545 : kart.offRoad ? 205 : 425;
    if (control.throttle) forward += (kart.boost > 0 ? 430 : 300) * dt * (forward < maxSpeed ? 1 : 0.15);
    if (control.brake) forward -= (forward > 12 ? 460 : 190) * dt;
    if (!control.throttle && !control.brake) forward -= forward * 0.55 * dt;
    forward -= forward * (kart.offRoad ? 0.85 : 0.16) * dt;
    forward = Math.max(-125, Math.min(maxSpeed + 40, forward));
    const grip = kart.drift > 0.3 ? 3.2 : 9.5;
    lateralVel *= Math.max(0, 1 - grip * dt);
    if (kart.drift > 0.3 && Math.abs(control.steer) > 0.3) {
      kart.boost = Math.max(kart.boost, 0); // drift charge is released as a mini-boost below
      kart.skid += dt;
      if (kart.skid > 0.55 && !control.drift) kart.boost = Math.max(kart.boost, 0.7);
    } else if (!control.drift) kart.skid = 0;
  }
  kart.steerVis += ((control.steer || 0) - kart.steerVis) * Math.min(1, dt * 10);
  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * forward - nfy * lateralVel;
  kart.vy = nfy * forward + nfx * lateralVel;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.magnet = Math.max(0, kart.magnet - dt);
  kart.padCooldown = Math.max(0, kart.padCooldown - dt);

  const near = nearestSample(kart.x, kart.y, kart.trackIndex);
  kart.progress += wrapDelta(near.index - kart.trackIndex);
  kart.trackIndex = near.index;
  kart.offRoad = near.distance > TRACK_WIDTH / 2 + 6;
  // Tire wall: grass is slow, but nobody leaves the circuit entirely.
  if (near.distance > TRACK_WIDTH / 2 + 86) {
    const s = sampleAt(near.index);
    const dx = kart.x - s.x, dy = kart.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    const limit = TRACK_WIDTH / 2 + 86;
    kart.x = s.x + (dx / d) * limit;
    kart.y = s.y + (dy / d) * limit;
    const outward = kart.vx * (dx / d) + kart.vy * (dy / d);
    if (outward > 0) { kart.vx -= (dx / d) * outward * 1.4; kart.vy -= (dy / d) * outward * 1.4; }
  }
  const newLap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(kart.progress / TRACK.length) + 1));
  if (kart.isPlayer && newLap > kart.lap && race.phase === 'race') {
    flash(race, newLap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${newLap}`);
  }
  kart.lap = newLap;
  if (!kart.finished && kart.progress >= TOTAL_LAPS * TRACK.length) {
    kart.finished = true;
    kart.finishTime = race.time;
    if (kart.isPlayer) {
      race.phase = 'finished';
      race.playerPlaceAtFinish = rankKarts(race)[0] === kart ? 1 : kart.position;
    }
  }
  // Exhaust / dust / drift smoke.
  if ((kart.boost > 0 || kart.offRoad || kart.drift > 0.4) && Math.abs(forward) > 90) {
    race.particles.push({
      x: kart.x - nfx * 26, y: kart.y - nfy * 26,
      vx: -kart.vx * 0.12 + (race.rand() - 0.5) * 40, vy: -kart.vy * 0.12 + (race.rand() - 0.5) * 40,
      life: 0.55, maxLife: 0.55,
      kind: kart.boost > 0 ? 'flame' : kart.offRoad ? 'dust' : 'smoke',
    });
  }
  if (kart.drift > 0.4) race.skids.push({ x: kart.x, y: kart.y, angle: kart.angle, life: 4 });
}

function collideKarts(race) {
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 44 * 44 || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (44 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.62;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
      }
    }
  }
}

function stepPickups(race, dt) {
  for (const box of race.boxes) {
    if (!box.active) { box.timer -= dt; if (box.timer <= 0) box.active = true; }
  }
  for (const coin of race.coins) {
    if (!coin.active) { coin.timer -= dt; if (coin.timer <= 0) coin.active = true; }
  }
  for (const kart of race.karts) {
    for (const box of race.boxes) {
      if (!box.active || kart.item) continue;
      if ((box.x - kart.x) ** 2 + (box.y - kart.y) ** 2 < 40 ** 2) {
        box.active = false; box.timer = 7;
        // Trailing karts draw stronger items: the classic comeback valve.
        const pool = kart.position > 5 ? ['turbo', 'turbo', 'magnet', 'shield'] : ITEMS;
        kart.item = pool[Math.floor(race.rand() * pool.length)];
        kart.itemTimer = 0.8 + race.rand() * 2.4;
        if (kart.isPlayer) flash(race, `GOT ${ITEM_LABEL[kart.item]} — SPACE!`);
      }
    }
    for (const coin of race.coins) {
      if (!coin.active) continue;
      const dx = coin.x - kart.x, dy = coin.y - kart.y;
      const d2 = dx * dx + dy * dy;
      if (kart.magnet > 0 && d2 < 190 ** 2 && d2 > 1) {
        const d = Math.sqrt(d2);
        coin.x -= (dx / d) * 340 * dt; coin.y -= (dy / d) * 340 * dt;
      }
      if (d2 < 34 ** 2) {
        coin.active = false; coin.timer = 14;
        kart.coins += 1;
        if (kart.coins % 10 === 0) kart.boost = Math.max(kart.boost, 0.9);
      }
    }
    for (const pad of race.pads) {
      if (kart.padCooldown > 0) continue;
      if ((pad.x - kart.x) ** 2 + (pad.y - kart.y) ** 2 < 58 ** 2) {
        kart.boost = Math.max(kart.boost, 1.25);
        kart.padCooldown = 2.5;
      }
    }
  }
  for (let i = race.peels.length - 1; i >= 0; i--) {
    const peel = race.peels[i];
    peel.life -= dt;
    if (peel.life <= 0) { race.peels.splice(i, 1); continue; }
    for (const kart of race.karts) {
      if (kart.name === peel.owner && peel.life > 24.2) continue;
      if ((peel.x - kart.x) ** 2 + (peel.y - kart.y) ** 2 < 32 ** 2) {
        race.peels.splice(i, 1);
        if (kart.shield > 0) { kart.shield = 0; if (kart.isPlayer) flash(race, 'SHIELD SAVED YOU!'); }
        else { kart.spin = 1.15; if (kart.isPlayer) flash(race, 'PEEL SPIN-OUT!'); }
        break;
      }
    }
  }
}

const IDLE = { steer: 0, throttle: 0, brake: 0, drift: false };

export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdown = 3.6;
}

export function stepRace(race, playerControl, dt) {
  race.messageTimer = Math.max(0, race.messageTimer - dt);
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.phase = 'race'; flash(race, 'GO!'); }
    return;
  }
  if (race.phase !== 'race' && race.phase !== 'finished') return;
  race.time += dt;
  for (const kart of race.karts) {
    let control;
    if (kart.finished) control = aiControl(race, kart, dt);
    else if (kart.isPlayer) {
      control = race.phase === 'finished' ? aiControl(race, kart, dt) : playerControl;
      if (control.useItem) applyItem(race, kart);
    } else {
      control = aiControl(race, kart, dt);
      if (kart.item) {
        kart.itemTimer -= dt;
        if (kart.itemTimer <= 0) applyItem(race, kart);
      }
    }
    stepKart(race, kart, control || IDLE, dt);
  }
  collideKarts(race);
  stepPickups(race, dt);
  rankKarts(race);
  for (let i = race.particles.length - 1; i >= 0; i--) {
    const p = race.particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0) race.particles.splice(i, 1);
  }
  for (let i = race.skids.length - 1; i >= 0; i--) {
    race.skids[i].life -= dt;
    if (race.skids[i].life <= 0) race.skids.splice(i, 1);
  }
  if (race.particles.length > 420) race.particles.splice(0, race.particles.length - 420);
  if (race.skids.length > 500) race.skids.splice(0, race.skids.length - 500);
}

export function formatTime(seconds) {
  if (seconds == null) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
