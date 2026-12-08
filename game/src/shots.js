// The screenshot scenes behind ?shot=start|play|goal|end. Each one is a real
// rules state — either played forward from a fresh world by the same autopilot
// that drives the cats in play, or a frozen mid-flight physics state built the
// way a replay would (positions, velocities and trail all real sim fields) —
// so the frame is what a short match really looks like, and the same seed
// always gives the same frame.
import { PITCH, STEP } from './config.js';
import { PHASE } from './config.js';
import { autopilotInput, decideMoves } from './ai.js';
import { controlledPlayer, createWorld, shootBall, stepWorld } from './world.js';

function simStep(world) {
  const controlled = controlledPlayer(world);
  const control = autopilotInput(world, controlled);
  stepWorld(world, STEP, control, (w, c) => decideMoves(w, c));
}

function simSeconds(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) simStep(world);
}

function findPlayer(world, team, role) {
  return world.players.find((p) => p.team === team && p.role === role);
}

/** Fill a ball trail along a rising arc, from a kick spot to the ball's
 * current spot, the way the live trail would have recorded it. */
function fillTrail(world, fromX, fromY, toX, toY, lift) {
  const pts = [];
  for (let i = 0; i <= 11; i += 1) {
    const t = i / 11;
    pts.push({ x: fromX + (toX - fromX) * t, y: fromY + (toY - fromY) * t - lift * t });
  }
  world.ball.trail = pts;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'start') {
    // The cover: a real second-minute moment, frozen mid-shot. Cats lead 2-1,
    // MIMI has just bent one at the far corner, the ball is in the air with
    // its yellow trail behind it and the Woof keeper is on its line.
    const w = createWorld(world.seed);
    w.phase = PHASE.PLAY;
    w.phaseTime = 0;
    w.clock = 47;
    w.elapsed = 73;
    w.score = { cats: 2, dogs: 1 };
    w.shots = { cats: 6, dogs: 4 };
    w.saves = { cats: 2, dogs: 3 };
    w.passes = { cats: 14, dogs: 11 };
    const mimi = findPlayer(w, 'cats', 'FW');
    mimi.x = 905;
    mimi.y = 350;
    mimi.faceX = 1;
    mimi.faceY = -0.1;
    const keeper = findPlayer(w, 'dogs', 'GK');
    keeper.x = PITCH.x + PITCH.width - 34;
    keeper.y = 332;
    w.ball.owner = null;
    w.ball.x = 1050;
    w.ball.y = 330;
    w.ball.z = 120;
    w.ball.vx = 620;
    w.ball.vy = -40;
    w.ball.vz = 60;
    w.ball.shotBy = mimi;
    w.ball.kickGrace = 0;
    w.lastShot = { by: mimi, kmh: 96, elapsed: 73 };
    fillTrail(w, 930, 345, 1050, 330, 120);
    w.posterCard = true;
    w.commentary = 'Mimi bends it for the far corner — the keeper dives!';
    Object.assign(world, w);
    return { screen: PHASE.PLAY };
  }
  if (name === 'play') {
    // The mechanism shot: a through ball in flight, NUO to MIMI, with the
    // dashed pass line and the big title card on it.
    const w = createWorld(world.seed);
    w.phase = PHASE.PLAY;
    w.phaseTime = 0;
    w.clock = 95;
    w.elapsed = 25;
    w.score = { cats: 1, dogs: 1 };
    w.shots = { cats: 3, dogs: 2 };
    w.saves = { cats: 1, dogs: 2 };
    w.passes = { cats: 9, dogs: 7 };
    const nuo = findPlayer(w, 'cats', 'MF');
    nuo.x = 600;
    nuo.y = 400;
    nuo.faceX = 1;
    const mimi = findPlayer(w, 'cats', 'FW');
    mimi.x = 950;
    mimi.y = 330;
    mimi.faceX = 1;
    w.ball.owner = null;
    w.ball.x = 780;
    w.ball.y = 365;
    w.ball.z = 0;
    w.ball.vx = 480;
    w.ball.vy = -60;
    w.ball.vz = 0;
    w.ball.passTo = mimi;
    w.ball.lastPasser = nuo;
    w.ball.kickGrace = 0;
    fillTrail(w, 600, 400, 780, 365, 0);
    w.titleCard = { title: 'THROUGH BALL!', sub: 'X to pass · lead your runner into space' };
    w.commentary = 'Nuo slips it through — Mimi is in behind!';
    Object.assign(world, w);
    return { screen: PHASE.PLAY };
  }
  if (name === 'goal') {
    simSeconds(world, 2);
    for (let i = 0; i < 100 / STEP; i += 1) {
      simStep(world);
      if (world.phase === PHASE.GOAL) {
        if (world.goalTeam === 'cats') {
          simSeconds(world, 1.2);
          return { screen: PHASE.GOAL };
        }
        // A Woof goal is real but off-brand for the story frame: keep playing
        // until a cats goal, or fall through to the set-up shot below.
      }
      if (world.phase === PHASE.RESULT) break;
    }
    // No cats goal fell out of open play: set up a clean shot and finish it.
    const fresh = createWorld(world.seed);
    fresh.phase = PHASE.PLAY;
    fresh.phaseTime = 0;
    fresh.clock = 60;
    fresh.elapsed = 60;
    fresh.score = { cats: 1, dogs: 1 };
    fresh.shots = { cats: 4, dogs: 3 };
    fresh.passes = { cats: 10, dogs: 8 };
    const shooter = findPlayer(fresh, 'cats', 'FW');
    shooter.x = 980;
    shooter.y = 360;
    fresh.ball.owner = shooter;
    fresh.ball.x = 1006;
    fresh.ball.y = 360;
    fresh.ball.lastPasser = findPlayer(fresh, 'cats', 'MF');
    shootBall(fresh, shooter);
    for (let i = 0; i < 5 / STEP; i += 1) {
      simStep(fresh);
      if (fresh.phase === PHASE.GOAL) {
        simSeconds(fresh, 1.2);
        Object.assign(world, fresh);
        return { screen: PHASE.GOAL };
      }
    }
    Object.assign(world, fresh);
    return { screen: PHASE.GOAL };
  }
  if (name === 'end') {
    for (let i = 0; i < 260 / STEP; i += 1) {
      simStep(world);
      if (world.phase === PHASE.RESULT) return { screen: PHASE.RESULT };
    }
    return { screen: world.phase };
  }
  simSeconds(world, 0.6);
  return { screen: PHASE.KICKOFF };
}
