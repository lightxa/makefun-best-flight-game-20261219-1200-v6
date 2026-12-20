// Aurelia Ring Run: flight model, missions, input and the render loop.
import { terrainHeight, makeCourse, MODES, RUNWAY, BUILDINGS } from './world.js';
import { Camera, drawSky, drawTerrain, drawRunway, drawTownAndTrees, drawClouds, drawRings } from './render.js';
import { drawChasePlane, drawCockpit } from './aircraft.js';
import { drawHud, drawMenu, drawEnd, drawPause } from './hud.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const cam = new Camera(W, H);
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = {
  state: 'menu', modeIndex: 0, mode: MODES[0], rings: [], nextIndex: 0,
  plane: null, score: 0, time: 0, menuTime: 0, fuel: 100, fuelMax: 100,
  hull: 100, gear: false, stall: false, gateNear: false, cockpit: false,
  message: '', messageUntil: 0, endReason: '', grade: '', particles: [],
  warnCooldown: 0,
};
const keys = new Set();
const mouse = { x: 0, y: 0, active: false };

function freshPlane() {
  return { x: 0, y: 230, z: -250, heading: 0, pitch: 0.02, roll: 0, speed: 78, throttle: 0.62 };
}
function reset(modeIndex = game.modeIndex) {
  game.modeIndex = modeIndex;
  game.mode = MODES[modeIndex];
  game.rings = makeCourse(modeIndex);
  game.nextIndex = 0;
  game.plane = freshPlane();
  game.score = 0; game.time = 0;
  game.fuel = game.mode.fuel; game.fuelMax = game.mode.fuel;
  game.hull = 100; game.gear = false; game.stall = false;
  game.message = ''; game.endReason = ''; game.grade = '';
  game.particles = [];
}
function say(text, seconds = 2.6) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}
function startFlight() {
  reset(game.modeIndex);
  game.state = 'flying';
  audio.start();
  say(`${game.mode.name}  GATE 1 AHEAD`, 3);
}
function endFlight(won, reason) {
  game.state = won ? 'won' : 'crashed';
  game.endReason = reason;
  audio.setEngine(0, 0, false);
  if (won) audio.fanfare(); else audio.thud();
}

function update(dt) {
  const p = game.plane;
  const prev = { x: p.x, y: p.y, z: p.z };
  const pitchKey = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
    - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const rollKey = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
    - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const mousePitch = mouse.active ? -mouse.y * 0.9 : 0;
  const mouseRoll = mouse.active ? mouse.x : 0;
  const pitchInput = Math.max(-1, Math.min(1, pitchKey + mousePitch));
  const rollInput = Math.max(-1, Math.min(1, rollKey + mouseRoll));

  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) p.throttle += dt * 0.55;
  if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) p.throttle -= dt * 0.55;
  p.throttle = Math.max(0, Math.min(1, p.throttle));
  const burner = keys.has('Space') && game.fuel > 0;
  const power = game.fuel > 0 ? p.throttle : 0;

  game.stall = p.speed < 36;
  const authority = Math.max(0.35, Math.min(1.15, p.speed / 85));
  p.pitch += pitchInput * 0.62 * authority * dt;
  if (!pitchKey && !mouse.active) p.pitch -= p.pitch * 0.35 * dt;
  if (game.stall) p.pitch -= 0.5 * dt;
  p.pitch = Math.max(-0.58, Math.min(0.52, p.pitch));
  const targetRoll = rollInput * 1.0;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.4);
  p.heading += Math.sin(p.roll) * 0.62 * authority * dt;

  const targetSpeed = 24 + power * 96 + (burner ? 38 : 0) - (game.gear ? 9 : 0);
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.45);
  p.speed -= Math.sin(p.pitch) * 17 * dt;
  p.speed = Math.max(12, Math.min(185, p.speed));

  const wind = Math.sin(game.time * 0.23) * game.mode.wind;
  const horiz = Math.cos(p.pitch) * p.speed;
  p.x += (Math.sin(p.heading) * horiz + wind) * dt;
  p.z += Math.cos(p.heading) * horiz * dt;
  p.y += Math.sin(p.pitch) * p.speed * dt - (game.stall ? 13 * dt : 0);
  p.x = Math.max(-2450, Math.min(2450, p.x));
  p.z = Math.max(-520, Math.min(9650, p.z));
  p.y = Math.min(1450, p.y);

  game.fuel -= dt * (0.22 + power * 0.85 + (burner ? 1.7 : 0)) * (game.modeIndex === 2 ? 0.62 : 1);
  if (game.fuel <= 0) { game.fuel = 0; if (game.time > 2) say('FUEL EMPTY  GLIDE TO THE FIELD', 3); }
  game.time += dt;
  game.warnCooldown -= dt;
  if (game.stall && game.warnCooldown <= 0) { audio.warn(); game.warnCooldown = 1.1; }
  audio.setEngine(power, p.speed, true);

  checkGate(prev);
  checkGround(prev);
  emitTrail(dt);
}

