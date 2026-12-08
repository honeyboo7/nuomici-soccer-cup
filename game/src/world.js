// The match itself: the five-phase state machine (kickoff, play, goal celebration,
// full time, result), the ball physics, possession and tackling, the clock and the
// match stats. Team AI lives in ai.js; this file only moves what it is told to.
import { BALL, FIELD, GOAL, MATCH_SECONDS, PASS, PHASE, PITCH, PLAYER, SHOT, STEP, TEAMS, WIN_GOALS } from './config.js';
import { createRandom } from './random.js';
import { sound } from './sound.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;

/** Shirt names and numbers: index order is GK, DF, DF, MF, FW. */
const NAMES = {
  cats: [
    { name: 'TANG', number: 1 },
    { name: 'YUAN', number: 2 },
    { name: 'TARO', number: 4 },
    { name: 'NUO', number: 10 },
    { name: 'MIMI', number: 9 },
  ],
  dogs: [
    { name: 'WOOF', number: 1 },
    { name: 'ASH', number: 3 },
    { name: 'BEAN', number: 5 },
    { name: 'ROLL', number: 8 },
    { name: 'BRUNO', number: 9 },
  ],
};

/** The pitch is 1140 units long; a five-a-side pitch is about 40 m, so a shot's
 * speed in km/h is its unit speed divided by 28.5 units per metre, times 3.6. */
const UNITS_PER_METRE = PITCH.width / 40;

/** Formation spots, from a team's own goal outward: GK, DF, DF, MF, FW. */
function formationSpots(teamKey) {
  const dir = TEAMS[teamKey].attack;
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  const back = dir === 1 ? PITCH.x + 90 : PITCH.x + PITCH.width - 90;
  const mid = dir === 1 ? cx - 190 : cx + 190;
  const fwd = dir === 1 ? cx + 40 : cx - 40;
  return [
    { x: back, y: cy, role: 'GK' },
    { x: back + dir * 210, y: cy - 150, role: 'DF' },
    { x: back + dir * 210, y: cy + 150, role: 'DF' },
    { x: mid, y: cy, role: 'MF' },
    { x: fwd, y: cy, role: 'FW' },
  ];
}

function makePlayer(teamKey, index, spot) {
  return {
    team: teamKey,
    index,
    name: NAMES[teamKey][index].name,
    number: NAMES[teamKey][index].number,
    role: spot.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    faceX: TEAMS[teamKey].attack,
    faceY: 0,
    stamina: 100,
    speed: PLAYER.speed * (spot.role === 'FW' ? 1.05 : spot.role === 'GK' ? 0.9 : 1),
    stealHold: 0,
    goals: 0,
    assists: 0,
    shots: 0,
  };
}

export function createWorld(seed = 1) {
  const random = createRandom(seed);
  const world = {
    random,
    seed,
    phase: PHASE.KICKOFF,
    phaseTime: 0,
    clock: MATCH_SECONDS,
    elapsed: 0,
    score: { cats: 0, dogs: 0 },
    shots: { cats: 0, dogs: 0 },
    passes: { cats: 0, dogs: 0 },
    saves: { cats: 0, dogs: 0 },
    possession: { cats: 0, dogs: 0 },
    tackles: { cats: 0, dogs: 0 },
    goalEvents: [],
    shotSpots: [],
    lastShot: null,
    lastGoalElapsed: 0,
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, trail: [], lastTouch: null, kickGrace: 0 },
    lastScorer: null,
    lastAssister: null,
    goalTeam: null,
    crowd: 0.25,
    confetti: [],
    paused: false,
    over: false,
    winner: null,
    events: 0,
    kickoffTeam: 'cats',
  };
  resetPositions(world, 'cats');
  return world;
}

