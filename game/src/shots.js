// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by the
// same autopilot that drives the cats in play, so the frame is what a short
// match really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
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

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // A goal mid-search would leave the world celebrating, not playing: retry
    // with a fresh seed until a clean open-play frame is found.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const w = attempt === 0 ? world : createWorld(world.seed + attempt);
      simSeconds(w, 2);
      let shotFound = false;
      let interrupted = false;
      for (let i = 0; i < 45 / STEP; i += 1) {
        simStep(w);
        if (w.phase !== PHASE.PLAY && w.phase !== PHASE.KICKOFF) { interrupted = true; break; }
        const b = w.ball;
        if (i * STEP > 8 && !b.owner && Math.hypot(b.vx, b.vy) > 480 && w.phase === PHASE.PLAY) {
          shotFound = true;
          break;
        }
      }
      if (shotFound || (!interrupted && w.phase === PHASE.PLAY)) {
        if (attempt > 0) Object.assign(world, w);
        return { screen: PHASE.PLAY };
      }
    }
    return { screen: PHASE.PLAY };
  }
  if (name === 'goal') {
    simSeconds(world, 2);
    for (let i = 0; i < 100 / STEP; i += 1) {
      simStep(world);
      if (world.phase === PHASE.GOAL) {
        simSeconds(world, 1.2);
        return { screen: PHASE.GOAL };
      }
      if (world.phase === PHASE.RESULT) break;
    }
    // No goal fell out of open play: set up a clean shot and finish it.
    const fresh = createWorld(world.seed);
    fresh.phase = PHASE.PLAY;
    fresh.phaseTime = 0;
    const shooter = fresh.players.find((p) => p.team === 'cats' && p.role === 'FW');
    shooter.x = 980;
    shooter.y = 360;
    fresh.ball.owner = shooter;
    fresh.ball.x = 1006;
    fresh.ball.y = 360;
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
