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

/** Cute fake-sponsor boards along the bottom edge of the pitch, drawn under
 * the players so nobody is ever hidden behind one. */
function drawBoards(ctx) {
  const sponsors = ['NUOMICI COLA', 'CATNIP ENERGY', 'MOCHI SPORTS', 'WOOF PAWS CLUB', 'PINK PAWS', 'NUOMICI CUP'];
  const colours = ['#ffd166', '#ff9ec7', '#7dd8ff', '#a8e6a1', '#ffb3d9', '#ffe9a8'];
  const y = PITCH.y + PITCH.height - 18;
  const h = 18;
  const w = PITCH.width / sponsors.length;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  sponsors.forEach((name, i) => {
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(PITCH.x + w * i + 1, y, w - 2, h);
    ctx.fillStyle = '#171226';
    ctx.fillText(name, PITCH.x + w * i + w / 2, y + 13);
  });
  ctx.textAlign = 'left';
}

/** Mini pitch radar, bottom-left corner, drawn under the players. Pink dots
 * are cats, blue dots are dogs, yellow is the ball, white ring is the player
 * you control. */
function drawMinimap(ctx, world) {
  const x = PITCH.x + 8;
  const y = PITCH.y + PITCH.height - 116;
  const w = 140;
  const h = 92;
  ctx.fillStyle = 'rgba(23,18,38,0.72)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#4da34d';
  ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 6);
  ctx.lineTo(x + w / 2, y + h - 6);
  ctx.stroke();
  const sx = (w - 12) / PITCH.width;
  const sy = (h - 12) / PITCH.height;
  const px = (v) => x + 6 + (v - PITCH.x) * sx;
  const py = (v) => y + 6 + (v - PITCH.y) * sy;
  for (const p of world.players) {
    ctx.fillStyle = p.team === 'cats' ? '#ff9ec7' : '#7dd8ff';
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const controlled = world.phase === PHASE.PLAY ? controlledPlayer(world) : null;
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px(controlled.x), py(controlled.y), 5.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.arc(px(world.ball.x), py(world.ball.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.fillText(String(p.number), x, y + 26);
  if (isControlled && p.stamina < 99) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x - 18, y + 30, 36, 5, 2);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#7CFC9A' : '#ffcf3f';
    roundRect(ctx, x - 18, y + 30, 36 * (p.stamina / 100), 5, 2);
    ctx.fill();
  }
}

/** A small name tag over the ball carrier, so the screenshot reader knows who
 * has it: "MIMI #9", not an anonymous pink dot. */
function drawCarrierTag(ctx, world) {
  if (world.phase === PHASE.RESULT) return;
  const b = world.ball;
  // Tag the carrier — and, while a pass is in flight, the player the ball is
  // travelling to and the player it came from, so a pass reads as a
  // two-player move. On a shot only the shooter is tagged, so the goal
  // moment keeps its focus on the scorer.
  const tags = [];
  if (b.owner) tags.push(b.owner);
  else if (b.passTo) {
    tags.push(b.passTo);
    if (b.lastPasser && b.lastPasser !== b.passTo) tags.push(b.lastPasser);
  } else if (b.shotBy && (Math.abs(b.vx) + Math.abs(b.vy)) > 200) tags.push(b.shotBy);
  for (const carrier of tags) {
    const label = `${carrier.name} #${carrier.number}`;
    ctx.font = 'bold 13px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 16;
    const x = carrier.x - w / 2;
    const y = carrier.y - 62;
    ctx.fillStyle = 'rgba(23,18,38,0.85)';
    roundRect(ctx, x, y, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, carrier.x, y + 16);
  }
  ctx.textAlign = 'left';
}

