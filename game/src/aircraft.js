// The Aurelia Kestrel: chase view airframe and lit cockpit.
function shape(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawChasePlane(ctx, w, h, plane, time) {
  const cx = w / 2 + Math.sin(plane.roll) * 26;
  const cy = h * 0.72 - plane.pitch * 90 + Math.sin(time * 2.1) * 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.72);
  ctx.scale(0.94, 0.6);

  // swept main wings with orange tips and aileron lines
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#27567e'); wingGrad.addColorStop(0.5, '#e8eef2'); wingGrad.addColorStop(1, '#27567e');
  shape(ctx, [[-28, -6], [-252, 52], [-268, 78], [-120, 62], [-34, 34]], wingGrad);
  shape(ctx, [[28, -6], [252, 52], [268, 78], [120, 62], [34, 34]], wingGrad);
  shape(ctx, [[-252, 52], [-268, 78], [-216, 70], [-206, 56]], '#ff7a2f');
  shape(ctx, [[252, 52], [268, 78], [216, 70], [206, 56]], '#ff7a2f');
  ctx.strokeStyle = 'rgba(30,50,70,0.45)'; ctx.lineWidth = 2;
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 90, 30); ctx.lineTo(dir * 215, 62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 60, 6); ctx.lineTo(dir * 170, 44); ctx.stroke();
  }
  // horizontal stabilisers
  shape(ctx, [[-16, 58], [-112, 92], [-118, 106], [-24, 88]], '#dfe7ec');
  shape(ctx, [[16, 58], [112, 92], [118, 106], [24, 88]], '#dfe7ec');
  shape(ctx, [[-112, 92], [-118, 106], [-88, 98]], '#ff7a2f');
  shape(ctx, [[112, 92], [118, 106], [88, 98]], '#ff7a2f');
  // twin tail fins
  for (const dir of [-1, 1]) {
    shape(ctx, [[dir * 46, 66], [dir * 62, -6], [dir * 76, -2], [dir * 68, 70]], '#2c618f');
    shape(ctx, [[dir * 62, -6], [dir * 76, -2], [dir * 73, 26], [dir * 60, 24]], '#ff7a2f');
  }
  // fuselage, spine stripe and canopy
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#9fb4c2'); body.addColorStop(0.38, '#f2f6f8');
  body.addColorStop(0.62, '#d7e2e9'); body.addColorStop(1, '#7e97a8');
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(30, -96, 44, -40, 42, 30);
  ctx.bezierCurveTo(40, 78, 24, 104, 0, 108);
  ctx.bezierCurveTo(-24, 104, -40, 78, -42, 30);
  ctx.bezierCurveTo(-44, -40, -30, -96, 0, -118);
  ctx.fillStyle = body; ctx.fill();
  shape(ctx, [[-7, -104], [7, -104], [10, 92], [-10, 92]], '#ff7a2f');
  const canopy = ctx.createLinearGradient(-24, -92, 24, -30);
  canopy.addColorStop(0, '#bfe9ff'); canopy.addColorStop(0.5, '#2d6f9e'); canopy.addColorStop(1, '#123c5c');
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(22, -84, 27, -52, 20, -28);
  ctx.bezierCurveTo(10, -16, -10, -16, -20, -28);
  ctx.bezierCurveTo(-27, -52, -22, -84, 0, -96);
  ctx.fillStyle = canopy; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-8, -70, 6, 17, 0.35, 0, Math.PI * 2); ctx.fill();
  // engine nozzles and glow scaled by throttle
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#39434c';
    ctx.beginPath(); ctx.ellipse(dir * 19, 96, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    const glow = ctx.createRadialGradient(dir * 19, 100, 1, dir * 19, 112, 30 + plane.throttle * 34);
    glow.addColorStop(0, 'rgba(190,235,255,0.95)');
    glow.addColorStop(0.35, 'rgba(90,180,255,0.55)');
    glow.addColorStop(1, 'rgba(90,180,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(dir * 19, 112, 13, 20 + plane.throttle * 30, 0, 0, Math.PI * 2); ctx.fill();
  }
  // navigation lights and strobe
  const blink = (time % 1) < 0.12;
  ctx.fillStyle = '#ff4040';
  ctx.beginPath(); ctx.arc(-262, 66, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#35e065';
  ctx.beginPath(); ctx.arc(262, 66, 6, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 104, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  return { x: cx, y: cy };
}

function gauge(ctx, x, y, r, label, value, min, max, unit, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#10181f';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5b7183'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(160,220,255,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(na) * r * 0.74, Math.sin(na) * r * 0.74); ctx.stroke();
  ctx.fillStyle = '#e8f4fb';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = `bold ${Math.round(r * 0.3)}px Verdana`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), 0, r * 0.52);
  ctx.font = `${Math.round(r * 0.2)}px Verdana`;
  ctx.fillStyle = '#9fc6dd';
  ctx.fillText(`${label} ${unit}`, 0, r * 0.78);
  ctx.restore();
}