export function resetPositions(world, kickoffTeam) {
  // A kickoff reset re-deals the players, but a player's match numbers are
  // theirs for the whole match: carry goals, assists and shots across.
  const kept = new Map(world.players.map((p) => [`${p.team}:${p.role}`, { goals: p.goals, assists: p.assists, shots: p.shots }]));
  world.players = [];
  for (const teamKey of ['cats', 'dogs']) {
    formationSpots(teamKey).forEach((spot, index) => {
      const p = makePlayer(teamKey, index, spot);
      const k = kept.get(`${teamKey}:${spot.role}`);
      if (k) { p.goals = k.goals; p.assists = k.assists; p.shots = k.shots; }
      world.players.push(p);
    });
  }
  // The kicking-off forward stands on the ball at the centre spot.
  const kicker = world.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  kicker.x = PITCH.x + PITCH.width / 2 - TEAMS[kickoffTeam].attack * 26;
  kicker.y = PITCH.y + PITCH.height / 2;
  world.ball.x = PITCH.x + PITCH.width / 2;
  world.ball.y = PITCH.y + PITCH.height / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = kicker;
  world.ball.trail = [];
  world.ball.lastTouch = kicker;
  world.ball.kickGrace = 0.4;
  world.kickoffTeam = kickoffTeam;
}

export function startMatch(world) {
  world.phase = PHASE.PLAY;
  world.phaseTime = 0;
}

/** The player the human controls: nearest cat to the ball (the keeper never is). */
export function controlledPlayer(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 'cats' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function ballCarrier(world) {
  return world.ball.owner;
}

function kickBall(world, player, tx, ty, speed, lift) {
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / len) * speed;
  world.ball.vy = (dy / len) * speed;
  world.ball.vz = lift;
  world.ball.owner = null;
  world.ball.kickGrace = 0.35;
  world.ball.lastTouch = player;
  player.faceX = dx / len;
  player.faceY = dy / len;
}

export function passBall(world, player, target) {
  if (!target) return false;
  const leadX = target.x + (target.vx || 0) * PASS.leadSeconds;
  const leadY = target.y + (target.vy || 0) * PASS.leadSeconds;
  kickBall(world, player, leadX, leadY, PASS.speed, 0);
  world.ball.passTo = target;
  world.passes[player.team] += 1;
  sound.pass();
  return true;
}

export function shootBall(world, player) {
  const dir = TEAMS[player.team].attack;
  const goalX = dir === 1 ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2 + (world.random() - 0.5) * 70;
  kickBall(world, player, goalX, goalY, SHOT.speed, SHOT.lift);
  world.shots[player.team] += 1;
  player.shots += 1;
  world.ball.shotBy = player;
  const kmh = Math.round((SHOT.speed / UNITS_PER_METRE) * 3.6);
  world.lastShot = { by: player, kmh, elapsed: world.elapsed };
  world.shotSpots.push({ x: world.ball.x, y: world.ball.y, team: player.team, scored: false });
  sound.kick();
  return true;
}

function movePlayer(world, p, mx, my, dt, sprint) {
  const sprinting = sprint && p.stamina > 1 && (mx !== 0 || my !== 0);
  if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
  let speed = p.speed * (sprinting ? PLAYER.sprintMultiplier : 1);
  if (world.ball.owner === p) speed *= PLAYER.carrySpeed;
  const len = Math.hypot(mx, my);
  if (len > 0.01) {
    p.vx = (mx / len) * speed;
    p.vy = (my / len) * speed;
    p.faceX = mx / len;
    p.faceY = my / len;
  } else {
    p.vx *= 0.8;
    p.vy *= 0.8;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.min(PITCH.x + PITCH.width - 14, Math.max(PITCH.x + 14, p.x));
  p.y = Math.min(PITCH.y + PITCH.height - 14, Math.max(PITCH.y + 14, p.y));
}

function stepBall(world, dt) {
  const b = world.ball;
  if (b.owner) {
    b.x = b.owner.x + b.owner.faceX * 26;
    b.y = b.owner.y + b.owner.faceY * 26;
    b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 14) b.trail.shift();
    return;
  }
  b.kickGrace = Math.max(0, b.kickGrace - dt);
  b.vx *= (1 - BALL.friction * dt);
  b.vy *= (1 - BALL.friction * dt);
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.z > 0 || b.vz !== 0) {
    b.vz -= BALL.gravity * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 120) { b.vz = -b.vz * 0.35; sound.bounce(); }
      else b.vz = 0;
    }
  }
  b.trail.push({ x: b.x, y: b.y - b.z });
  if (b.trail.length > 14) b.trail.shift();
  // Boards: the ball bounces off the touchlines and off the goal line outside the
  // mouth, so play never stops for a throw-in in a two-minute match.
  if (b.y < PITCH.y + BALL.radius) { b.y = PITCH.y + BALL.radius; b.vy = Math.abs(b.vy) * 0.7; }
  if (b.y > PITCH.y + PITCH.height - BALL.radius) { b.y = PITCH.y + PITCH.height - BALL.radius; b.vy = -Math.abs(b.vy) * 0.7; }
  const inMouth = b.y > GOAL.mouthTop && b.y < GOAL.mouthBottom && b.z < GOAL.barHeight;
  if (b.x < PITCH.x + BALL.radius) {
    if (inMouth) return 'goal-dogs';
    b.x = PITCH.x + BALL.radius; b.vx = Math.abs(b.vx) * 0.7;
  }
  if (b.x > PITCH.x + PITCH.width - BALL.radius) {
    if (inMouth) return 'goal-cats';
    b.x = PITCH.x + PITCH.width - BALL.radius; b.vx = -Math.abs(b.vx) * 0.7;
  }
  return null;
}

