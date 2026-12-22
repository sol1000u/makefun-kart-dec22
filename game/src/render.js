// Canvas rendering: sunset circuit, detailed top-down karts and a race HUD.
// The camera follows the player; the minimap always shows the whole field.
import { TRACK, TRACK_WIDTH, TREES, CONES, pointAt } from './track.js';
import { TOTAL_LAPS, ITEM_LABEL, formatTime, playerKart, rankKarts } from './race.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function trackPath(ctx, lateral) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK.length; i += 3) {
    const s = TRACK[i % TRACK.length];
    const x = s.x + s.nx * lateral, y = s.y + s.ny * lateral;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawScenery(ctx, cam, view) {
  // Lake inside the western loop and a sandy beach ring.
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.ellipse(-330, 120, 330, 250, 0.4, 0, Math.PI * 2); ctx.fill();
  const water = ctx.createRadialGradient(-380, 60, 40, -330, 120, 320);
  water.addColorStop(0, '#7fe7dc'); water.addColorStop(1, '#1b9aaa');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(-330, 120, 292, 214, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(-330, 120, 90 + i * 46, 62 + i * 34, 0.4, 0.3 + i, 2.2 + i);
    ctx.stroke();
  }
  // Grandstand by the start line.
  const stand = pointAt(6, -(TRACK_WIDTH / 2 + 150));
  ctx.save();
  ctx.translate(stand.x, stand.y); ctx.rotate(stand.angle);
  ctx.fillStyle = '#5b4b8a'; roundRect(ctx, -170, -52, 340, 104, 14); ctx.fill();
  const crowd = ['#ffd32a', '#ff6b81', '#7bed9f', '#70a1ff', '#ffffff', '#ffa502'];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 34; col++) {
    ctx.fillStyle = crowd[(row * 7 + col * 3) % crowd.length];
    ctx.beginPath(); ctx.arc(-152 + col * 9.2, -34 + row * 17, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff4757'; roundRect(ctx, -182, -72, 364, 26, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `900 19px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('SUNSET BAY GRAND PRIX', 0, -53);
  ctx.restore();
  // Trees (culled to the camera view).
  for (const tree of TREES) {
    if (tree.x < cam.x - view.w / 2 - 90 || tree.x > cam.x + view.w / 2 + 90
      || tree.y < cam.y - view.h / 2 - 90 || tree.y > cam.y + view.h / 2 + 90) continue;
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(tree.x + 7, tree.y + 9, tree.r, tree.r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = tree.tone > 0.75 ? '#e67e22' : tree.tone > 0.4 ? '#27ae60' : '#1e8449';
    ctx.beginPath(); ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.32, tree.y - tree.r * 0.34, tree.r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(tree.x, tree.y, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrack(ctx) {
  // Kerbs: alternating red/white bands drawn as offset strokes.
  ctx.lineJoin = 'round';
  trackPath(ctx, 0);
  ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = TRACK_WIDTH + 34; ctx.stroke();
  trackPath(ctx, 0);
  ctx.strokeStyle = '#d63031'; ctx.lineWidth = TRACK_WIDTH + 34;
  ctx.setLineDash([46, 46]); ctx.stroke(); ctx.setLineDash([]);
  // Asphalt with a subtle two-tone racing surface.
  trackPath(ctx, 0);
  ctx.strokeStyle = '#3d4451'; ctx.lineWidth = TRACK_WIDTH; ctx.stroke();
  trackPath(ctx, 0);
  ctx.strokeStyle = '#454e5e'; ctx.lineWidth = TRACK_WIDTH - 44; ctx.stroke();
  // Edge lines and dashed centre line.
  for (const side of [-1, 1]) {
    trackPath(ctx, side * (TRACK_WIDTH / 2 - 7));
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.stroke();
  }
  trackPath(ctx, 0);
  ctx.strokeStyle = 'rgba(255,211,42,.5)'; ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]); ctx.stroke(); ctx.setLineDash([]);
  // Start/finish checker band.
  const start = pointAt(0, 0);
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  const cell = TRACK_WIDTH / 8;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 8; col++) {
    ctx.fillStyle = (row + col) % 2 ? '#111' : '#fff';
    ctx.fillRect(-cell * 0.75 + row * cell * 0.5, -TRACK_WIDTH / 2 + col * cell, cell * 0.5, cell);
  }
  ctx.restore();
  // Grid slots.
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const p = pointAt(-14 - row * 11, col === 0 ? -38 : 38);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeRect(-26, -17, 52, 34);
    ctx.restore();
  }
  for (const cone of CONES) {
    ctx.fillStyle = '#e67e22';
    ctx.beginPath(); ctx.moveTo(cone.x, cone.y - 11); ctx.lineTo(cone.x - 8, cone.y + 8); ctx.lineTo(cone.x + 8, cone.y + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(cone.x - 5, cone.y - 1, 10, 4);
  }
}

function drawPickups(ctx, race, now) {
  for (const pad of race.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(0,210,211,.28)'; roundRect(ctx, -52, -62, 104, 124, 16); ctx.fill();
    ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 30 - 14, -34); ctx.lineTo(i * 30 + 16, 0); ctx.lineTo(i * 30 - 14, 34);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const coin of race.coins) {
    if (!coin.active) continue;
    const squish = Math.abs(Math.sin(now * 4 + coin.x * 0.02));
    ctx.save(); ctx.translate(coin.x, coin.y); ctx.scale(0.35 + squish * 0.65, 1);
    ctx.fillStyle = '#f9ca24'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e58e26'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#e58e26'; ctx.font = `900 14px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('★', 0, 5);
    ctx.restore();
  }
  for (const box of race.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(now * 3 + box.spin) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(now * 2 + box.spin) * 0.14);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(ctx, -19, -14, 42, 42, 9); ctx.fill();
    const grad = ctx.createLinearGradient(-21, -21, 21, 21);
    grad.addColorStop(0, '#ff9ff3'); grad.addColorStop(0.5, '#54a0ff'); grad.addColorStop(1, '#1dd1a1');
    ctx.fillStyle = grad; roundRect(ctx, -21, -21, 42, 42, 9); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; roundRect(ctx, -21, -21, 42, 42, 9); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `900 28px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 10);
    ctx.restore();
  }
  for (const peel of race.peels) {
    ctx.save(); ctx.translate(peel.x, peel.y);
    ctx.fillStyle = '#f7e731';
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 2 + 0.4);
      ctx.beginPath(); ctx.ellipse(13, 0, 15, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#d4b106'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawKart(ctx, kart, now) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  if (kart.boost > 0) {
    const flame = 26 + Math.sin(now * 42 + kart.slot) * 9;
    const grad = ctx.createLinearGradient(-24, 0, -24 - flame - 22, 0);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff9f1a'); grad.addColorStop(1, 'rgba(255,71,87,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-24, -9); ctx.lineTo(-24 - flame - 24, 0); ctx.lineTo(-24, 9); ctx.closePath(); ctx.fill();
  }
  // Wheels (front pair steers).
  ctx.fillStyle = '#16181d';
  for (const [wx, wy, front] of [[17, -19, 1], [17, 19, 1], [-17, -20, 0], [-17, 20, 0]]) {
    ctx.save(); ctx.translate(wx, wy); if (front) ctx.rotate(kart.steerVis * 0.42);
    roundRect(ctx, -10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#57606f'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16181d'; ctx.restore();
  }
  // Body: nose cone, side pods, rear wing.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(31, 0); ctx.quadraticCurveTo(28, -15, 8, -17); ctx.lineTo(-20, -17);
  ctx.quadraticCurveTo(-29, -16, -29, 0); ctx.quadraticCurveTo(-29, 16, -20, 17);
  ctx.lineTo(8, 17); ctx.quadraticCurveTo(28, 15, 31, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.moveTo(31, 0); ctx.quadraticCurveTo(24, -9, 6, -8); ctx.lineTo(6, 8);
  ctx.quadraticCurveTo(24, 9, 31, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.28)'; roundRect(ctx, -15, -13, 24, 26, 8); ctx.fill();
  ctx.fillStyle = kart.color; roundRect(ctx, -34, -24, 10, 48, 4); ctx.fill();
  ctx.fillStyle = kart.accent; ctx.fillRect(-34, -24, 10, 8); ctx.fillRect(-34, 16, 10, 8);
  // Driver: suit, arms, helmet with visor stripe.
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.ellipse(-4, 0, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kart.accent; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -9); ctx.lineTo(11, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 9); ctx.lineTo(11, 8); ctx.stroke();
  ctx.fillStyle = '#2f3542'; ctx.beginPath(); ctx.arc(13, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a4b0be'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(13, 0, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = kart.helmet; ctx.beginPath(); ctx.arc(-4, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color; ctx.fillRect(-14, -3, 20, 6);
  ctx.fillStyle = '#1b273b';
  ctx.beginPath(); ctx.ellipse(3, 0, 5, 7.5, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  ctx.restore();
  if (kart.shield > 0) {
    ctx.strokeStyle = `rgba(84,160,255,${0.65 + Math.sin(now * 6) * 0.25})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(84,160,255,.13)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40, 0, Math.PI * 2); ctx.fill();
  }
  if (kart.magnet > 0) {
    ctx.strokeStyle = 'rgba(249,202,36,.55)'; ctx.lineWidth = 3; ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 62 + Math.sin(now * 5) * 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Name plate.
  ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'center';
  const label = kart.isPlayer ? '▼ YOU' : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? '#ff4757' : 'rgba(20,24,35,.72)';
  roundRect(ctx, kart.x - w / 2, kart.y - 56, w, 20, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(label, kart.x, kart.y - 41.5);
}

function drawMinimap(ctx, race, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,18,32,.66)'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  const sx = (wx) => x + 16 + ((wx + 1250) / 2500) * (w - 32);
  const sy = (wy) => y + 14 + ((wy + 950) / 1900) * (h - 28);
  ctx.beginPath();
  for (let i = 0; i <= TRACK.length; i += 6) {
    const s = TRACK[i % TRACK.length];
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y));
  }
  ctx.closePath();
  ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#57606f'; ctx.lineWidth = 5; ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#fff' : 'rgba(0,0,0,.4)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1;
    ctx.beginPath(); ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,18,32,.68)'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

function drawHud(ctx, race, W, H) {
  const player = playerKart(race);
  // Position + lap, top left.
  panel(ctx, 18, 16, 218, 96);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
  ctx.font = `900 52px ${FONT}`;
  ctx.fillText(`${player.position}`, 36, 76);
  ctx.font = `800 20px ${FONT}`; ctx.fillStyle = '#ffd32a';
  ctx.fillText(`/ 8`, 36 + ctx.measureText(`${player.position}`).width + 34, 76);
  ctx.font = `800 19px ${FONT}`; ctx.fillStyle = '#dfe6ee';
  ctx.fillText(`LAP ${player.lap}/${TOTAL_LAPS}`, 128, 48);
  ctx.font = `700 17px ${FONT}`; ctx.fillStyle = '#a4b0be';
  ctx.fillText(formatTime(race.time), 128, 76);
  ctx.fillStyle = '#f9ca24'; ctx.font = `800 17px ${FONT}`;
  ctx.fillText(`★ ${player.coins}`, 128, 100);
  // Standings, left under position.
  const ranked = rankKarts(race);
  panel(ctx, 18, 124, 168, 26 + ranked.length * 24);
  ctx.font = `800 15px ${FONT}`;
  ranked.forEach((kart, i) => {
    const y = 152 + i * 24;
    ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(38, y - 5, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd32a' : '#e8edf5';
    ctx.fillText(`${i + 1}. ${kart.name}`, 54, y);
    if (kart.finished) { ctx.fillStyle = '#7bed9f'; ctx.fillText('🏁', 146, y); }
  });
  // Item slot + speed, bottom right.
  panel(ctx, W - 196, H - 118, 178, 100);
  ctx.textAlign = 'center';
  if (player.item) {
    const icons = { turbo: '🚀', shield: '🛡️', peel: '🍌', magnet: '🧲' };
    ctx.font = `40px ${FONT}`; ctx.fillText(icons[player.item], W - 107, H - 62);
    ctx.fillStyle = '#ffd32a'; ctx.font = `900 17px ${FONT}`;
    ctx.fillText(`${ITEM_LABEL[player.item]} · SPACE`, W - 107, H - 34);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `900 34px ${FONT}`;
    ctx.fillText('?', W - 107, H - 58);
    ctx.font = `700 14px ${FONT}`; ctx.fillText('ITEM BOX', W - 107, H - 34);
  }
  ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = `900 44px ${FONT}`;
  ctx.fillText(`${Math.round(Math.abs(player.speed) * 0.36)}`, W - 214, H - 44);
  ctx.font = `800 16px ${FONT}`; ctx.fillStyle = '#a4b0be';
  ctx.fillText('km/h', W - 214, H - 22);
  if (player.boost > 0) {
    ctx.fillStyle = '#ff9f1a'; ctx.font = `900 20px ${FONT}`;
    ctx.fillText('BOOST!', W - 214, H - 78);
  }
  drawMinimap(ctx, race, W - 268, 16, 250, 178);
  if (race.messageTimer > 0 && race.message) {
    ctx.textAlign = 'center';
    ctx.font = `900 46px ${FONT}`;
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(13,18,32,.8)';
    const y = 118;
    ctx.strokeText(race.message, W / 2, y);
    ctx.fillStyle = '#ffd32a'; ctx.fillText(race.message, W / 2, y);
  }
}

function drawTitle(ctx, race, W, H) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(24,16,64,.28)'); grad.addColorStop(1, 'rgba(10,10,30,.62)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.min(92, W * 0.072)}px ${FONT}`;
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(20,16,48,.85)';
  ctx.strokeText('SUNSET BAY KARTS', W / 2, H * 0.24);
  const title = ctx.createLinearGradient(0, H * 0.14, 0, H * 0.27);
  title.addColorStop(0, '#ffe66d'); title.addColorStop(0.55, '#ff9f1a'); title.addColorStop(1, '#ff4757');
  ctx.fillStyle = title; ctx.fillText('SUNSET BAY KARTS', W / 2, H * 0.24);
  ctx.font = `800 25px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText('8 karts · 3 laps · items, drifts & boost pads — cross the line first!', W / 2, H * 0.24 + 46);
  const bw = 340, bh = 72, bx = W / 2 - bw / 2, by = H * 0.62;
  ctx.fillStyle = '#ff4757'; roundRect(ctx, bx, by, bw, bh, 20); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; roundRect(ctx, bx, by, bw, bh, 20); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `900 32px ${FONT}`;
  ctx.fillText('🏁  START RACE', W / 2, by + 47);
  ctx.font = `700 19px ${FONT}`; ctx.fillStyle = '#e8edf5';
  ctx.fillText('Drive: WASD / Arrow keys      Drift: SHIFT      Item: SPACE      Pause: P', W / 2, by + 118);
  ctx.fillText('Difficulty:  1 Rookie    2 Pro    3 Legend        (now: '
    + ['Rookie', 'Pro', 'Legend'][race.difficulty] + ')', W / 2, by + 150);
  ctx.fillStyle = '#ffd32a'; ctx.font = `800 19px ${FONT}`;
  ctx.fillText('Grab ? boxes for TURBO 🚀  SHIELD 🛡️  PEEL 🍌  MAGNET 🧲 — grass is slow, kerbs are kind!', W / 2, by + 186);
}

function drawCountdown(ctx, race, W, H) {
  const n = Math.ceil(race.countdown - 0.6);
  ctx.textAlign = 'center';
  // Start lights.
  const cx = W / 2, cy = H * 0.3;
  ctx.fillStyle = 'rgba(13,18,32,.8)'; roundRect(ctx, cx - 118, cy - 44, 236, 88, 20); ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = n <= 3 - i ? '#ff4757' : '#3a4152';
    ctx.beginPath(); ctx.arc(cx - 68 + i * 68, cy, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.arc(cx - 76 + i * 68, cy - 9, 8, 0, Math.PI * 2); ctx.fill();
  }
  if (n >= 1) {
    ctx.font = `900 120px ${FONT}`; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(13,18,32,.85)';
    ctx.strokeText(`${n}`, cx, cy + 190);
    ctx.fillStyle = '#ffd32a'; ctx.fillText(`${n}`, cx, cy + 190);
  }
  ctx.font = `800 24px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText('Hold ↑ / W when the lights go out!', cx, cy + 238);
}

function drawResults(ctx, race, W, H) {
  ctx.fillStyle = 'rgba(10,12,28,.55)'; ctx.fillRect(0, 0, W, H);
  const ranked = rankKarts(race);
  const player = playerKart(race);
  const pw = 560, ph = 540, px = W / 2 - pw / 2, py = Math.max(24, H / 2 - ph / 2);
  ctx.fillStyle = 'rgba(13,18,32,.92)'; roundRect(ctx, px, py, pw, ph, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.5; roundRect(ctx, px, py, pw, ph, 16); ctx.stroke();
  ctx.textAlign = 'center';
  const place = player.position;
  const headline = place === 1 ? '🏆 YOU WIN!' : place <= 3 ? `PODIUM — ${place}${place === 2 ? 'nd' : 'rd'}!` : `FINISHED ${place}th`;
  ctx.font = `900 52px ${FONT}`; ctx.fillStyle = place === 1 ? '#ffd32a' : '#fff';
  ctx.fillText(headline, W / 2, py + 68);
  ctx.font = `700 20px ${FONT}`; ctx.fillStyle = '#a4b0be';
  ctx.fillText(`Your time ${formatTime(player.finishTime)} · ★ ${player.coins} coins`, W / 2, py + 100);
  ranked.forEach((kart, i) => {
    const y = py + 150 + i * 40;
    if (kart.isPlayer) { ctx.fillStyle = 'rgba(255,211,42,.16)'; roundRect(ctx, px + 26, y - 29, pw - 52, 38, 10); ctx.fill(); }
    ctx.textAlign = 'left';
    ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(px + 58, y - 8, 11, 0, Math.PI * 2); ctx.fill();
    ctx.font = `900 24px ${FONT}`; ctx.fillStyle = i === 0 ? '#ffd32a' : '#e8edf5';
    ctx.fillText(`${i + 1}.`, px + 84, y);
    ctx.fillText(kart.name, px + 140, y);
    ctx.textAlign = 'right'; ctx.font = `700 21px ${FONT}`; ctx.fillStyle = '#a4b0be';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `Lap ${kart.lap}`, px + pw - 44, y);
  });
  const bw = 320, bh = 62, bx = W / 2 - bw / 2, by = py + ph - 86;
  ctx.fillStyle = '#2ed573'; roundRect(ctx, bx, by, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; roundRect(ctx, bx, by, bw, bh, 18); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `900 27px ${FONT}`;
  ctx.fillText('↻  RACE AGAIN (R)', W / 2, by + 41);
}

export function drawGame(ctx, race, W, H, now) {
  const player = playerKart(race);
  // Grass base with mowing stripes that scroll with the world.
  ctx.fillStyle = '#3f9e4d'; ctx.fillRect(0, 0, W, H);
  const zoom = race.phase === 'title' ? Math.min(W / 2700, H / 2050) : Math.max(0.62, Math.min(1.05, W / 1280));
  const cam = race.phase === 'title'
    ? { x: 0, y: 0 }
    : { x: player.x + player.vx * 0.32, y: player.y + player.vy * 0.32 };
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-cam.x, -cam.y);
  const view = { w: W / zoom, h: H / zoom };
  ctx.fillStyle = 'rgba(255,255,255,.045)';
  const stripe = 180;
  const x0 = Math.floor((cam.x - view.w / 2) / stripe) * stripe;
  for (let x = x0; x < cam.x + view.w / 2; x += stripe * 2) {
    ctx.fillRect(x, cam.y - view.h / 2, stripe, view.h);
  }
  // Sunset tint pools.
  ctx.fillStyle = 'rgba(255,159,26,.07)';
  ctx.beginPath(); ctx.ellipse(700, -500, 700, 420, 0.3, 0, Math.PI * 2); ctx.fill();
  drawScenery(ctx, cam, view);
  drawTrack(ctx);
  for (const skid of race.skids) {
    ctx.save(); ctx.translate(skid.x, skid.y); ctx.rotate(skid.angle);
    ctx.fillStyle = `rgba(20,20,25,${Math.min(0.4, skid.life * 0.12)})`;
    ctx.fillRect(-16, -21, 26, 7); ctx.fillRect(-16, 14, 26, 7);
    ctx.restore();
  }
  drawPickups(ctx, race, now);
  for (const p of race.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.kind === 'flame' ? `rgba(255,140,0,${a * 0.8})`
      : p.kind === 'dust' ? `rgba(194,164,110,${a * 0.55})` : `rgba(230,230,240,${a * 0.5})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 7 + (1 - a) * 15, 0, Math.PI * 2); ctx.fill();
  }
  const drawOrder = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of drawOrder) drawKart(ctx, kart, now);
  ctx.restore();
  // Vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(20,10,40,.28)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  if (race.phase === 'title') drawTitle(ctx, race, W, H);
  else {
    drawHud(ctx, race, W, H);
    if (race.phase === 'countdown') drawCountdown(ctx, race, W, H);
    if (race.phase === 'finished') drawResults(ctx, race, W, H);
    if (race.paused) {
      ctx.fillStyle = 'rgba(10,12,28,.55)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `900 64px ${FONT}`;
      ctx.fillText('⏸ PAUSED', W / 2, H / 2);
      ctx.font = `700 22px ${FONT}`; ctx.fillText('Press P to resume · R to restart', W / 2, H / 2 + 48);
    }
  }
}