function drawBall(ctx, world, now) {
  const b = world.ball;
  const speed = Math.hypot(b.vx, b.vy);
  const inFlight = !b.owner && speed > 200;
  // A pass in flight gets a dashed line to its receiver; a shot gets a thick
  // yellow trajectory with an arrowhead, so the frame reads as motion.
  if (inFlight && b.passTo) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - (b.z || 0));
    ctx.lineTo(b.passTo.x, b.passTo.y);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = inFlight ? 'rgba(255,210,63,0.95)' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = inFlight ? 5 : 3;
  ctx.beginPath();
  for (let i = 0; i < b.trail.length; i += 1) {
    const t = b.trail[i];
    if (i === 0) ctx.moveTo(t.x, t.y);
    else ctx.lineTo(t.x, t.y);
  }
  ctx.stroke();
  if (inFlight) {
    const a = Math.atan2(b.vy, b.vx);
    const tipX = b.x;
    const tipY = b.y - (b.z || 0);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(tipX + Math.cos(a) * 16, tipY + Math.sin(a) * 16);
    ctx.lineTo(tipX + Math.cos(a + 2.6) * 13, tipY + Math.sin(a + 2.6) * 13);
    ctx.lineTo(tipX + Math.cos(a - 2.6) * 13, tipY + Math.sin(a - 2.6) * 13);
    ctx.closePath();
    ctx.fill();
  }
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
  ctx.fillText('NUOMICI CUP', 24, 38);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('NUOMICI CUP · 5v5 · FIRST TO 3', 24, 64);
  const cx = FIELD.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9ec7';
  roundRect(ctx, cx - 300, 10, 600, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#171226';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.cats.name} ${world.score.cats}  -  ${world.score.dogs} ${TEAMS.dogs.name}`, cx, 42);
  ctx.font = 'bold 20px system-ui, sans-serif';
  const clock = world.phase === PHASE.RESULT ? 'FULL TIME' : fmtClock(world.clock);
  ctx.fillText(`⏱ ${clock}`, cx, 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.boardText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`SHOTS · CATS ${world.shots.cats} · DOGS ${world.shots.dogs}`, FIELD.width - 24, 38);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(world.phase === PHASE.PLAY ? 'WASD move · X pass · Z shoot · Shift sprint' : 'Press R for rematch · M mute', FIELD.width - 24, 64);
}

function drawGhost(ctx, world, now) {
  const x = 1085;
  const y = 676 + Math.sin(now * 2) * 3;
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
  ctx.fillRect(x - 6, y - 44, 96, 20);
  ctx.strokeStyle = '#8a6d3b';
  ctx.strokeRect(x - 6, y - 44, 96, 20);
  ctx.fillStyle = '#8a4b2a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GO NUOMICI!', x - 2, y - 30);
}

/** One line of English commentary along the bottom of the frame, the way the
 * top samples do it: the staged scenes set world.commentary; live play derives
 * one from who has the ball. */
function commentaryLine(world) {
  if (world.commentary) return world.commentary;
  const b = world.ball;
  if (world.phase === PHASE.RESULT) {
    const w = world.winner ? TEAMS[world.winner].name : null;
    return w
      ? `${w} win the Semi-Final ${world.score.cats}-${world.score.dogs} — Next: FINAL`
      : `A ${world.score.cats}-${world.score.dogs} draw — the Cup goes to a replay!`;
  }
  if (world.phase === PHASE.GOAL && world.lastScorer) {
    const s = world.lastScorer;
    const assist = world.lastAssister ? ` (assist ${world.lastAssister.name} #${world.lastAssister.number})` : '';
    return `GOAL! ${s.name} #${s.number}${assist} — ${TEAMS[s.team].name} lead ${world.score.cats}-${world.score.dogs}!`;
  }
  if (!b.owner && Math.hypot(b.vx, b.vy) > 300 && world.lastShot) {
    return `Shot! ${world.lastShot.by.name} #${world.lastShot.by.number} lets fly — ${world.lastShot.kmh} km/h!`;
  }
  if (b.owner) return `${b.owner.name} #${b.owner.number} on the ball — the Cup is on the line!`;
  return 'Nuomici Cup Semi-Final — first to 3 takes the Cup!';
}

function drawCommentary(ctx, world) {
  ctx.fillStyle = 'rgba(23,18,38,0.82)';
  ctx.fillRect(0, 692, FIELD.width, 28);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(commentaryLine(world), FIELD.width / 2, 712);
  // Real match numbers tucked into the bar's sides, so every frame reads as
  // a match in progress without crowding the pitch.
  ctx.fillStyle = '#b8a8cc';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`PASSES ${world.passes.cats} - ${world.passes.dogs} · SHOTS ${world.shots.cats} - ${world.shots.dogs}`, 24, 712);
  ctx.textAlign = 'right';
  ctx.fillText(`SAVES ${world.saves.cats} - ${world.saves.dogs}`, FIELD.width - 24, 712);
  ctx.textAlign = 'left';
}

/** A big mechanism title card, top-left under the scoreboard (staged play
 * scene only): "THROUGH BALL!" plus one line of how it works. */