function checkGate(prev) {
  const p = game.plane;
  const ring = game.rings[game.nextIndex];
  game.gateNear = false;
  if (!ring) return;
  const dist = Math.hypot(ring.x - p.x, ring.y - p.y, ring.z - p.z);
  game.gateNear = dist < 420;
  const crossed = (prev.z - ring.z) * (p.z - ring.z) <= 0 && Math.abs(prev.z - ring.z) > 0.001;
  let through = dist < 34;
  let centre = dist;
  if (crossed) {
    const t = (ring.z - prev.z) / (p.z - prev.z || 1);
    const cx = prev.x + (p.x - prev.x) * t;
    const cy = prev.y + (p.y - prev.y) * t;
    centre = Math.hypot(cx - ring.x, cy - ring.y);
    through = centre < ring.r;
    if (!through && centre < ring.r * 1.7) say(`MISSED GATE ${ring.index + 1}  CIRCLE BACK`, 2.4);
  }
  if (!through) return;
  ring.done = true;
  const bonus = Math.round(1000 + Math.max(0, 500 - centre * 6));
  game.score += bonus;
  game.nextIndex++;
  audio.gate();
  burst(ring.x, ring.y, ring.z, '#ffd23c');
  if (game.nextIndex >= game.rings.length) say('ALL GATES CLEAR  LAND ON RUNWAY 36', 3.4);
  else say(`GATE ${ring.index + 1} CLEAR  +${bonus}`, 2.4);
}

function checkGround(prev) {
  const p = game.plane;
  const ground = terrainHeight(p.x, p.z);
  for (const b of BUILDINGS) {
    if (Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2
      && p.y < Math.max(0, terrainHeight(b.x, b.z)) + b.h) {
      game.hull -= 55;
      burst(p.x, p.y, p.z, '#ff7a5c');
      if (game.hull <= 0) return endFlight(false, 'You clipped a tower over Aurelia town');
      p.y = Math.max(0, terrainHeight(b.x, b.z)) + b.h + 26;
      p.speed *= 0.72;
      say('TOWER STRIKE  HULL DAMAGED', 2.6);
      audio.thud();
      break;
    }
  }
  if (p.y > ground + 7) return;
  const sink = (p.y - prev.y) * 60;
  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 + 8
    && Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2;
  const aligned = Math.abs(((p.heading + Math.PI) % (Math.PI * 2)) - Math.PI) < 0.4;
  if (ground < 1 && p.x < -980) return endFlight(false, 'You ditched in the Aurelia sea');
  if (onRunway && game.gear && aligned && p.speed < 66 && sink > -11 && Math.abs(p.pitch) < 0.2) {
    p.y = 8; p.pitch = 0; p.roll = 0;
    const gatesDone = game.nextIndex >= game.rings.length;
    const timeBonus = Math.max(0, Math.round((game.mode.par - game.time) * 12));
    const fuelBonus = Math.round(game.fuel * 6);
    game.score += gatesDone ? 1500 + timeBonus + fuelBonus : 400;
    game.grade = !gatesDone ? 'EARLY' : sink > -4 && p.speed < 52 ? 'A  SILK' : sink > -8 ? 'B  FIRM' : 'C  HEAVY';
    return endFlight(true, gatesDone
      ? `Clean landing, time bonus ${timeBonus}, fuel bonus ${fuelBonus}`
      : 'Landed safely, but gates remain unflown');
  }
  if (onRunway && !game.gear) return endFlight(false, 'Belly landing: the gear was still up');
  if (onRunway) return endFlight(false, 'Too fast or too steep for runway 36');
  if (game.gear && p.speed < 50 && sink > -8 && ground < 90) {
    game.hull -= 34;
    if (game.hull <= 0) return endFlight(false, 'Rough field landing broke the airframe');
    p.y = ground + 42; p.speed = Math.max(52, p.speed);
    say('ROUGH TOUCHDOWN  CLIMB AWAY', 2.6);
    audio.thud();
    return;
  }
  endFlight(false, ground > 260 ? 'You flew into the Aurelia ridge' : 'You struck the valley floor');
}

