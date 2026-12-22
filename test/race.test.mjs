// Logic tests: node test/race.test.mjs
import { createRace, stepRace, startCountdown, playerKart, aiControl, rankKarts, TOTAL_LAPS } from '../game/src/race.js';
import { TRACK, TRACK_WIDTH, nearestSample } from '../game/src/track.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`ok - ${name}`); }
  else { fail++; console.log(`FAIL - ${name} ${detail}`); }
}
const DT = 1 / 60;
function autopilotRace(seed, seconds, difficulty = 1) {
  const race = createRace(seed);
  race.difficulty = difficulty;
  startCountdown(race); race.countdown = 0.01;
  const player = playerKart(race);
  for (let i = 0; i < seconds * 60; i++) {
    const c = aiControl(race, player, DT);
    c.useItem = Boolean(player.item) && i % 200 === 150;
    stepRace(race, c, DT);
    if (race.phase === 'finished') break;
  }
  return race;
}

check('track sampled closed loop', TRACK.length === 720);
check('8 karts on grid', createRace(1).karts.length === 8);
check('item boxes and coins placed', (() => { const r = createRace(1); return r.boxes.length === 18 && r.coins.length === 42 && r.pads.length === 3; })());

const idle = createRace(3);
startCountdown(idle);
for (let i = 0; i < 60 * 6; i++) stepRace(idle, { steer: 0, throttle: 0, brake: 0 }, DT);
check('countdown reaches race phase', idle.phase === 'race', idle.phase);
check('idle player stays near grid (rivals may nudge)', playerKart(idle).progress < 30, `progress=${playerKart(idle).progress}`);

const race = autopilotRace(7, 240);
const player = playerKart(race);
check('autopilot finishes 3 laps', race.phase === 'finished', `phase=${race.phase} progress=${player.progress}`);
check('finish time sane (35-150s)', player.finishTime > 35 && player.finishTime < 150, `${player.finishTime}`);
check('player place recorded 1-8', player.position >= 1 && player.position <= 8, `${player.position}`);
check('coins collected along the way', race.karts.some((k) => k.coins > 0));
const ranked = rankKarts(race);
check('ranking covers all karts once', new Set(ranked.map((k) => k.name)).size === 8);

for (const seed of [1, 2, 3, 11, 42]) {
  const r = autopilotRace(seed, 240);
  check(`seed ${seed} race completes`, r.phase === 'finished', `t=${r.time.toFixed(1)} place=${playerKart(r).position}`);
}

// Grass is slower than asphalt: same throttle, off-road kart caps lower.
const grass = createRace(5);
startCountdown(grass); grass.countdown = 0.01;
stepRace(grass, { steer: 0, throttle: 0, brake: 0 }, DT);
const gp = playerKart(grass);
const s = TRACK[gp.trackIndex];
gp.x = s.x + s.nx * (TRACK_WIDTH / 2 + 40); gp.y = s.y + s.ny * (TRACK_WIDTH / 2 + 40);
gp.angle = s.angle; gp.vx = Math.cos(s.angle) * 400; gp.vy = Math.sin(s.angle) * 400;
for (let i = 0; i < 60 * 3; i++) stepRace(grass, { steer: 0, throttle: 1, brake: 0 }, DT);
check('grass drag slows kart below road pace', Math.abs(gp.speed) < 300, `speed=${gp.speed.toFixed(0)} offRoad=${gp.offRoad}`);

// Peel spin-out and shield save.
function peelTest(withShield) {
  const r = createRace(9);
  startCountdown(r); r.countdown = 0.01;
  stepRace(r, { steer: 0, throttle: 0, brake: 0 }, DT);
  const p = playerKart(r);
  p.shield = withShield ? 5 : 0;
  r.peels.push({ x: p.x, y: p.y, owner: 'MIO', life: 20 });
  stepRace(r, { steer: 0, throttle: 1, brake: 0 }, DT);
  return p;
}
check('peel spins unshielded kart', peelTest(false).spin > 0);
check('shield blocks peel', peelTest(true).spin === 0);

// Item use: turbo boost.
const itemRace = createRace(4);
startCountdown(itemRace); itemRace.countdown = 0.01;
stepRace(itemRace, { steer: 0, throttle: 0, brake: 0 }, DT);
playerKart(itemRace).item = 'turbo';
stepRace(itemRace, { steer: 0, throttle: 1, brake: 0, useItem: true }, DT);
check('turbo item boosts and is consumed', playerKart(itemRace).boost > 1 && playerKart(itemRace).item === null);

// Nearest sample sanity at a known point.
const near = nearestSample(TRACK[100].x, TRACK[100].y, 90);
check('nearestSample finds centreline', near.index === 100 && near.distance < 1);

console.log(`\n${pass} passed, ${fail} failed; sample finish t=${player.finishTime?.toFixed(1)}s place=${player.position} laps=${TOTAL_LAPS}`);
process.exit(fail ? 1 : 0);
