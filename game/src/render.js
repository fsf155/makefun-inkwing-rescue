// Chase-view renderer: ink-wash valley, mechanical bird, lit instruments.
// Pure canvas 2D with a hand-rolled perspective projection; no assets.

import { riverCenter, terrainHeight, MISSIONS } from "./world.js";
import { nextRing, gradeSortie, STAGES } from "./flight.js";

const W = 1280, H = 720, FOCAL = 760;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const trail = [];

function projector(s) {
  const sinH = Math.sin(s.heading), cosH = Math.cos(s.heading);
  const horizon = H * 0.455 + s.pitch * 300;
  const focal = FOCAL * clamp(1.03 - Math.max(0, s.speed - 42) / 340 - (s.surge ? 0.045 : 0), 0.86, 1.03);
  return {
    horizon,
    point(x, y, z) {
      const dx = x - s.x, dz = z - s.z;
      const fwd = dx * sinH + dz * cosH;
      const right = dx * cosH - dz * sinH;
      if (fwd < 6) return null;
      return { x: W / 2 + (right / fwd) * focal, y: horizon + ((s.y - y) / fwd) * focal, fwd, scale: focal / fwd };
    },
  };
}

export function drawGame(ctx, s, dt) {
  ctx.save();
  if (s.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * s.shake, (Math.random() - 0.5) * 10 * s.shake);
  drawSky(ctx, s);
  ctx.save();
  ctx.translate(W / 2, H * 0.52);
  ctx.rotate(-s.bank * 0.32);
  ctx.translate(-W / 2, -H * 0.52);
  const pr = projector(s);
  drawMountains(ctx, s, pr.horizon);
  drawGround(ctx, s, pr);
  drawRiver(ctx, s, pr);
  drawObjects(ctx, s, pr);
  ctx.restore();
  drawTrail(ctx, s, dt);
  drawBird(ctx, s);
  drawFormation(ctx, s);
  if (s.surge || s.speed > 72 || s.pitch < -0.22) drawSpeedLines(ctx, s);
  drawRingFx(ctx, s);
  ctx.restore();
  drawVignette(ctx, s);
  drawIntro(ctx, s);
  drawHud(ctx, s);
  if (s.state === "landed" || s.state === "crashed") drawDebrief(ctx, s);
  if (s.state === "paused") banner(ctx, "PAUSED", "P to resume · R to restart the sortie");
}

function drawSky(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, "#2e5f6e"); g.addColorStop(0.42, "#7fb2ac");
  g.addColorStop(0.74, "#f2c98a"); g.addColorStop(1, "#f8e3b4");
  ctx.fillStyle = g; ctx.fillRect(-30, -30, W + 60, H * 0.66);
  if (s.stage > 0) {
    const tint = ctx.createLinearGradient(0, 0, 0, H * 0.66);
    tint.addColorStop(0, `rgba(52,34,84,${s.stage * 0.16})`);
    tint.addColorStop(1, `rgba(120,52,72,${s.stage * 0.07})`);
    ctx.fillStyle = tint; ctx.fillRect(-30, -30, W + 60, H * 0.66);
  }
  // low sun, slightly left of the nose, with a paper halo
  const sunX = W * 0.63 - Math.sin(s.heading) * 260, sunY = H * 0.335 + s.pitch * 180;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, "rgba(255,214,140,.95)"); halo.addColorStop(0.35, "rgba(255,170,90,.45)");
  halo.addColorStop(1, "rgba(255,170,90,0)");
  ctx.fillStyle = halo; ctx.fillRect(sunX - 250, sunY - 250, 500, 500);
  ctx.fillStyle = "#ffdf9e";
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(214,90,60,.85)";
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fill();
  // ink-wash clouds drifting past
  ctx.fillStyle = "rgba(250,240,214,.33)";
  for (let i = 0; i < 14; i++) {
    const cx = ((i * 331 - s.z * 0.35 - s.heading * 900) % (W + 420) + W + 420) % (W + 420) - 210;
    const cy = 46 + (i * 67) % 210, w = 130 + (i % 4) * 55;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, 13 + (i % 3) * 5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w * 0.4, cy + 9, w * 0.62, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // distant birds
  ctx.strokeStyle = "rgba(28,42,52,.75)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const bx = 150 + i * 145 + Math.sin(s.time * 0.4 + i) * 18, by = 105 + (i % 3) * 34;
    const flap = Math.sin(s.time * 5 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap); ctx.stroke();
  }
}

function ridge(ctx, horizon, base, amp, phase, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(-80, horizon + 6);
  for (let x = -80; x <= W + 80; x += 32) {
    const t = (x + phase) * 0.004;
    const y = horizon - base - Math.abs(Math.sin(t) * amp + Math.sin(t * 2.7 + 1.3) * amp * 0.45);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 80, horizon + 6); ctx.closePath(); ctx.fill();
}

function drawMountains(ctx, s, horizon) {
  ridge(ctx, horizon, 58, 118, s.heading * 1500 + s.z * 0.05, "rgba(74,110,116,.55)");
  ridge(ctx, horizon, 6, 92, s.heading * 2400 + 700 + s.z * 0.12, "rgba(43,74,80,.78)");
  // snow-lit caps on the near ridge
  ctx.fillStyle = "rgba(250,238,210,.5)";
  for (let x = -40; x < W + 40; x += 160) {
    const t = (x + s.heading * 2400 + 700 + s.z * 0.12) * 0.004;
    const y = horizon - 6 - Math.abs(Math.sin(t) * 92 + Math.sin(t * 2.7 + 1.3) * 41);
    ctx.beginPath(); ctx.moveTo(x - 17, y + 15); ctx.lineTo(x, y); ctx.lineTo(x + 17, y + 15);
    ctx.lineTo(x + 6, y + 10); ctx.lineTo(x, y + 16); ctx.lineTo(x - 7, y + 9); ctx.closePath(); ctx.fill();
  }
}

