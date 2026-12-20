// HUD: compass tape, altitude speed heading readouts, bars, minimap, overlays.
import { RUNWAY, MODES } from './world.js';

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(8,24,38,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,245,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
}
export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, w, h, game) {
  const { plane } = game;
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.textBaseline = 'middle';

  // compass tape across the top
  panel(ctx, w / 2 - 240, 14, 480, 46);
  ctx.save();
  ctx.beginPath(); ctx.rect(w / 2 - 232, 18, 464, 38); ctx.clip();
  ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const x = w / 2 + d * 3.1;
    const major = deg % 30 === 0;
    ctx.fillStyle = major ? '#ffffff' : 'rgba(190,225,245,0.75)';
    ctx.fillRect(x - 1, 20, 2, major ? 13 : 8);
    if (major) {
      const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10).padStart(2, '0');
      ctx.fillText(label, x, 47);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 9, 14); ctx.lineTo(w / 2 + 9, 14); ctx.lineTo(w / 2, 28);
  ctx.closePath(); ctx.fill();
  panel(ctx, w / 2 - 62, 62, 124, 28, 0.72);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(headingDeg)).padStart(3, '0')}°`, w / 2, 77);

  // altitude and speed tapes
  const tape = (x, label, value, unit, color) => {
    panel(ctx, x, h * 0.3, 118, 150);
    ctx.fillStyle = '#9fc6dd'; ctx.font = 'bold 14px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(label, x + 59, h * 0.3 + 24);
    ctx.fillStyle = color; ctx.font = 'bold 34px Verdana';
    ctx.fillText(String(Math.round(value)), x + 59, h * 0.3 + 66);
    ctx.fillStyle = '#cfe4f0'; ctx.font = 'bold 14px Verdana';
    ctx.fillText(unit, x + 59, h * 0.3 + 96);
    for (const i of [1]) {
      ctx.fillStyle = 'rgba(190,225,245,0.55)'; ctx.font = '13px Verdana';
      ctx.fillText(String(Math.round(value + i * (label === 'ALTITUDE' ? 50 : 40))), x + 59, h * 0.3 + 66 + i * 44);
    }
  };
  tape(22, 'ALTITUDE', Math.max(0, plane.y), 'metres', '#54e0a0');
  tape(w - 140, 'SPEED', plane.speed * 3.6, 'km/h', '#ffd23c');

  // artificial horizon (the cockpit panel carries its own instruments)
  if (!game.cockpit) {
  const hx = 82, hy = h - 104;
  panel(ctx, hx - 58, hy - 58, 116, 116);
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, 48, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 90;
  ctx.fillStyle = '#3f8fc9'; ctx.fillRect(-70, -70 + pitchPx, 140, 70);
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(-70, pitchPx, 140, 70);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-70, pitchPx); ctx.lineTo(70, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 7);
  ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 34, hy); ctx.stroke();

  // throttle fuel hull bars
  const bars = [
    ['THROTTLE', plane.throttle, '#ff8a3c'],
    ['FUEL', game.fuel / game.fuelMax, game.fuel < 22 ? '#ff5040' : '#54c8e0'],
    ['HULL', game.hull / 100, game.hull < 35 ? '#ff5040' : '#54e0a0'],
  ];
  panel(ctx, 170, h - 108, 240, 92);
  bars.forEach(([label, frac, color], i) => {
    const y = h - 86 + i * 27;
    ctx.fillStyle = '#cfe4f0'; ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'left';
    ctx.fillText(label, 186, y);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(262, y - 7, 128, 14, 7); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(262, y - 7, Math.max(4, 128 * Math.max(0, Math.min(1, frac))), 14, 7); ctx.fill();
  });

  }
  // score block
  panel(ctx, 22, 14, 252, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px Verdana';
  ctx.fillText(`SCORE ${game.score}`, 40, 42);
  ctx.font = 'bold 16px Verdana'; ctx.fillStyle = '#ffd23c';
  const gates = game.rings.filter((r) => r.done).length;
  ctx.fillText(`GATES ${gates} / ${game.rings.length}`, 40, 72);
  ctx.fillStyle = '#cfe4f0';
  ctx.fillText(`TIME ${fmtTime(game.time)}   PAR ${fmtTime(game.mode.par)}`, 40, 98);

  // next objective
  panel(ctx, w - 322, 14, 300, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px Verdana';
  const next = game.rings[game.nextIndex];
  if (next) {
    const dist = Math.round(Math.hypot(next.x - plane.x, next.y - plane.y, next.z - plane.z));
    ctx.fillText(`NEXT GATE ${game.nextIndex + 1}`, w - 304, 42);
    ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 16px Verdana';
    ctx.fillText(`${dist} m   ALT ${next.y} m`, w - 304, 72);
    ctx.fillStyle = '#cfe4f0';
    ctx.fillText('Fly through the gold ring', w - 304, 98);
  } else {
    const dist = Math.round(Math.hypot(RUNWAY.x - plane.x, RUNWAY.z - plane.z));
    ctx.fillText(game.state === 'won' ? 'FLIGHT COMPLETE' : 'LAND ON RUNWAY 36', w - 304, 42);
    ctx.fillStyle = '#54e0a0'; ctx.font = 'bold 16px Verdana';
    ctx.fillText(game.state === 'won' ? 'Runway 36, Aurelia field' : `${dist} m ahead`, w - 304, 72);
    ctx.fillStyle = '#cfe4f0';
    ctx.fillText(game.state === 'won' ? 'All gates clear' : game.gear ? 'Gear down, flare gently' : 'Press G for landing gear', w - 304, 98);
  }

  drawMinimap(ctx, w, h, game);
  if (game.message && game.messageUntil > game.time) {
    ctx.font = 'bold 34px Verdana'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,24,38,0.55)';
    const tw = ctx.measureText(game.message).width + 56;
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, 104, tw, 56, 16); ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(game.message, w / 2, 133);
  }
  if (game.stall) {
    ctx.font = 'bold 30px Verdana'; ctx.textAlign = 'center';
    ctx.fillStyle = Math.floor(game.time * 3) % 2 ? '#ff5040' : '#ffd23c';
    ctx.fillText('STALL  NOSE DOWN  ADD POWER', w / 2, 196);
  }
}

function drawMinimap(ctx, w, h, game) {
  const x = w - 196, y = h - 196, size = 174;
  panel(ctx, x - 8, y - 8, size + 16, size + 16, 0.62);
  const mapX = (wx) => x + ((wx + 2200) / 4400) * size;
  const mapY = (wz) => y + size - ((wz + 500) / 10200) * size;
  ctx.fillStyle = '#1b6f9e'; ctx.fillRect(x, y, size * 0.28, size);
  ctx.fillStyle = '#6f9a58'; ctx.fillRect(x + size * 0.28, y, size * 0.44, size);
  ctx.fillStyle = '#7d8a93'; ctx.fillRect(x + size * 0.72, y, size * 0.28, size);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mapX(RUNWAY.x) - 3, mapY(RUNWAY.z) - 12, 6, 24);
  game.rings.forEach((ring, i) => {
    ctx.strokeStyle = ring.done ? '#54e0a0' : i === game.nextIndex ? '#ffd23c' : '#8fd8f2';
    ctx.lineWidth = i === game.nextIndex ? 3.4 : 2;
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), 6, 0, Math.PI * 2); ctx.stroke();
  });
  const px = mapX(game.plane.x), py = mapY(game.plane.z);
  ctx.save();
  ctx.translate(px, py); ctx.rotate(game.plane.heading);
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'left';
  ctx.fillText('AURELIA VALLEY', x + 4, y + 14);
}

export function drawMenu(ctx, w, h, game) {
  ctx.fillStyle = 'rgba(6,20,34,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px Verdana';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18;
  ctx.fillText('AURELIA RING RUN', w / 2, 108);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 21px Verdana'; ctx.fillStyle = '#ffe9a3';
  ctx.fillText('Thread the gold gates over the valley, then land on runway 36', w / 2, 158);
  MODES.forEach((mode, i) => {
    const x = w / 2 - 468 + i * 322, y = 212;
    const selected = game.modeIndex === i;
    panel(ctx, x, y, 300, 128, selected ? 0.82 : 0.58);
    if (selected) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.roundRect(x, y, 300, 128, 12); ctx.stroke(); }
    ctx.fillStyle = selected ? '#ffd23c' : '#ffffff';
    ctx.font = 'bold 24px Verdana';
    ctx.fillText(`${i + 1}  ${mode.name}`, x + 150, y + 36);
    ctx.fillStyle = '#d7ecf7'; ctx.font = '16px Verdana';
    const words = mode.desc.split(' ');
    let line = '', ly = y + 72;
    for (const word of words) {
      if ((line + word).length > 27) { ctx.fillText(line.trim(), x + 150, ly); ly += 24; line = ''; }
      line += word + ' ';
    }
    ctx.fillText(line.trim(), x + 150, ly);
  });
  panel(ctx, w / 2 - 468, 372, 936, 196, 0.66);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px Verdana';
  ctx.fillText('HOW TO FLY', w / 2, 402);
  ctx.font = '17px Verdana'; ctx.fillStyle = '#d7ecf7';
  const lines = [
    'W S or mouse up down: pitch        A D or mouse left right: bank and turn',
    'SHIFT / CTRL: throttle up and down        SPACE: afterburner (burns fuel)',
    'G: landing gear        C: chase or cockpit view        P: pause        M: mute',
    'Watch fuel, hull and stall speed. Slow and level over the runway to land.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, 440 + i * 32));
  const pulse = 0.75 + Math.sin(game.menuTime * 4) * 0.25;
  ctx.fillStyle = `rgba(255,210,60,${pulse})`;
  ctx.font = 'bold 30px Verdana';
  ctx.fillText('PRESS ENTER OR CLICK TO TAKE OFF', w / 2, 622);
}

export function drawEnd(ctx, w, h, game) {
  ctx.fillStyle = 'rgba(6,20,34,0.52)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const won = game.state === 'won';
  ctx.fillStyle = won ? '#54e0a0' : '#ff7a5c';
  ctx.font = 'bold 66px Verdana';
  ctx.fillText(won ? 'TOUCHDOWN' : 'FLIGHT OVER', w / 2, 170);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Verdana';
  ctx.fillText(game.endReason, w / 2, 232);
  panel(ctx, w / 2 - 300, 282, 600, 230, 0.72);
  ctx.font = 'bold 22px Verdana'; ctx.fillStyle = '#ffe9a3';
  const gates = game.rings.filter((r) => r.done).length;
  const rows = [
    `SCORE   ${game.score}`,
    `GATES   ${gates} / ${game.rings.length}`,
    `TIME    ${fmtTime(game.time)}  (par ${fmtTime(game.mode.par)})`,
    `FUEL LEFT   ${Math.max(0, Math.round(game.fuel))}   HULL   ${Math.max(0, Math.round(game.hull))}`,
    won ? `LANDING GRADE   ${game.grade}` : 'The Kestrel will fly again',
  ];
  rows.forEach((row, i) => ctx.fillText(row, w / 2, 326 + i * 40));
  ctx.fillStyle = '#ffd23c'; ctx.font = 'bold 28px Verdana';
  ctx.fillText('PRESS R OR ENTER TO FLY AGAIN', w / 2, 586);
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,20,34,0.5)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px Verdana';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', w / 2, h / 2 - 30);
  ctx.font = 'bold 21px Verdana'; ctx.fillStyle = '#ffe9a3';
  ctx.fillText('Press P to resume, R to restart', w / 2, h / 2 + 34);
}