function drawTitleCard(ctx, world) {
  const card = world.titleCard;
  if (!card) return;
  ctx.fillStyle = 'rgba(23,18,38,0.88)';
  roundRect(ctx, 24, 100, 430, 96, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(card.title, 44, 146);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(card.sub, 44, 178);
}

/** The cover's poster card (staged cover scene only): the cup name, the arcade
 * format as a selling point, and three mode buttons — the mechanism and the
 * volume, welded onto the first frame. */
function drawPosterCard(ctx, world) {
  if (!world.posterCard) return;
  ctx.fillStyle = 'rgba(23,18,38,0.88)';
  roundRect(ctx, 24, 100, 400, 126, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.banner;
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NUOMICI CUP', 44, 136);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('5v5 ARCADE FOOTBALL · FIRST TO 3', 44, 164);
  ctx.font = '14px system-ui, sans-serif';
  const modes = ['QUICK MATCH', 'SEMI-FINAL', 'FINAL'];
  let mx = 44;
  for (const mode of modes) {
    const w = ctx.measureText(mode).width + 20;
    ctx.fillStyle = mode === 'SEMI-FINAL' ? '#ff9ec7' : 'rgba(255,255,255,0.16)';
    roundRect(ctx, mx, 184, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = mode === 'SEMI-FINAL' ? '#171226' : '#ffffff';
    ctx.fillText(mode, mx + 10, 204);
    mx += w + 10;
  }
}

function drawOverlay(ctx, world, now) {
  ctx.textAlign = 'center';
  if (world.phase === PHASE.KICKOFF) {
    ctx.fillStyle = 'rgba(23,18,38,0.55)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('NUOMICI CUP · KICKOFF!', FIELD.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Pink cats vs blue-grey dogs — two minutes, first to 3', FIELD.width / 2, 295);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / arrows to move · X pass · Z shoot · Shift sprint · click to command', FIELD.width / 2, 330);
  } else if (world.phase === PHASE.GOAL) {
    ctx.fillStyle = 'rgba(23,18,38,0.35)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    // Confetti first, then the text on top, so no letter gets covered.
    for (const c of world.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.spin);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 72px system-ui, sans-serif';
    const scorer = world.lastScorer;
    ctx.fillText(`GOAL! ${scorer ? `${scorer.name} #${scorer.number}!` : ''}`, FIELD.width / 2, 330);
    if (scorer) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px system-ui, sans-serif';
      const assist = world.lastAssister ? ` (assist ${world.lastAssister.name} #${world.lastAssister.number})` : '';
      const when = `${Math.floor(world.lastGoalElapsed)}s`;
      ctx.fillText(`${scorer.name} #${scorer.number} ${when}${assist}`, FIELD.width / 2, 375);
      if (world.lastShot && world.lastShot.by === scorer) {
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.fillStyle = PALETTE.banner;
        ctx.fillText(`${world.lastShot.kmh} km/h`, FIELD.width / 2, 410);
      }
    }
  } else if (world.phase === PHASE.FULL_TIME) {
    ctx.fillStyle = 'rgba(23,18,38,0.6)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('FULL TIME!', FIELD.width / 2, 350);
  } else if (world.phase === PHASE.RESULT) {
    ctx.fillStyle = 'rgba(23,18,38,0.72)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    drawResultCard(ctx, world);
  }
  if (world.paused) {
    ctx.fillStyle = 'rgba(23,18,38,0.6)';
    ctx.fillRect(0, 84, FIELD.width, 632);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 350);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P to continue', FIELD.width / 2, 390);
  }
}

/** The result card, rebuilt as a real stats table plus a shot map and the cup
 * framing: every number is a stat the match actually tracked (shots, on target
 * = goals + saves, passes), never invented. */
function drawResultCard(ctx, world) {
  const cardX = 280;
  const cardY = 118;
  const cardW = 720;
  const cardH = 540;
  const cx = cardX + cardW / 2;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, cardX, cardY, cardW, cardH, 18);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#171226';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('NUOMICI CUP · SEMI-FINAL', cx, cardY + 34);
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${world.score.cats}  -  ${world.score.dogs}`, cx, cardY + 96);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#7a6a8a';
  ctx.fillText(`${TEAMS.cats.full} vs ${TEAMS.dogs.full}`, cx, cardY + 126);
  ctx.fillStyle = world.winner ? '#e56aa5' : '#7a6a8a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(world.winner ? `${TEAMS[world.winner].name.toUpperCase()} WIN!` : 'DRAW!', cx, cardY + 160);
  // Stats table, left half: every row is a real tracked number.
  const onTarget = (team) => world.score[team] + world.saves[team];
  const possTotal = world.possession.cats + world.possession.dogs;
  const possPct = (team) => possTotal > 0 ? Math.round((world.possession[team] / possTotal) * 100) : 50;
  const rows = [
    ['SHOTS', world.shots.cats, world.shots.dogs],
    ['ON TARGET', onTarget('cats'), onTarget('dogs')],
    ['PASSES', world.passes.cats, world.passes.dogs],
    ['SAVES', world.saves.cats, world.saves.dogs],
    ['POSSESSION', `${possPct('cats')}%`, `${possPct('dogs')}%`],
  ];
  const tx = cardX + 40;
  const tableTop = cardY + 190;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  rows.forEach(([label, a, b], i) => {
    const y = tableTop + i * 32;
    ctx.fillStyle = '#7a6a8a';
    ctx.fillText(label, tx, y);
    ctx.fillStyle = '#171226';
    ctx.textAlign = 'right';
    ctx.fillText(`${a}  -  ${b}`, tx + 210, y);
    ctx.textAlign = 'left';
  });
  const best = bestPlayer(world);
  if (best) {
    ctx.fillStyle = '#171226';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`PLAYER OF THE MATCH`, tx, tableTop + 5 * 32 + 14);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#e56aa5';
    const g = `${best.goals} goal${best.goals === 1 ? '' : 's'}`;
    const a = `${best.assists} assist${best.assists === 1 ? '' : 's'}`;
    ctx.fillText(`${best.name} #${best.number} · ${g} ${a}`, tx, tableTop + 5 * 32 + 40);
  }
  // Shot map, right half: where each shot was taken from, gold ring = goal.
  const mapX = cardX + 400;
  const mapY = tableTop - 14;
  const mapW = 260;
  const mapH = 150;
  ctx.fillStyle = '#4da34d';
  roundRect(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mapX, mapY, mapW, mapH);
  ctx.beginPath();
  ctx.moveTo(mapX + mapW / 2, mapY);
  ctx.lineTo(mapX + mapW / 2, mapY + mapH);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mapX + mapW / 2, mapY + mapH / 2, 16, 0, Math.PI * 2);
  ctx.stroke();
  for (const s of world.shotSpots) {
    const sx = mapX + ((s.x - PITCH.x) / PITCH.width) * mapW;
    const sy = mapY + ((s.y - PITCH.y) / PITCH.height) * mapH;
    ctx.fillStyle = s.team === 'cats' ? '#ff9ec7' : '#7fa8d9';
    ctx.beginPath();
    ctx.arc(sx, sy, s.scored ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (s.scored) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#7a6a8a';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT MAP · gold ring = goal', mapX + mapW / 2, mapY + mapH + 20);
  // Goal scorers, from the real goal events of this match, so the card tells
  // the whole game, not just the final score.
  if (world.goalEvents && world.goalEvents.length > 0) {
    const list = world.goalEvents.map((g) => `${g.name} #${g.number} ${g.at}s`).join('  ·  ');
    ctx.fillStyle = '#7a6a8a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('GOAL SCORERS', cx, cardY + cardH - 96);
    ctx.fillStyle = '#171226';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(list, cx, cardY + cardH - 72);
  }
  // Cup framing, bottom of the card.
  ctx.fillStyle = '#171226';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('NEXT: FINAL', cx, cardY + cardH - 44);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#7a6a8a';
  ctx.fillText('Press R for rematch', cx, cardY + cardH - 18);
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
  drawBoards(ctx);
  drawMinimap(ctx, world);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  const controlled = world.phase === PHASE.PLAY ? controlledPlayer(world) : null;
  const ordered = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, p === controlled, now);
  drawCarrierTag(ctx, world);
  drawBall(ctx, world, now);
  drawCrowd(ctx, world, now, false);
  drawGhost(ctx, world, now);
  drawScoreboard(ctx, world);
  drawTitleCard(ctx, world);
  drawPosterCard(ctx, world);
  drawOverlay(ctx, world, now);
  drawCommentary(ctx, world);
}
