// Team AI: who presses, who supports, where the keeper stands, and what a
// ball carrier does (dribble, pass under pressure, shoot in range). The same
// carrier brain drives the cats when a screenshot autopilot plays them, so the
// staged scenes play by the real rules.
import { GOAL, PASS, PITCH, SHOT, TEAMS } from './config.js';
import { ballCarrier, bestPassTarget, passBall, shootBall } from './world.js';

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function dirTo(from, tx, ty) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, dist: len };
}

function ownGoalX(teamKey) {
  return TEAMS[teamKey].attack === 1 ? PITCH.x : PITCH.x + PITCH.width;
}

function attackGoalX(teamKey) {
  return TEAMS[teamKey].attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
}

/** Where a player without the ball should stand, relative to the ball. */
function supportSpot(world, p) {
  const b = world.ball;
  const dir = TEAMS[p.team].attack;
  const gy = PITCH.y + PITCH.height / 2;
  if (p.role === 'GK') {
    const gx = ownGoalX(p.team) + (dir === 1 ? 34 : -34);
    return { x: gx, y: clamp(b.y, GOAL.mouthTop - 30, GOAL.mouthBottom + 30) };
  }
  const spread = p.index % 2 === 0 ? -120 : 120;
  const ahead = p.role === 'FW' ? 260 : p.role === 'MF' ? 130 : -40;
  const x = clamp(b.x + dir * ahead, PITCH.x + 40, PITCH.x + PITCH.width - 40);
  const y = clamp(gy + spread + (b.y - gy) * 0.25, PITCH.y + 50, PITCH.y + PITCH.height - 50);
  if (p.role === 'DF') {
    // Defenders stay goal-side of the ball.
    const gx = ownGoalX(p.team);
    const guardX = gx + (b.x - gx) * 0.45;
    return { x: clamp(guardX, PITCH.x + 40, PITCH.x + PITCH.width - 40), y: clamp(b.y + spread * 0.6, PITCH.y + 50, PITCH.y + PITCH.height - 50) };
  }
  return { x, y };
}

/** The carrier's brain: shoot in range, pass when pressed, else dribble at goal. */
function carrierMove(world, p) {
  const goalX = attackGoalX(p.team);
  const goalY = PITCH.y + PITCH.height / 2;
  const toGoal = dirTo(p, goalX, goalY);
  let pressed = false;
  for (const opp of world.players) {
    if (opp.team !== p.team && Math.hypot(opp.x - p.x, opp.y - p.y) < 55) { pressed = true; break; }
  }
  const out = { x: toGoal.x, y: toGoal.y, sprint: toGoal.dist > 200, pass: false, shoot: false };
  if (toGoal.dist < SHOT.nearGoal) {
    out.shoot = true;
    out.x = 0; out.y = 0;
  } else if (pressed) {
    out.pass = true;
    out.x = 0; out.y = 0;
  }
  return out;
}

/**
 * Decide every non-human player's move this step, and act for AI carriers.
 * Returns a Map of player -> {x, y, sprint}.
 */
export function decideMoves(world, controlled) {
  const moves = new Map();
  const carrier = ballCarrier(world);
  const b = world.ball;

  for (const p of world.players) {
    if (p === controlled) continue;
    if (p === carrier) {
      const brain = carrierMove(world, p);
      if (brain.shoot) { shootBall(world, p); moves.set(p, { x: 0, y: 0, sprint: false }); }
      else if (brain.pass) {
        const target = bestPassTarget(world, p);
        if (target) { world.ball.lastPasser = p; passBall(world, p, target); }
        moves.set(p, { x: 0, y: 0, sprint: false });
      } else {
        moves.set(p, { x: brain.x, y: brain.y, sprint: brain.sprint });
      }
      continue;
    }
    // Loose ball: the nearest player of each team chases it.
    if (!carrier) {
      let nearest = null;
      let nearestD = Infinity;
      for (const mate of world.players) {
        if (mate.team !== p.team || mate === controlled) continue;
        const d = Math.hypot(mate.x - b.x, mate.y - b.y);
        if (d < nearestD) { nearestD = d; nearest = mate; }
      }
      if (nearest === p) {
        const d = dirTo(p, b.x, b.y);
        moves.set(p, { x: d.x, y: d.y, sprint: d.dist > 120 });
        continue;
      }
    }
    // Pressing: the two nearest outfielders of the defending team close down.
    if (carrier && carrier.team !== p.team && p.role !== 'GK') {
      const mates = world.players.filter((q) => q.team === p.team && q.role !== 'GK' && q !== controlled);
      mates.sort((a, c) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(c.x - carrier.x, c.y - carrier.y));
      if (mates[0] === p || mates[1] === p) {
        const d = dirTo(p, carrier.x, carrier.y);
        moves.set(p, { x: d.x, y: d.y, sprint: d.dist > 60 });
        continue;
      }
    }
    // Everyone else: go to their support spot.
    const spot = supportSpot(world, p);
    const d = dirTo(p, spot.x, spot.y);
    moves.set(p, { x: d.dist > 8 ? d.x : 0, y: d.dist > 8 ? d.y : 0, sprint: false });
  }
  return moves;
}

/**
 * The screenshot autopilot's input for the controlled cat: chase the ball when
 * nearest, support otherwise; with the ball, the same carrier brain as the AI.
 */
export function autopilotInput(world, player) {
  const b = world.ball;
  const out = { moveX: 0, moveY: 0, sprint: false, passPressed: false, shootPressed: false };
  if (!player) return out;
  if (b.owner === player) {
    const brain = carrierMove(world, player);
    out.moveX = brain.x;
    out.moveY = brain.y;
    out.sprint = brain.sprint;
    out.passPressed = brain.pass;
    out.shootPressed = brain.shoot;
    return out;
  }
  let nearest = true;
  for (const mate of world.players) {
    if (mate.team !== 'cats' || mate.role === 'GK' || mate === player) continue;
    if (Math.hypot(mate.x - b.x, mate.y - b.y) < Math.hypot(player.x - b.x, player.y - b.y)) { nearest = false; break; }
  }
  const target = nearest && !b.owner
    ? { x: b.x, y: b.y }
    : supportSpot(world, player);
  const d = dirTo(player, target.x, target.y);
  out.moveX = d.dist > 8 ? d.x : 0;
  out.moveY = d.dist > 8 ? d.y : 0;
  out.sprint = d.dist > 140;
  return out;
}

export { PASS };