function emitTrail(dt) {
  const p = game.plane;
  if (p.speed < 70) return;
  const rightX = Math.cos(p.heading), rightZ = -Math.sin(p.heading);
  for (const dir of [-1, 1]) {
    game.particles.push({
      x: p.x + rightX * dir * 17, y: p.y - 1, z: p.z + rightZ * dir * 17,
      life: 1.5, max: 1.5, size: 2.4, color: '255,255,255',
    });
  }
  updateParticles(dt);
}
function burst(x, y, z, color) {
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    game.particles.push({
      x, y, z, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, vz: (Math.random() - 0.5) * 18,
      life: 0.9, max: 0.9, size: 3.4, color: color === '#ffd23c' ? '255,210,60' : '255,122,92',
    });
  }
}
function updateParticles(dt) {
  for (const pt of game.particles) {
    pt.life -= dt;
    if (pt.vx) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; }
  }
  game.particles = game.particles.filter((pt) => pt.life > 0).slice(-420);
}
function drawParticles() {
  for (const pt of game.particles) {
    const p = cam.project(pt.x, pt.y, pt.z);
    if (!p) continue;
    const alpha = Math.max(0, pt.life / pt.max) * 0.55;
    ctx.fillStyle = `rgba(${pt.color},${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, pt.size * p.scale * (1.6 - pt.life / pt.max)), 0, Math.PI * 2);
    ctx.fill();
  }
}

function render() {
  cam.set(game.plane, game.cockpit && game.state !== 'menu');
  drawSky(ctx, W, H, cam, game.time);
  drawTerrain(ctx, cam);
  drawRunway(ctx, cam, game.time + game.menuTime);
  drawClouds(ctx, cam);
  drawTownAndTrees(ctx, cam);
  drawRings(ctx, cam, game.rings, game.nextIndex, game.time + game.menuTime);
  drawParticles();
  if (game.cockpit && game.state !== 'menu') {
    drawCockpit(ctx, W, H, game.plane, game);
  } else {
    drawChasePlane(ctx, W, H, game.plane, game.time + game.menuTime);
  }
  if (game.state === 'menu') drawMenu(ctx, W, H, game);
  else {
    drawHud(ctx, W, H, game);
    if (game.state === 'paused') drawPause(ctx, W, H);
    if (game.state === 'won' || game.state === 'crashed') drawEnd(ctx, W, H, game);
  }
}

// Deterministic scenes for the entry screenshots, same code path as play.
function setupShot(name) {
  reset(0);
  if (name === 'menu') {
    game.state = 'menu';
    game.plane = { x: -60, y: 300, z: 350, heading: 0.1, pitch: 0.03, roll: -0.16, speed: 92, throttle: 0.7 };
  } else if (name === 'cockpit') {
    game.state = 'flying'; game.cockpit = true;
    game.rings.forEach((r) => { r.done = true; });
    game.nextIndex = game.rings.length;
    game.plane = { x: 120, y: 128, z: 8220, heading: 0, pitch: -0.055, roll: 0.02, speed: 54, throttle: 0.34 };
    game.score = 8450; game.time = 118; game.fuel = 46; game.gear = true;
    say('RUNWAY 36  GEAR DOWN', 99);
  } else if (name === 'finish') {
    game.state = 'won'; game.cockpit = false;
    game.rings.forEach((r) => { r.done = true; });
    game.nextIndex = game.rings.length;
    game.plane = { x: 120, y: 64, z: 8620, heading: 0, pitch: -0.04, roll: 0, speed: 16, throttle: 0.08 };
    game.score = 10960; game.time = 132; game.fuel = 38; game.hull = 100; game.gear = true;
    game.grade = 'A  SILK';
    game.endReason = 'Clean landing, time bonus 216, fuel bonus 228';
  } else { // chase cover: gate 3 ahead, town east, sea and ridge beyond
    game.state = 'flying';
    game.rings[0].done = true; game.rings[1].done = true;
    game.nextIndex = 2;
    game.plane = { x: 285, y: 262, z: 2380, heading: 0.17, pitch: 0.015, roll: -0.2, speed: 104, throttle: 0.78 };
    game.score = 2860; game.time = 47; game.fuel = 74;
    say('GATE 3 AHEAD', 99);
    for (let i = 0; i < 26; i++) {
      game.particles.push({
        x: 285 - Math.sin(0.17) * i * 13 + (i % 2 ? 17 : -17), y: 260 - i * 0.4,
        z: 2380 - Math.cos(0.17) * i * 13, life: 1.4 - i * 0.04, max: 1.5, size: 2.6, color: '255,255,255',
      });
    }
  }
}

addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  if (game.state === 'menu') {
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      game.modeIndex = Number(event.code.slice(-1)) - 1;
      reset(game.modeIndex);
    }
    if (event.code === 'Enter') startFlight();
  } else if (game.state === 'flying') {
    if (event.code === 'KeyG') { game.gear = !game.gear; say(game.gear ? 'GEAR DOWN' : 'GEAR UP', 1.6); }
    if (event.code === 'KeyC') game.cockpit = !game.cockpit;
    if (event.code === 'KeyP') game.state = 'paused';
    if (event.code === 'KeyR') startFlight();
  } else if (game.state === 'paused') {
    if (event.code === 'KeyP' || event.code === 'Enter') game.state = 'flying';
    if (event.code === 'KeyR') startFlight();
  } else if (game.state === 'won' || game.state === 'crashed') {
    if (event.code === 'KeyR' || event.code === 'Enter') startFlight();
  }
  if (event.code === 'KeyM') {
    audio.muted = !audio.muted;
    if (game.state === 'flying') say(audio.muted ? 'SOUND OFF' : 'SOUND ON', 1.4);
  }
});
addEventListener('keyup', (event) => keys.delete(event.code));
canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  mouse.active = Math.abs(mouse.x) > 0.08 || Math.abs(mouse.y) > 0.08;
});
canvas.addEventListener('pointerleave', () => { mouse.active = false; });
canvas.addEventListener('pointerdown', () => {
  audio.start();
  if (game.state === 'menu') startFlight();
  else if (game.state === 'won' || game.state === 'crashed') startFlight();
});

reset(0);
if (shot) setupShot(shot);
render();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    if (game.state === 'menu') {
      game.menuTime += dt;
      game.plane.heading = Math.sin(game.menuTime * 0.14) * 0.22;
      game.plane.roll = Math.cos(game.menuTime * 0.14) * -0.18;
      game.plane.y = 300 + Math.sin(game.menuTime * 0.5) * 14;
      game.plane.z = 350;
    } else if (game.state === 'flying') {
      update(dt);
    } else {
      updateParticles(dt);
    }
  } else {
    game.menuTime = 1.2;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