function drawGround(ctx, s, pr) {
  const g = ctx.createLinearGradient(0, pr.horizon, 0, H);
  g.addColorStop(0, "#8fae7d"); g.addColorStop(0.35, "#5d8560"); g.addColorStop(1, "#2f5548");
  ctx.fillStyle = g; ctx.fillRect(-90, pr.horizon, W + 180, H - pr.horizon + 90);
  // terraced field patches sliding under the bird
  const cell = 210, z0 = Math.floor((s.z - 100) / cell) * cell;
  for (let gz = z0; gz < s.z + 2400; gz += cell) {
    for (let gx = -5; gx <= 5; gx++) {
      const cx = riverCenter(gz) + gx * cell + ((gz / cell) % 2) * 60;
      if (Math.abs(cx - riverCenter(gz)) < 150) continue;
      const corners = [[-95, -95], [95, -95], [95, 95], [-95, 95]]
        .map(([ox, oz]) => pr.point(cx + ox, terrainHeight(cx + ox, gz + oz) * 0.55, gz + oz));
      if (corners.some((c) => !c)) continue;
      const tone = ((gx * 7 + gz / cell * 13) % 4 + 4) % 4;
      ctx.fillStyle = ["rgba(214,190,110,.34)", "rgba(120,168,96,.4)", "rgba(84,140,104,.42)", "rgba(226,205,140,.3)"][tone];
      ctx.beginPath();
      corners.forEach((c, i) => i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y));
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawRiver(ctx, s, pr) {
  const left = [], right = [];
  for (let d = 30; d <= 2700; d += 90) {
    const z = s.z + d, cx = riverCenter(z);
    const a = pr.point(cx - 86, 2, z), b = pr.point(cx + 86, 2, z);
    if (a && b) { left.push(a); right.push(b); }
  }
  if (left.length < 2) return;
  const g = ctx.createLinearGradient(0, pr.horizon, 0, H);
  g.addColorStop(0, "#bfe0d8"); g.addColorStop(0.5, "#5fa8a8"); g.addColorStop(1, "#2e7d86");
  ctx.fillStyle = g;
  ctx.beginPath();
  left.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  [...right].reverse().forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  // sun glitter down the middle
  ctx.strokeStyle = "rgba(255,226,160,.75)"; ctx.lineCap = "round";
  for (let i = 1; i < left.length; i++) {
    const mx = (left[i].x + right[i].x) / 2 + Math.sin(s.time * 2 + i * 2.4) * 8 * left[i].scale;
    ctx.lineWidth = clamp(left[i].scale * 3.2, 0.6, 7);
    ctx.beginPath(); ctx.moveTo(mx - 16 * left[i].scale, left[i].y); ctx.lineTo(mx + 16 * left[i].scale, left[i].y); ctx.stroke();
  }
}

function drawObjects(ctx, s, pr) {
  const items = [];
  const push = (kind, o, y) => { const p = pr.point(o.x, y, o.z); if (p && p.fwd < 2700) items.push({ kind, o, p }); };
  for (const t of s.course.trees) push("tree", t, terrainHeight(t.x, t.z) * 0.55);
  for (const v of s.course.villages) push("village", v, terrainHeight(v.x, v.z) * 0.55);
  for (const p of s.course.pillars) push("pillar", p, 0);
  for (const l of s.course.lanterns) if (!l.taken) push("lantern", l, l.y + Math.sin(s.time * 1.6 + l.phase) * 4);
  for (const r of s.course.rings) if (!r.done && !r.missed) push("ring", r, r.y);
  for (const b of s.course.spiritBirds) if (!b.rescued) push("spirit", b, b.y + Math.sin(s.time * 2 + b.phase) * 5);
  for (const st of s.course.storms) if (!st.passed) push("storm", st, st.kind === "wall" ? 130 : st.y);
  push("deck", s.course.deck, s.course.deck.y);
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  const target = nextRing(s);
  for (const it of items) {
    if (it.kind === "tree") drawTree(ctx, it);
    else if (it.kind === "village") drawVillage(ctx, it, s);
    else if (it.kind === "pillar") drawPillar(ctx, it, s);
    else if (it.kind === "lantern") drawLantern(ctx, it, s);
    else if (it.kind === "deck") drawDeck(ctx, s, pr);
    else if (it.kind === "spirit") drawSpiritBird(ctx, it, s);
    else if (it.kind === "storm") drawStorm(ctx, it, s, pr);
    else drawRing(ctx, it, s, it.o === target);
  }
}

function drawTree(ctx, { o, p }) {
  const h = 34 * o.s * p.scale; if (h < 2) return;
  ctx.fillStyle = o.tone > 0.6 ? "#274d3d" : "#1d4034";
  for (let i = 0; i < 3; i++) {
    const w = h * (0.52 - i * 0.13), y = p.y - h * i * 0.3;
    ctx.beginPath(); ctx.moveTo(p.x - w / 2, y); ctx.lineTo(p.x, y - h * 0.55); ctx.lineTo(p.x + w / 2, y);
    ctx.closePath(); ctx.fill();
  }
}

function drawVillage(ctx, { o, p }, s) {
  const u = p.scale; if (u < 0.06) return;
  for (let i = 0; i < 7; i++) {
    const ox = ((o.seed >> (i * 3)) % 90 - 45) * u, oz = ((o.seed >> (i * 2 + 1)) % 26) * u;
    const w = 26 * u, h = 15 * u, x = p.x + ox, y = p.y + oz * 0.4;
    ctx.fillStyle = "#e8dcc0"; ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.fillStyle = "#31424e";
    ctx.beginPath(); ctx.moveTo(x - w * 0.66, y - h); ctx.lineTo(x, y - h * 1.75); ctx.lineTo(x + w * 0.66, y - h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,196,92,${0.65 + Math.sin(s.time * 3 + i) * 0.25})`;
    ctx.fillRect(x - w * 0.16, y - h * 0.62, w * 0.32, h * 0.4);
  }
  // pagoda tower
  const u2 = u * 1.5;
  ctx.fillStyle = "#8c3b2e"; ctx.fillRect(p.x - 7 * u2, p.y - 52 * u2, 14 * u2, 52 * u2);
  ctx.fillStyle = "#22333f";
  for (let i = 0; i < 3; i++) {
    const y = p.y - (20 + i * 17) * u2, w = (30 - i * 6) * u2;
    ctx.beginPath(); ctx.moveTo(p.x - w / 2, y); ctx.lineTo(p.x, y - 9 * u2); ctx.lineTo(p.x + w / 2, y);
    ctx.closePath(); ctx.fill();
  }
}

function drawPillar(ctx, { o, p }, s) {
  // fade pillars the bird is already passing so they never blind the pilot
  ctx.save();
  ctx.globalAlpha = clamp((p.fwd - 26) / 85, 0.12, 1);
  const topY = p.y - o.top * p.scale, w = o.w * p.scale;
  const lean = o.lean * o.top * p.scale;
  const g = ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
  g.addColorStop(0, "#141e28"); g.addColorStop(0.55, "#33424e"); g.addColorStop(1, "#10161f");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x + lean - w * 0.32, topY);
  ctx.lineTo(p.x + lean + w * 0.1, topY - 14 * p.scale); ctx.lineTo(p.x + lean + w * 0.42, topY);
  ctx.lineTo(p.x + w, p.y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(140,200,205,.35)"; ctx.lineWidth = Math.max(1, 2 * p.scale);
  ctx.beginPath(); ctx.moveTo(p.x - w * 0.3, p.y); ctx.lineTo(p.x + lean, topY + 8 * p.scale); ctx.stroke();
  // warning lantern on the tip
  const blink = 0.55 + Math.sin(s.time * 4 + o.z) * 0.45;
  ctx.fillStyle = `rgba(255,84,60,${blink})`;
  ctx.beginPath(); ctx.arc(p.x + lean, topY - 16 * p.scale, Math.max(2, 5 * p.scale), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLantern(ctx, { o, p }, s) {
  const r = clamp(9 * p.scale, 1.6, 26);
  const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 3.4);
  glow.addColorStop(0, "rgba(255,190,90,.85)"); glow.addColorStop(1, "rgba(255,150,60,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d64533";
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.82, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,.9)"; ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.45, r * 0.96, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffe6ae"; ctx.fillRect(p.x - r * 0.4, p.y - r * 1.18, r * 0.8, r * 0.22);
  void o; void s;
}

function drawRing(ctx, { o, p }, s, isTarget) {
  const r = o.r * p.scale; if (r < 3) return;
  if (isTarget) { // beacon beam so the goal reads at a glance
    const beam = ctx.createLinearGradient(0, p.y - r * 3.4, 0, p.y + r);
    beam.addColorStop(0, "rgba(255,205,92,0)"); beam.addColorStop(1, "rgba(255,205,92,.34)");
    ctx.fillStyle = beam; ctx.fillRect(p.x - r * 0.16, p.y - r * 3.4, r * 0.32, r * 4.4);
  }
  const pulse = isTarget ? 1 + Math.sin(s.time * 4) * 0.035 : 1;
  ctx.lineWidth = clamp(r * 0.13, 2, 17);
  ctx.strokeStyle = isTarget ? "#ffcf5c" : "rgba(240,196,110,.72)";
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = clamp(r * 0.045, 1, 6);
  ctx.strokeStyle = isTarget ? "#fff3cf" : "rgba(255,240,200,.6)";
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86 * pulse, 0, Math.PI * 2); ctx.stroke();
  // rotating rune ticks + hanging red tassels
  ctx.fillStyle = isTarget ? "#ffe9a8" : "rgba(255,233,168,.65)";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + s.time * 0.7;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r * pulse, p.y + Math.sin(a) * r * pulse, clamp(r * 0.055, 1.2, 7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#c93a2c"; ctx.lineWidth = clamp(r * 0.05, 1.4, 6); ctx.lineCap = "round";
  for (const side of [-0.72, 0.72]) {
    const tx = p.x + side * r, ty = p.y + r * 0.7;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.sin(s.time * 3 + side * 4) * r * 0.12, ty + r * 0.34, tx, ty + r * 0.52);
    ctx.stroke();
  }
  if (isTarget && r > 18) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,243,207,.9)"; ctx.lineWidth = clamp(r * 0.035, 1.2, 4);
    ctx.setLineDash([r * 0.16, r * 0.11]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.38 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(r * 0.05, 1.6, 6), 0, Math.PI * 2); ctx.fill();
    if (p.fwd < 560) { // approach chevrons close in as the ring nears
      const gap = r * (1.25 + clamp(p.fwd / 560, 0, 1) * 0.9);
      ctx.strokeStyle = `rgba(255,207,92,${0.95 - p.fwd / 900})`;
      ctx.lineWidth = clamp(r * 0.07, 2, 8); ctx.lineCap = "round";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(p.x + side * gap, p.y - r * 0.34);
        ctx.lineTo(p.x + side * (gap - r * 0.3), p.y);
        ctx.lineTo(p.x + side * gap, p.y + r * 0.34);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (isTarget && r > 26) {
    ctx.fillStyle = "rgba(20,30,40,.72)";
    ctx.font = `700 ${clamp(r * 0.34, 13, 30)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText(String(o.id + 1), p.x, p.y - r - 12);
  }
}

function drawDeck(ctx, s, pr) {
  const d = s.course.deck;
  const corners = [[-d.width / 2, -d.length / 2], [d.width / 2, -d.length / 2],
    [d.width / 2, d.length / 2], [-d.width / 2, d.length / 2]]
    .map(([ox, oz]) => pr.point(d.x + ox, d.y, d.z + oz));
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = "#3b4a55";
  ctx.beginPath();
  corners.forEach((c, i) => i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#ffcf5c"; ctx.lineWidth = 3; ctx.stroke();
  // centreline dashes + threshold bars + edge lights
  for (let i = 0; i < 9; i++) {
    const z = d.z - d.length / 2 + 30 + i * (d.length - 60) / 8;
    const a = pr.point(d.x, d.y, z - 13), b = pr.point(d.x, d.y, z + 13);
    if (!a || !b) continue;
    ctx.strokeStyle = "rgba(255,243,207,.95)"; ctx.lineWidth = clamp(a.scale * 3, 1, 9);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = 0; i <= 10; i++) {
    const z = d.z - d.length / 2 + i * d.length / 10;
    for (const side of [-1, 1]) {
      const p = pr.point(d.x + side * d.width / 2, d.y + 3, z);
      if (!p) continue;
      ctx.fillStyle = i % 2 ? "#7fe7d2" : "#ffcf5c";
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2.6, 1.4, 8), 0, Math.PI * 2); ctx.fill();
    }
  }
  const label = pr.point(d.x, d.y + 46, d.z - d.length / 2);
  if (label && label.fwd < 1600) {
    ctx.fillStyle = "rgba(255,233,168,.95)"; ctx.textAlign = "center";
    ctx.font = `700 ${clamp(label.scale * 20, 12, 27)}px Georgia, serif`;
    ctx.fillText("SKY-DECK · LAND HERE", label.x, label.y);
  }
}

// Trapped spirit bird: white bird in a swirling ink cage, gold guide
// ring showing the rescue hold filling up.
function drawSpiritBird(ctx, { o, p }, s) {
  const u = clamp(p.scale, 0.12, 2.2), r = 26 * u;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.strokeStyle = "rgba(46,32,64,.75)"; ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.lineWidth = Math.max(1.4, 4.5 * u);
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.25 + i * 0.28), s.time * (1.6 + i * 0.5) + i * 2.1, s.time * (1.6 + i * 0.5) + i * 2.1 + 3.6);
    ctx.stroke();
  }
  const flap = Math.sin(s.time * 9 + o.phase) * 0.5;
  ctx.fillStyle = "#fdf6e3";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * r * 0.9, -r * (0.55 + flap), side * r * 1.5, -r * (0.15 + flap * 1.4));
    ctx.quadraticCurveTo(side * r * 0.7, r * 0.28, 0, r * 0.3);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.42, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffcf5c";
  ctx.beginPath(); ctx.arc(0, -r * 0.62, r * 0.2, 0, Math.PI * 2); ctx.fill();
  if (o.hold > 0) {
    ctx.strokeStyle = "#ffcf5c"; ctx.lineWidth = Math.max(2, 5 * u);
    ctx.beginPath(); ctx.arc(0, 0, r * 2.05, -Math.PI / 2, -Math.PI / 2 + Math.min(1, o.hold / 0.55) * Math.PI * 2); ctx.stroke();
  }
  if (p.fwd < 900) {
    ctx.fillStyle = "rgba(255,243,207,.95)"; ctx.textAlign = "center";
    ctx.font = `700 ${clamp(17 * u, 12, 24)}px Georgia, serif`;
    ctx.fillText("灵鸟 · 靠近救援（30 风能）", 0, -r * 2.35);
  }
  ctx.restore();
}