function tryPossession(world) {
  const b = world.ball;
  if (b.owner || b.kickGrace > 0) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 620) return;
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best && bestD < 28 && b.z < 30) {
    if (b.passTo && b.passTo !== best) {
      // A pass is meant for its receiver: a nearer teammate may take it, but an
      // opponent only intercepts it from very close.
      if (best.team !== b.passTo.team && bestD >= 16) return;
    }
    // A keeper smothering a live shot is a real save, not just a loose ball.
    if (best.role === 'GK' && b.shotBy && b.shotBy.team !== best.team) {
      world.saves[best.team] += 1;
    }
    b.owner = best;
    b.passTo = null;
    if (b.shotBy && b.shotBy.team !== best.team) b.shotBy = null;
  }
}

function trySteal(world, dt) {
  const carrier = world.ball.owner;
  if (!carrier) return;
  for (const p of world.players) {
    if (p.team === carrier.team) continue;
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (d < PLAYER.stealRadius) {
      p.stealHold += dt;
      if (p.stealHold > PLAYER.stealHoldSeconds) {
        p.stealHold = 0;
        world.ball.owner = p;
        world.ball.lastTouch = p;
        world.ball.trail = [];
        world.tackles[p.team] += 1;
      }
    } else {
      p.stealHold = Math.max(0, p.stealHold - dt * 2);
    }
  }
}

function onGoal(world, teamKey) {
  world.score[teamKey] += 1;
  world.lastGoalElapsed = world.elapsed;
  const spot = [...world.shotSpots].reverse().find((s) => s.team === teamKey && !s.scored);
  if (spot) spot.scored = true;
  const scorer = world.ball.shotBy && world.ball.shotBy.team === teamKey ? world.ball.shotBy : world.ball.lastTouch;
  if (scorer && scorer.team === teamKey) {
    scorer.goals += 1;
    world.lastScorer = scorer;
    let assistName = null;
    if (world.ball.passTo === scorer || (world.ball.lastPasser && world.ball.lastPasser.team === teamKey)) {
      const assister = world.ball.lastPasser;
      if (assister && assister !== scorer) { assister.assists += 1; world.lastAssister = assister; assistName = `${assister.name} #${assister.number}`; }
    }
    world.goalEvents.push({ name: scorer.name, number: scorer.number, team: teamKey, at: Math.floor(world.lastGoalElapsed), assist: assistName });
  }
  world.goalTeam = teamKey;
  world.phase = PHASE.GOAL;
  world.phaseTime = 0;
  world.crowd = 1;
  world.events |= EVENT_GOAL;
  spawnConfetti(world, teamKey);
  sound.goal();
  if (world.score[teamKey] >= WIN_GOALS) world.pendingFullTime = true;
}

function spawnConfetti(world, teamKey) {
  const colour = TEAMS[teamKey].colour;
  world.confetti = [];
  for (let i = 0; i < 90; i += 1) {
    world.confetti.push({
      x: 240 + world.random() * 800,
      y: 120 + world.random() * 120,
      vx: (world.random() - 0.5) * 120,
      vy: 60 + world.random() * 160,
      size: 4 + world.random() * 6,
      colour: i % 3 === 0 ? colour : i % 3 === 1 ? '#ffcf3f' : '#ffffff',
      spin: world.random() * 6,
    });
  }
}

