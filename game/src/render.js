// Everything the eye sees, drawn on one canvas in the fixed 1280x720 logical
// space: dusk sky and floodlights, the striped pitch with marked areas, two
// goals with nets, pink cats vs blue-grey dogs, a ball with a glow trail and a
// shadow that shrinks as a shot rises, a big scoreboard with the clock, a
// reacting crowd and the little ghost on the touchline with its sign.
import { FIELD, GOAL, PALETTE, PHASE, PITCH, TEAMS } from './config.js';
import { bestPlayer, controlledPlayer } from './world.js';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world, now, top) {
  const y0 = top ? 88 : 668;
  const rows = top ? 2 : 1;
  for (let row = 0; row < rows; row += 1) {
    for (let i = 0; i < 46; i += 1) {
      const x = 30 + i * 27 + (row % 2) * 12;
      const jump = Math.sin(now * 9 + i * 1.7 + row) * 5 * world.crowd;
      const y = y0 + row * 11 + jump;
      const colours = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'];
      ctx.fillStyle = colours[(i + row * 3) % colours.length];
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (i % 6 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 1, y - 13, 2, 9);
        ctx.fillStyle = colours[(i + 1) % colours.length];
        ctx.beginPath();
        ctx.moveTo(x + 1, y - 13);
        ctx.lineTo(x + 11, y - 10);
        ctx.lineTo(x + 1, y - 7);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    ctx.fillRect(x + (width / 10) * i, y, width / 10, height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + width - 150;
    ctx.strokeRect(bx, y + 130, 150, height - 260);
    const sx = side === 0 ? x : x + width - 60;
    ctx.strokeRect(sx, y + 200, 60, height - 400);
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 150 : x + width - 150, y + height / 2, 58, side === 0 ? -Math.PI / 2 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
  }
  for (const [cx, cy] of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const { x, y, width, height } = PITCH;
  const gx = side === 0 ? x - GOAL.depth : x + width;
  const top = GOAL.mouthTop;
  const bottom = GOAL.mouthBottom;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(gx, top, GOAL.depth, bottom - top);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let gy = top + 15; gy < bottom; gy += 15) {
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + GOAL.depth, gy); ctx.stroke();
  }
  for (let i = 1; i < 3; i += 1) {
    ctx.beginPath(); ctx.moveTo(gx + (GOAL.depth / 3) * i, top); ctx.lineTo(gx + (GOAL.depth / 3) * i, bottom); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, top); ctx.lineTo(side === 0 ? x : x + width, top);
  ctx.moveTo(gx, bottom); ctx.lineTo(side === 0 ? x : x + width, bottom);
  ctx.moveTo(gx, top); ctx.lineTo(gx, bottom);
  ctx.stroke();
}

function drawPlayer(ctx, p, isControlled, now) {
  const team = TEAMS[p.team];
  const bob = Math.sin(now * 6 + p.index * 2) * (Math.hypot(p.vx, p.vy) > 40 ? 2 : 0.6);
  const x = p.x;
  const y = p.y + bob * 0.3;
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x, y - 38);
    ctx.lineTo(x - 7, y - 48);
    ctx.lineTo(x + 7, y - 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (p.team === 'cats') {
    ctx.fillStyle = team.colour;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * 12, y - 10);
      ctx.lineTo(x + s * 16, y - 24);
      ctx.lineTo(x + s * 4, y - 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ff5d8f';
    ctx.fillRect(x - 13, y - 16, 26, 5);
  } else {
    ctx.fillStyle = team.dark;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + s * 15, y - 6, 5, 9, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = ['#ffcf3f', '#06d6a0', '#f78c6b', '#c77dff', '#ffffff'][p.index];
    ctx.fillRect(x - 16, y + 8, 7, 5);
  }
  ctx.fillStyle = '#26221f';
  ctx.beginPath();
  ctx.arc(x - 6 + p.faceX * 2, y - 2, 2.2, 0, Math.PI * 2);
  ctx.arc(x + 6 + p.faceX * 2, y - 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,120,160,0.85)';
  ctx.beginPath();
  ctx.arc(x - 11, y + 4, 3, 0, Math.PI * 2);
  ctx.arc(x + 11, y + 4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.index + 1), x, y + 26);
  if (isControlled && p.stamina < 99) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x - 18, y + 30, 36, 5, 2);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#7CFC9A' : '#ffcf3f';
    roundRect(ctx, x - 18, y + 30, 36 * (p.stamina / 100), 5, 2);
    ctx.fill();
  }
}