export function drawCockpit(ctx, w, h, plane, state) {
  // nose cone ahead
  const nose = ctx.createLinearGradient(w / 2 - 90, h * 0.62, w / 2 + 90, h);
  nose.addColorStop(0, '#eef3f6'); nose.addColorStop(1, '#8fa9ba');
  shape(ctx, [[w / 2 - 16, h * 0.6], [w / 2 + 16, h * 0.6], [w / 2 + 130, h], [w / 2 - 130, h]], nose);
  shape(ctx, [[w / 2 - 7, h * 0.6], [w / 2 + 7, h * 0.6], [w / 2 + 26, h], [w / 2 - 26, h]], '#ff7a2f');
  // canopy frame pillars and top arch
  ctx.strokeStyle = '#1c2a35'; ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(28, h); ctx.quadraticCurveTo(70, h * 0.34, w * 0.3, 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w - 28, h); ctx.quadraticCurveTo(w - 70, h * 0.34, w * 0.7, 26); ctx.stroke();
  ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(w * 0.3, 26); ctx.quadraticCurveTo(w / 2, -22, w * 0.7, 26); ctx.stroke();
  // instrument panel
  const panel = ctx.createLinearGradient(0, h * 0.72, 0, h);
  panel.addColorStop(0, '#2b3d4b'); panel.addColorStop(1, '#101a22');
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.84);
  ctx.quadraticCurveTo(w * 0.22, h * 0.7, w * 0.5, h * 0.72);
  ctx.quadraticCurveTo(w * 0.78, h * 0.7, w, h * 0.84);
  ctx.lineTo(w, h);
  ctx.closePath(); ctx.fillStyle = panel; ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,235,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  gauge(ctx, w * 0.3, h * 0.885, 66, 'SPEED', plane.speed * 3.6, 0, 720, 'km/h', '#ffd23c');
  gauge(ctx, w * 0.5, h * 0.865, 74, 'ALT', Math.max(0, plane.y), 0, 1200, 'm', '#54e0a0');
  gauge(ctx, w * 0.7, h * 0.885, 66, 'HEADING', headingDeg, 0, 360, 'deg', '#6ecbff');
  // warning lamps and throttle quadrant
  const lamps = [
    ['STALL', state.stall, '#ff5040'], ['FUEL', state.fuel < 22, '#ffb02e'],
    ['GEAR', state.gear, '#54e0a0'], ['GATE', state.gateNear, '#ffd23c'],
  ];
  lamps.forEach(([label, lit, color], i) => {
    const x = w * 0.065 + i * 58, y = h * 0.9;
    ctx.fillStyle = lit ? color : '#26333e';
    ctx.beginPath(); ctx.arc(x, y - 16, 11, 0, Math.PI * 2); ctx.fill();
    if (lit) { ctx.shadowColor = color; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0; }
    ctx.fillStyle = '#cfe4f0'; ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 12);
  });
  ctx.fillStyle = '#0d141b';
  ctx.fillRect(w * 0.855, h * 0.78, 26, 128);
  ctx.fillStyle = '#ff7a2f';
  ctx.fillRect(w * 0.855 - 6, h * 0.78 + (1 - plane.throttle) * 116, 38, 14);
  ctx.fillStyle = '#cfe4f0'; ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('THR', w * 0.855 + 13, h * 0.78 - 10);
  // gunsight style flight path marker
  ctx.strokeStyle = 'rgba(120,255,190,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.46, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 52, h * 0.46); ctx.lineTo(w / 2 - 30, h * 0.46);
  ctx.moveTo(w / 2 + 30, h * 0.46); ctx.lineTo(w / 2 + 52, h * 0.46);
  ctx.moveTo(w / 2, h * 0.46 - 46); ctx.lineTo(w / 2, h * 0.46 - 30);
  ctx.stroke();
}