// Storm front: red-violet ink wall with a gold gap, or a vortex spiral.
// Visible from ~680 m so the warning is spatial, not just a banner.
function drawStorm(ctx, { o, p }, s, pr) {
  if (p.fwd > 1500) return;
  ctx.save();
  const warn = p.fwd < 680;
  if (o.kind === "wall") {
    const gap = pr.point(o.gapX, 130, o.z);
    const top = p.y - 300 * p.scale, bot = p.y + 190 * p.scale;
    ctx.fillStyle = `rgba(38,26,58,${warn ? 0.62 : 0.42})`;
    ctx.fillRect(-60, top, W + 120, bot - top);
    ctx.strokeStyle = "rgba(150,90,190,.55)"; ctx.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const y = top + (i / 8) * (bot - top) + Math.sin(s.time * 3 + i * 2) * 9;
      ctx.lineWidth = clamp(p.scale * 5, 1.4, 9);
      ctx.beginPath(); ctx.moveTo(-60, y);
      ctx.bezierCurveTo(W * 0.3, y - 34, W * 0.7, y + 34, W + 60, y - 12); ctx.stroke();
    }
    if (gap) { // safe gap: dawn light showing through, rimmed in gold
      const gg = ctx.createRadialGradient(gap.x, gap.y, 4, gap.x, gap.y, o.gapR * p.scale);
      gg.addColorStop(0, "rgba(248,227,180,.96)"); gg.addColorStop(0.8, "rgba(242,201,138,.75)");
      gg.addColorStop(1, "rgba(242,201,138,0)");
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(gap.x, gap.y, o.gapR * p.scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffcf5c"; ctx.lineWidth = clamp(p.scale * 6, 2, 12);
      ctx.beginPath(); ctx.arc(gap.x, gap.y, o.gapR * p.scale, 0, Math.PI * 2); ctx.stroke();
    }
  } else {
    const R = o.r * p.scale;
    ctx.strokeStyle = `rgba(120,70,170,${warn ? 0.8 : 0.5})`; ctx.lineCap = "round";
    for (let arm = 0; arm < 3; arm++) {
      ctx.lineWidth = clamp(p.scale * 9, 2, 16);
      ctx.beginPath();
      for (let t = 0; t <= 1.001; t += 0.08) {
        const a = arm * 2.1 + t * 5.2 + s.time * 2.6, rr = R * t;
        const x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr * 0.72;
        t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(24,16,40,.85)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, R * 0.2, R * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Rescued spirit birds fly in formation behind the ink bird.
function drawFormation(ctx, s) {
  if (s.rescued >= 2) {
    ctx.save();
    ctx.strokeStyle = `rgba(127,231,210,${0.34 + Math.sin(s.time * 3.2) * 0.12})`;
    ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(W / 2 - s.bank * 60, H * 0.6, 345, 178, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
  }
  const spots = [[-228, 58], [228, 58], [0, 128]];
  for (let i = 0; i < s.rescued && i < 3; i++) {
    const [ox, oy] = spots[i];
    const x = W / 2 + ox + Math.sin(s.time * 2.2 + i * 2) * 9 - s.bank * 90;
    const y = H * 0.635 + oy + Math.sin(s.time * 3 + i * 1.7) * 7;
    const flap = Math.sin(s.time * 8 + i * 2.2) * 13;
    ctx.save(); ctx.translate(x, y); ctx.rotate(s.bank * 0.4);
    ctx.fillStyle = "rgba(253,246,227,.96)";
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 34, -20 - flap, side * 58, -6 - flap * 1.5);
      ctx.quadraticCurveTo(side * 28, 11, 0, 12); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffcf5c";
    ctx.beginPath(); ctx.arc(0, -17, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(127,216,208,.8)"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.quadraticCurveTo(Math.sin(s.time * 4 + i) * 9, 40, Math.sin(s.time * 3 + i) * 14, 58); ctx.stroke();
    ctx.restore();
  }
}

// Opening ink-break: black ink veil torn open by expanding brush
// strokes, title dissolving as the valley takes over. ~4.5 s, skippable.
function drawIntro(ctx, s) {
  if (s.intro >= 4.5) return;
  const t = s.intro / 4.5;
  const reveal = Math.pow(t, 1.4) * W * 0.85;
  ctx.save();
  ctx.fillStyle = `rgba(8,14,20,${0.94 * (1 - t * 0.85)})`;
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(W / 2, H * 0.5, reveal, 0, Math.PI * 2, true);
  ctx.fill("evenodd");
  ctx.strokeStyle = `rgba(127,216,208,${0.75 * (1 - t)})`; ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    ctx.lineWidth = 5 - i * 0.4;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * reveal * 0.82, H * 0.5 + Math.sin(a) * reveal * 0.55);
    ctx.quadraticCurveTo(W / 2 + Math.cos(a + 0.35) * reveal * 1.05, H * 0.5 + Math.sin(a + 0.35) * reveal * 0.7,
      W / 2 + Math.cos(a + 0.6) * reveal * 1.3, H * 0.5 + Math.sin(a + 0.6) * reveal * 0.85);
    ctx.stroke();
  }
  const titleA = t < 0.55 ? Math.min(1, t * 3) : Math.max(0, 1 - (t - 0.55) * 2.6);
  ctx.globalAlpha = titleA; ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9b8"; ctx.font = "700 84px Georgia, 'Songti SC', serif";
  ctx.fillText("墨 海 御 风", W / 2, H * 0.42);
  ctx.fillStyle = "#ffcf5c"; ctx.font = "700 24px Georgia, serif";
  ctx.fillText("I N K W I N G   R E S C U E", W / 2, H * 0.42 + 46);
  ctx.fillStyle = "rgba(255,240,214,.92)"; ctx.font = "20px Georgia, serif";
  ctx.fillText("穿金环攒风能 · 救回三只灵鸟 · 冲出风暴归巢", W / 2, H * 0.42 + 86);
  ctx.restore();
}

function drawTrail(ctx, s, dt) {
  if (s.state === "flying") {
    trail.push({ x: W / 2 + (Math.random() - 0.5) * 150, y: H * 0.655, life: 0.85, r: 5 + Math.random() * 8 });
    if (trail.length > 90) trail.shift();
  }
  for (let i = trail.length - 1; i >= 0; i--) {
    const t = trail[i];
    t.life -= dt; t.y += dt * 130; t.r += dt * 26;
    if (t.life <= 0) { trail.splice(i, 1); continue; }
    ctx.fillStyle = `rgba(38,52,66,${t.life * 0.2})`;
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBird(ctx, s) {
  const cx = W / 2, cy = H * 0.635 + Math.sin(s.time * 2.1) * 5 - s.pitch * 46;
  const flapRate = 3.2 + s.flap * 9 + (s.speed < 30 ? 4 : 0);
  const wing = Math.sin(s.time * flapRate) * (0.34 + s.flap * 0.5);
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(s.bank * 0.55);
  const scale = 1 + s.flap * 0.04;
  ctx.scale(scale, scale);
  const sweep = 1 - (s.surge ? 0.17 : 0) - clamp(-s.pitch, 0, 0.5) * 0.28;
  // tail ribbons
  for (const side of [-1, 0, 1]) {
    ctx.strokeStyle = side === 0 ? "#c93a2c" : "#2e7d86";
    ctx.lineWidth = 7 - Math.abs(side) * 2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(side * 9, 44);
    ctx.quadraticCurveTo(side * 34 + Math.sin(s.time * 4 + side) * 12, 92,
      side * 52 + Math.sin(s.time * 3.1 + side * 2) * 20, 138);
    ctx.stroke();
  }
  // wings: three feather layers each side
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 3; layer++) {
      const lift = wing * (120 - layer * 26) - layer * 13;
      const span = (238 - layer * 34) * sweep;
      ctx.fillStyle = ["#22333f", "#31505c", "#4d7a80"][layer];
      ctx.beginPath();
      ctx.moveTo(side * 16, -6 + layer * 9);
      ctx.quadraticCurveTo(side * span * 0.55, -34 - lift, side * span, 6 - lift * 1.25);
      for (let f = 5; f >= 1; f--) {
        const fx = side * span * (f / 5.6);
        const fy = 16 - lift * (f / 5) + layer * 8 + Math.sin(f * 2.2) * 5;
        ctx.quadraticCurveTo(fx - side * 13, fy + 17, fx - side * 30, fy + 4);
      }
      ctx.quadraticCurveTo(side * 40, 30 + layer * 6, side * 16, 18 + layer * 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,207,92,.5)"; ctx.lineWidth = 2; ctx.stroke();
    }
    // brass wing struts
    ctx.strokeStyle = "#c9963c"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 18, 2);
    ctx.quadraticCurveTo(side * 130 * sweep, -26 - wing * 90, side * 226 * sweep, -2 - wing * 128); ctx.stroke();
  }
  // body: lacquered hull with brass ribs
  const hull = ctx.createLinearGradient(0, -52, 0, 58);
  hull.addColorStop(0, "#f4e7c8"); hull.addColorStop(0.5, "#d9b878"); hull.addColorStop(1, "#8c5a2e");
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(30, -40, 34, 6, 20, 44);
  ctx.bezierCurveTo(12, 62, -12, 62, -20, 44);
  ctx.bezierCurveTo(-34, 6, -30, -40, 0, -58);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,58,28,.65)"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = "rgba(140,90,46,.55)";
  for (const ry of [-26, -4, 18, 38]) {
    ctx.beginPath(); ctx.ellipse(0, ry, 27 - Math.abs(ry) * 0.22, 8, 0, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  // glowing heart-core
  const core = ctx.createRadialGradient(0, 12, 2, 0, 12, 30);
  core.addColorStop(0, "rgba(255,236,170,.98)"); core.addColorStop(0.45, "rgba(255,170,70,.75)");
  core.addColorStop(1, "rgba(255,140,50,0)");
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 12, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff3cf"; ctx.beginPath(); ctx.arc(0, 12, 8.5, 0, Math.PI * 2); ctx.fill();
  // cockpit glass + pilot silhouette
  ctx.fillStyle = "rgba(127,216,208,.82)";
  ctx.beginPath(); ctx.ellipse(0, -34, 16, 21, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#22333f";
  ctx.beginPath(); ctx.arc(0, -38, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-8, -32, 16, 13);
  ctx.strokeStyle = "#c93a2c"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(6, -42);
  ctx.quadraticCurveTo(30 + Math.sin(s.time * 6) * 7, -36, 44, -22 + Math.sin(s.time * 5) * 8); ctx.stroke();
  // head + beak ahead of the cockpit
  ctx.fillStyle = "#22333f";
  ctx.beginPath(); ctx.ellipse(0, -64, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8a33c";
  ctx.beginPath(); ctx.moveTo(-6, -74); ctx.lineTo(0, -94); ctx.lineTo(6, -74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffdf9e";
  ctx.beginPath(); ctx.arc(-6, -66, 2.6, 0, Math.PI * 2); ctx.arc(6, -66, 2.6, 0, Math.PI * 2); ctx.fill();
  // rescue lantern slung beneath
  ctx.strokeStyle = "#5a3a1c"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(Math.sin(s.time * 2.4) * 7, 82); ctx.stroke();
  const lx = Math.sin(s.time * 2.4) * 7;
  const lg = ctx.createRadialGradient(lx, 96, 2, lx, 96, 40);
  lg.addColorStop(0, "rgba(255,200,100,.9)"); lg.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, 96, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d64533";
  ctx.beginPath(); ctx.ellipse(lx, 96, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,.95)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(lx, 96, 7, 15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawSpeedLines(ctx, s) {
  const intensity = clamp((s.speed - 58) / 46 + (s.surge ? 0.35 : 0), 0.15, 1);
  ctx.strokeStyle = `rgba(255,243,207,${0.14 + intensity * 0.3})`;
  ctx.lineWidth = 2.4; ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.sin(s.time * 7 + i) * 0.1;
    const r0 = 350 + (i % 3) * 55, r1 = r0 + 34 + intensity * 62;
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * r0, H * 0.52 + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(W / 2 + Math.cos(a) * r1, H * 0.52 + Math.sin(a) * r1 * 0.62);
    ctx.stroke();
  }
}

function drawRingFx(ctx, s) {
  if (!s.ringFx) return;
  const { kind, t, max } = s.ringFx;
  const k = 1 - t / max; // 0 at judgement, 1 when faded
  const cx = W / 2, cy = H * 0.46;
  ctx.save();
  if (kind === "miss" || kind === "graze") {
    ctx.strokeStyle = kind === "miss" ? `rgba(190,198,205,${0.85 * (1 - k)})` : `rgba(255,220,150,${0.9 * (1 - k)})`;
    ctx.lineWidth = 4; ctx.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const r0 = 46 + k * 150, r1 = r0 + 26 * (1 - k) + 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.78);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.78);
      ctx.stroke();
    }
  } else {
    const gold = kind === "perfect";
    for (let i = 0; i < (gold ? 3 : 2); i++) {
      const rr = 40 + k * (gold ? 300 : 210) - i * 34;
      if (rr <= 8) continue;
      ctx.strokeStyle = gold
        ? `rgba(255,207,92,${(0.95 - i * 0.26) * (1 - k)})`
        : `rgba(255,233,168,${(0.8 - i * 0.3) * (1 - k)})`;
      ctx.lineWidth = (gold ? 9 : 6) - i * 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * 0.78, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (gold) { // ink droplets flung off a perfect thread
      ctx.fillStyle = `rgba(46,90,102,${0.75 * (1 - k)})`;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + k * 0.7;
        const rr = 60 + k * 330;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.78, 3.5 + (i % 3) * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawVignette(ctx, s) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, "rgba(10,18,26,0)"); g.addColorStop(1, "rgba(10,18,26,.42)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (s.flash && s.flash.t > 0) {
    const colours = { perfect: "255,207,92", ring: "255,207,92", graze: "255,220,150", miss: "150,160,175", lantern: "255,170,80", hit: "220,60,40", rescue: "190,240,220" };
    ctx.fillStyle = `rgba(${colours[s.flash.kind] || "255,255,255"},${s.flash.t * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- HUD: compass, lit gauges, mission card ----------

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = "rgba(14,24,34,.78)";
  ctx.strokeStyle = "rgba(255,207,92,.55)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function gauge(ctx, x, y, r, label, value, unit, frac, colour) {
  ctx.fillStyle = "#101c28";
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#c9963c"; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i / 10 <= frac ? colour : "rgba(240,230,200,.35)";
    ctx.lineWidth = i % 5 === 0 ? 3.4 : 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3.6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13)); ctx.stroke();
  ctx.fillStyle = "#ffcf5c"; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9b8"; ctx.font = "700 21px Georgia, serif";
  ctx.fillText(value, x, y + r * 0.52);
  ctx.fillStyle = "rgba(255,233,184,.75)"; ctx.font = "700 11px Georgia, serif";
  ctx.fillText(`${label} ${unit}`, x, y + r * 0.52 + 15);
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.textAlign = "left"; ctx.fillStyle = "rgba(255,233,184,.85)";
  ctx.font = "700 11px Georgia, serif"; ctx.fillText(label, x, y - 4);
  ctx.fillStyle = "rgba(255,255,255,.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 9, 5); ctx.fill();
  ctx.fillStyle = frac < 0.24 ? "#e05240" : colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * clamp(frac, 0, 1)), 9, 5); ctx.fill();
}

function drawHud(ctx, s) {
  const headingDeg = ((s.heading * 180 / Math.PI) % 360 + 360) % 360;
  // title + mission, top left
  panel(ctx, 22, 20, 392, 92);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffe9b8"; ctx.font = "700 30px Georgia, 'Songti SC', serif";
  ctx.fillText("墨海御风", 42, 58);
  ctx.font = "700 15px Georgia, serif"; ctx.fillStyle = "#ffcf5c";
  ctx.fillText("INKWING RESCUE", 176, 57);
  ctx.font = "14px Georgia, serif"; ctx.fillStyle = "rgba(255,240,214,.88)";
  ctx.fillText(MISSIONS[s.mission].goal, 42, 84);
  ctx.fillText(`Score ${s.score}`, 42, 103);
  const comboX = 42 + ctx.measureText(`Score ${s.score}   `).width;
  const pop = 1 + (s.comboPop || 0) * 0.28;
  ctx.font = `700 ${Math.round(15 * pop)}px Georgia, serif`;
  ctx.fillStyle = s.combo >= 3 ? "#ffcf5c" : "rgba(255,240,214,.88)";
  ctx.fillText(`Combo ×${s.combo}`, comboX, 103);
  // progress, top right
  panel(ctx, W - 300, 20, 278, 118);
  ctx.fillStyle = "#ffe9b8"; ctx.font = "700 19px Georgia, serif";
  ctx.fillText(`◎ Rings  ${s.ringsHit} / 12`, W - 278, 52);
  ctx.fillStyle = "#ffb37a"; ctx.font = "700 17px Georgia, 'Songti SC', serif";
  const buff = ["", " · 挡侧风", " · 风墙护体", " · 集体冲刺"][s.rescued];
  ctx.fillText(`灵鸟  ${s.rescued} / 3${buff}`, W - 278, 78);
  if (s.windPulse > 0) {
    ctx.strokeStyle = `rgba(127,231,210,${s.windPulse * 0.9})`; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(W - 281, 99, 156, 13, 7); ctx.stroke();
  }
  bar(ctx, W - 278, 102, 150, "风能 WIND", s.windEnergy / 100, "#7fe7d2");
  ctx.fillStyle = "#7fe7d2"; ctx.font = "700 16px Georgia, serif";
  ctx.fillText(String(Math.round(s.windEnergy)), W - 112, 114);
  ctx.fillStyle = "rgba(255,240,214,.85)"; ctx.font = "15px Georgia, serif";
  const mm = String(Math.floor(s.time / 60)).padStart(2, "0");
  const ss = String(Math.floor(s.time % 60)).padStart(2, "0");
  ctx.fillText(`Time ${mm}:${ss} / par 1:30   Gust ${s.windX >= 0 ? "→" : "←"} ${Math.abs(s.windX).toFixed(0)}`, W - 278, 130);
  // compass tape, top centre
  panel(ctx, W / 2 - 190, 20, 380, 52);
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round((headingDeg + d + 360) % 360);
    const x = W / 2 + d * 2.9;
    const label = deg === 0 ? "N" : deg === 90 ? "E" : deg === 180 ? "S" : deg === 270 ? "W" : String(deg).padStart(3, "0");
    ctx.fillStyle = d === 0 ? "#ffcf5c" : "rgba(255,240,214,.75)";
    ctx.font = d === 0 ? "700 19px Georgia, serif" : "13px Georgia, serif";
    ctx.fillText(label, x, 52);
    ctx.fillRect(x - 1, 58, 2, d === 0 ? 10 : 6);
  }
  ctx.fillStyle = "#ffcf5c";
  ctx.beginPath(); ctx.moveTo(W / 2 - 8, 24); ctx.lineTo(W / 2 + 8, 24); ctx.lineTo(W / 2, 36); ctx.closePath(); ctx.fill();
  // act label under the compass: 90 s three-act structure
  ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,233,168,.95)";
  ctx.font = "700 17px Georgia, 'Songti SC', serif";
  ctx.fillText(STAGES[s.stage].name, W / 2, 96);
  if (s.stormWarn && s.state === "flying") {
    const blink = 0.72 + Math.sin(s.time * 7) * 0.28;
    ctx.fillStyle = `rgba(120,30,60,${blink * 0.82})`;
    ctx.beginPath(); ctx.roundRect(W / 2 - 265, 106, 530, 40, 20); ctx.fill();
    ctx.fillStyle = "#ffe9b8"; ctx.font = "700 21px Georgia, 'Songti SC', serif";
    ctx.fillText(s.stormWarn.kind === "wall"
      ? `⚠ 风暴横墙 ${s.stormWarn.dist} m — 穿金色缺口`
      : `⚠ 墨旋涡 ${s.stormWarn.dist} m — 逆吸力稳航向`, W / 2, 133);
  }
  // reticle + next-ring guide
  ctx.strokeStyle = "rgba(255,243,207,.85)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.46, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 30, H * 0.46); ctx.lineTo(W / 2 - 20, H * 0.46);
  ctx.moveTo(W / 2 + 20, H * 0.46); ctx.lineTo(W / 2 + 30, H * 0.46);
  ctx.stroke();
  const ring = nextRing(s);
  const goal = ring || { x: s.course.deck.x, y: s.course.deck.y + 20, z: s.course.deck.z };
  const dx = goal.x - s.x, dz = goal.z - s.z;
  const dist = Math.round(Math.hypot(dx, dz));
  const bearing = Math.atan2(dx, dz);
  let rel = bearing - s.heading;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  ctx.save();
  ctx.translate(W / 2, H * 0.46); ctx.rotate(rel);
  ctx.fillStyle = "#ffcf5c";
  ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(9, -30); ctx.lineTo(-9, -30); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(255,233,168,.95)"; ctx.font = "700 15px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText(ring ? `RING ${ring.id + 1} · ${dist} m` : `SKY-DECK · ${dist} m`, W / 2, H * 0.46 + 52);
  // instrument cluster, bottom centre
  panel(ctx, W / 2 - 330, H - 148, 660, 128, 20);
  gauge(ctx, W / 2 - 238, H - 86, 52, "ALT", String(Math.round(s.y)), "m", s.y / 340, "#7fe7d2");
  gauge(ctx, W / 2 - 112, H - 86, 52, "SPD", String(Math.round(s.speed * 3.6)), "km/h", s.speed / 96, "#ffcf5c");
  gauge(ctx, W / 2 + 14, H - 86, 52, "HDG", String(Math.round(headingDeg)).padStart(3, "0") + "°", "", headingDeg / 360, "#ffb37a");
  // artificial horizon
  const hx = W / 2 + 128, hy = H - 86;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, 42, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-s.bank);
  ctx.fillStyle = "#4d8a96"; ctx.fillRect(-60, -60 + s.pitch * 70, 120, 60);
  ctx.fillStyle = "#7a5a34"; ctx.fillRect(-60, s.pitch * 70, 120, 60);
  ctx.fillStyle = "#ffe9a8"; ctx.fillRect(-60, s.pitch * 70 - 1.4, 120, 2.8);
  ctx.restore();
  ctx.strokeStyle = "#c9963c"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hx, hy, 42, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(hx - 24, hy); ctx.lineTo(hx - 7, hy); ctx.lineTo(hx, hy + 6);
  ctx.lineTo(hx + 7, hy); ctx.lineTo(hx + 24, hy); ctx.stroke();
  bar(ctx, W / 2 + 196, H - 122, 112, "THROTTLE", s.throttle, "#ffcf5c");
  bar(ctx, W / 2 + 196, H - 92, 112, "INK", s.ink / 100, "#7fe7d2");
  bar(ctx, W / 2 + 196, H - 62, 112, "HULL", s.hull / 100, "#9fe870");
  if (s.stalled && s.state === "flying") {
    ctx.fillStyle = `rgba(224,82,64,${0.7 + Math.sin(s.time * 9) * 0.3})`;
    ctx.font = "700 30px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("⚠ STALL", W / 2, 128);
  }
  if (s.messageT > 0 && s.state === "flying") {
    ctx.font = "700 27px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(14,24,34,.55)";
    const w = ctx.measureText(s.message).width + 44;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 140, w, 44, 22); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(s.message, W / 2, 171);
  }
  if (s.time < 7 && s.state === "flying") {
    ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,243,207,.95)";
    ctx.font = "700 21px Georgia, serif";
    ctx.font = "700 20px Georgia, 'Songti SC', serif";
    ctx.fillText("Mouse steer · W/S throttle · Shift surge — 穿环攒风能，救回灵鸟", W / 2, H - 168);
  }
}

function banner(ctx, title, sub) {
  ctx.fillStyle = "rgba(10,18,26,.55)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center"; ctx.fillStyle = "#ffe9b8";
  ctx.font = "700 54px Georgia, serif"; ctx.fillText(title, W / 2, H / 2 - 12);
  ctx.font = "20px Georgia, serif"; ctx.fillStyle = "rgba(255,240,214,.9)";
  ctx.fillText(sub, W / 2, H / 2 + 30);
}

function drawDebrief(ctx, s) {
  ctx.fillStyle = "rgba(10,18,26,.45)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 138, 600, 362, 24);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffcf5c"; ctx.font = "700 44px Georgia, 'Songti SC', serif";
  ctx.fillText(s.state === "landed" ? "归航 · HOME AGAIN" : "坠墨 · INTO THE INK", W / 2, 210);
  ctx.fillStyle = "#ffe9b8"; ctx.font = "700 25px Georgia, serif";
  ctx.fillText(gradeSortie(s), W / 2, 254);
  ctx.font = "20px Georgia, serif"; ctx.fillStyle = "rgba(255,240,214,.92)";
  const lines = [
    `Score ${s.score}      Rings ${s.ringsHit}/12      灵鸟 ${s.rescued}/3`,
    `Best combo ×${s.bestCombo}      Hull ${Math.max(0, Math.round(s.hull))}%      Time ${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, "0")}`,
    `Perfect ${s.perfects || 0} · Graze ${s.grazes || 0} · Miss ${s.misses || 0} · Lanterns ${s.lanternsGot}`,
    s.rescued === 3
      ? "三只灵鸟随你冲出墨云 — 下一趟冲全 Perfect。"
      : `再救 ${3 - s.rescued} 只灵鸟，解锁${s.rescued === 0 ? "编队挡侧风" : s.rescued === 1 ? "风墙护体" : "集体冲刺"}。`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 300 + i * 38));
  ctx.fillStyle = "#ffcf5c"; ctx.font = "700 21px Georgia, serif";
  ctx.fillText("R / Enter / click — fly again · 1/2/3 choose mission", W / 2, 466);
  void lerp;
}