function drawBall(ctx, world, now) {
  const b = world.ball;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < b.trail.length; i += 1) {
    const t = b.trail[i];
    if (i === 0) ctx.moveTo(t.x, t.y);
    else ctx.lineTo(t.x, t.y);
  }
  ctx.stroke();
  const groundY = b.y;
  const lift = b.z || 0;
  const shadowScale = Math.max(0.4, 1 - lift / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, groundY + 12, 12 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = groundY - lift;
  const glow = 0.5 + 0.5 * Math.sin(now * 6);
  ctx.fillStyle = `rgba(255,240,170,${0.25 + glow * 0.2})`;
  ctx.beginPath();
  ctx.arc(b.x, by, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#26221f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#26221f';
  ctx.beginPath();
  ctx.arc(b.x, by, 3.5, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + now * 0.6;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 7.5, by + Math.sin(a) * 7.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(0, 0, FIELD.width, 84);
  ctx.fillStyle = PALETTE.floodlight;
  ctx.fillRect(0, 84, FIELD.width, 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.boardText;
  ctx.font = 'bold 26px ' + 'system-ui, sans-serif';
  ctx.fillText('糯米糍杯', 24, 38);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('NUOMICI CUP · 5v5 · 先到 3 球', 24, 64);
  const cx = FIELD.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9ec7';
  roundRect(ctx, cx - 300, 10, 600, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#171226';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.cats.name} ${world.score.cats}  -  ${world.score.dogs} ${TEAMS.dogs.name}`, cx, 42);
  ctx.font = 'bold 20px system-ui, sans-serif';
  const clock = world.phase === PHASE.RESULT ? '终场' : fmtClock(world.clock);
  ctx.fillText(`⏱ ${clock}`, cx, 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.boardText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`射门  猫 ${world.shots.cats} · 狗 ${world.shots.dogs}`, FIELD.width - 24, 38);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(world.phase === PHASE.PLAY ? 'WASD 移动 · X 传球 · Z 射门 · Shift 冲刺' : '按 R 再踢一场 · M 静音', FIELD.width - 24, 64);
}

function drawGhost(ctx, world, now) {
  const x = 1085;
  const y = 690 + Math.sin(now * 2) * 3;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x, y - 14, 13, Math.PI, 0);
  ctx.lineTo(x + 13, y + 6);
  ctx.lineTo(x + 6, y + 1);
  ctx.lineTo(x, y + 6);
  ctx.lineTo(x - 6, y + 1);
  ctx.lineTo(x - 13, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#26221f';
  ctx.beginPath();
  ctx.arc(x - 5, y - 16, 2, 0, Math.PI * 2);
  ctx.arc(x + 5, y - 16, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 6);
  ctx.lineTo(x + 26, y - 26);
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(x + 14, y - 44, 62, 20);
  ctx.strokeStyle = '#8a6d3b';
  ctx.strokeRect(x + 14, y - 44, 62, 20);
  ctx.fillStyle = '#8a4b2a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('糯米糍加油', x + 18, y - 30);
}

function drawOverlay(ctx, world, now) {
  ctx.textAlign = 'center';
  if (world.phase === PHASE.KICKOFF) {
    ctx.fillStyle = 'rgba(23,18,38,0.55)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('糯米糍杯 · 开球！', FIELD.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('粉白猫队 vs 蓝灰狗队 —— 两分钟，先到 3 球', FIELD.width / 2, 295);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / 方向键移动 · X 传球 · Z 射门 · Shift 冲刺 · 鼠标点击也可指挥', FIELD.width / 2, 330);
  } else if (world.phase === PHASE.GOAL) {
    ctx.fillStyle = 'rgba(23,18,38,0.35)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 72px system-ui, sans-serif';
    const name = TEAMS[world.goalTeam].name;
    ctx.fillText(`GOAL! ${name}进球！`, FIELD.width / 2, 330);
    if (world.lastScorer) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(`${world.lastScorer.name} 打进本场第 ${world.lastScorer.goals} 球`, FIELD.width / 2, 375);
    }
    for (const c of world.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.spin);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
  } else if (world.phase === PHASE.FULL_TIME) {
    ctx.fillStyle = 'rgba(23,18,38,0.6)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('终场哨响！', FIELD.width / 2, 350);
  } else if (world.phase === PHASE.RESULT) {
    ctx.fillStyle = 'rgba(23,18,38,0.72)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, FIELD.width / 2 - 320, 180, 640, 340, 18);
    ctx.fill();
    ctx.fillStyle = '#171226';
    ctx.font = 'bold 40px system-ui, sans-serif';
    const title = world.winner ? `${TEAMS[world.winner].name}队赢了！` : '平局！加时再战？';
    ctx.fillText(title, FIELD.width / 2, 245);
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(`${world.score.cats}  -  ${world.score.dogs}`, FIELD.width / 2, 320);
    const best = bestPlayer(world);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`射门  猫 ${world.shots.cats} · 狗 ${world.shots.dogs}`, FIELD.width / 2, 365);
    if (best) ctx.fillText(`最佳球员：${best.name}（${TEAMS[best.team].name}队，${best.goals} 球 ${best.assists} 助攻）`, FIELD.width / 2, 405);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#7a6a8a';
    ctx.fillText('按 R 再踢一场', FIELD.width / 2, 465);
  }
  if (world.paused) {
    ctx.fillStyle = 'rgba(23,18,38,0.6)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('暂停', FIELD.width / 2, 350);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('按 P 继续', FIELD.width / 2, 390);
  }
}

export function render(ctx, world, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, '#7a4a7d');
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const [lx, ly] of [[180, 40], [1100, 40]]) {
    const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 120);
    glow.addColorStop(0, 'rgba(255,217,138,0.9)');
    glow.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 120, ly - 120, 240, 240);
    ctx.fillStyle = PALETTE.floodlight;
    ctx.beginPath();
    ctx.arc(lx, ly, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  drawCrowd(ctx, world, now, true);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  const controlled = world.phase === PHASE.PLAY ? controlledPlayer(world) : null;
  const ordered = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, p === controlled, now);
  drawBall(ctx, world, now);
  drawCrowd(ctx, world, now, false);
  drawGhost(ctx, world, now);
  drawScoreboard(ctx, world);
  drawOverlay(ctx, world, now);
}