function endMatch(world) {
  world.phase = PHASE.FULL_TIME;
  world.phaseTime = 0;
  world.over = true;
  world.winner = world.score.cats === world.score.dogs ? null
    : world.score.cats > world.score.dogs ? 'cats' : 'dogs';
  world.events |= EVENT_OVER;
  sound.whistle();
  try {
    const best = JSON.parse(localStorage.getItem('nuomici-cup.best') || 'null');
    const mine = { cats: world.score.cats, dogs: world.score.dogs, when: Date.now() };
    if (!best || world.score.cats > best.cats || (world.score.cats === best.cats && world.score.dogs < best.dogs)) {
      localStorage.setItem('nuomici-cup.best', JSON.stringify(mine));
    }
  } catch { /* private mode: no best kept */ }
}

/**
 * One fixed step. `control` is the human's input for the controlled cat (or an
 * autopilot's, for screenshots); `decide` fills in every other player's move.
 * Returns an event bitmask (EVENT_GOAL / EVENT_OVER).
 */
export function stepWorld(world, dt, control, decide) {
  world.events = 0;
  world.phaseTime += dt;
  world.crowd = Math.max(0.25, world.crowd - dt * 0.12);

  if (world.phase === PHASE.KICKOFF) {
    if (world.phaseTime > 1.6) startMatch(world);
    return world.events;
  }
  if (world.phase === PHASE.GOAL) {
    for (const c of world.confetti) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 40 * dt; c.spin += dt * 4;
    }
    if (world.phaseTime > 2.8) {
      if (world.pendingFullTime) { world.pendingFullTime = false; endMatch(world); }
      else {
        resetPositions(world, world.goalTeam === 'cats' ? 'dogs' : 'cats');
        world.phase = PHASE.KICKOFF;
        world.phaseTime = 0;
      }
    }
    return world.events;
  }
  if (world.phase === PHASE.FULL_TIME) {
    if (world.phaseTime > 1.2) { world.phase = PHASE.RESULT; world.phaseTime = 0; }
    return world.events;
  }
  if (world.phase !== PHASE.PLAY) return world.events;

  world.clock = Math.max(0, world.clock - dt);
  world.elapsed = MATCH_SECONDS - world.clock;
  if (world.ball.owner) world.possession[world.ball.owner.team] += dt;
  const controlled = controlledPlayer(world);
  const moves = decide(world, controlled);

  for (const p of world.players) {
    if (p === controlled) {
      if (control) {
        movePlayer(world, p, control.moveX, control.moveY, dt, control.sprint);
        if (world.ball.owner === p) {
          if (control.passPressed) {
            const target = bestPassTarget(world, p);
            if (target) { world.ball.lastPasser = p; passBall(world, p, target); }
          } else if (control.shootPressed) {
            shootBall(world, p);
          }
        }
      }
    } else {
      const m = moves.get(p);
      if (m) movePlayer(world, p, m.x, m.y, dt, m.sprint);
    }
  }

  const goal = stepBall(world, dt);
  tryPossession(world);
  trySteal(world, dt);

  if (goal === 'goal-cats') onGoal(world, 'cats');
  else if (goal === 'goal-dogs') onGoal(world, 'dogs');
  else if (world.clock <= 0) endMatch(world);
  return world.events;
}

export function bestPassTarget(world, player) {
  let best = null;
  let bestScore = -Infinity;
  const goalX = TEAMS[player.team].attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  for (const mate of world.players) {
    if (mate.team !== player.team || mate === player) continue;
    const forward = (mate.x - player.x) * TEAMS[player.team].attack;
    const dist = Math.hypot(mate.x - player.x, mate.y - player.y);
    let danger = 0;
    for (const opp of world.players) {
      if (opp.team === player.team) continue;
      if (Math.hypot(opp.x - mate.x, opp.y - mate.y) < 70) danger += 1;
    }
    const score = forward * 1.2 - dist * 0.35 - danger * 90 + (mate.role === 'FW' ? 40 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function bestPlayer(world) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of world.players) {
    const score = p.goals * 3 + p.assists * 2 + p.shots * 0.5;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

export { FIELD, STEP };
