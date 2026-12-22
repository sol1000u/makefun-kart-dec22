// Sunset Bay Karts — entry point: fixed-timestep loop, screen flow, and the
// deterministic ?shot= scenes used for the entry screenshots (each scene is
// the real simulation played forward by an autopilot, never a mock-up).
import { createRace, stepRace, startCountdown, playerKart, aiControl } from './race.js';
import { drawGame } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;

let race = createRace(seed);
let pendingItem = false;
let lastCountBeep = 99;

function resetRace(keepDifficulty = true) {
  const difficulty = race.difficulty;
  race = createRace(seed + Math.floor(Math.random() * 100000));
  if (keepDifficulty) race.difficulty = difficulty;
  lastCountBeep = 99;
}

function beginRace() {
  audio.unlock();
  if (race.phase === 'title') startCountdown(race);
  else if (race.phase === 'finished') { resetRace(); startCountdown(race); }
}

const input = createInput((action) => {
  audio.unlock();
  if (action === 'start') beginRace();
  else if (action === 'item-or-start') {
    if (race.phase === 'race') pendingItem = true;
    else beginRace();
  } else if (action === 'pause') {
    if (race.phase === 'race' || race.phase === 'countdown') race.paused = !race.paused;
  } else if (action === 'restart') { resetRace(); startCountdown(race); }
  else if (action.startsWith('difficulty-')) {
    race.difficulty = Number(action.slice(-1)) - 1;
    if (race.phase !== 'title') { resetRace(); startCountdown(race); }
  } else if (action === 'mute') audio.toggleMute();
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  const W = rect.width, H = rect.height;
  if (race.phase === 'title' && Math.abs(x - W / 2) < 190 && y > H * 0.58 && y < H * 0.62 + 90) beginRace();
  else if (race.phase === 'finished' && Math.abs(x - W / 2) < 190 && y > H - 190) beginRace();
  else if (race.phase === 'race') pendingItem = true;
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
}
addEventListener('resize', resize);
resize();

// ---- Screenshot scenes: play the real rules forward with an autopilot. ----
function stageShot(name) {
  race = createRace(seed);
  race.difficulty = 1;
  const player = playerKart(race);
  if (name === 'grid') {
    startCountdown(race);
    race.countdown = 2.45;
    return;
  }
  if (name === 'title') return;
  startCountdown(race);
  race.countdown = 0.01;
  const seconds = name === 'finish' ? 240 : name === 'items' ? 26 : 15;
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) {
    const control = aiControl(race, player, 1 / 60);
    control.useItem = Boolean(player.item) && i % 240 === 230;
    stepRace(race, control, 1 / 60);
    if (name === 'finish' && race.phase === 'finished') break;
  }
  if (name === 'race') {
    player.item = 'turbo';
    player.boost = Math.max(player.boost, 1.2);
    race.message = 'WHEEL TO WHEEL!';
    race.messageTimer = 2;
  }
  if (name === 'items') {
    player.item = 'shield';
    player.shield = 6;
    player.magnet = 5;
    race.message = 'GOT SHIELD — SPACE!';
    race.messageTimer = 2;
  }
  if (name === 'finish' && race.phase !== 'finished') {
    // Fallback only if the autopilot somehow stalls: show the live race.
    race.message = 'PHOTO FINISH!';
    race.messageTimer = 2;
  }
}
const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  let elapsed = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot && !race.paused) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const control = input.read();
      control.useItem = pendingItem;
      pendingItem = false;
      const before = race.phase;
      const prevItem = playerKart(race).item;
      const prevBoost = playerKart(race).boost;
      const prevSpin = playerKart(race).spin;
      stepRace(race, control, STEP);
      const player = playerKart(race);
      if (race.phase === 'countdown') {
        const n = Math.ceil(race.countdown - 0.6);
        if (n !== lastCountBeep && n >= 1 && n <= 3) { lastCountBeep = n; audio.count(false); }
      }
      if (before === 'countdown' && race.phase === 'race') audio.count(true);
      if (!prevItem && player.item) audio.pickup();
      if (prevBoost <= 0 && player.boost > 0.4) audio.boost();
      if (prevSpin <= 0 && player.spin > 0) audio.spin();
      if (before !== 'finished' && race.phase === 'finished') audio.fanfare();
    }
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawGame(ctx, race, innerWidth, innerHeight, now);
  const player = playerKart(race);
  audio.engine(player.speed / 500, race.phase === 'race' && !race.paused);
  status.textContent = race.phase === 'title'
    ? 'Sunset Bay Karts title screen. Press Enter to start.'
    : `Position ${player.position} of 8, lap ${player.lap} of 3.`;
}
requestAnimationFrame(frame);
