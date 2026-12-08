// Boot and the frame loop. `?shot=start|play|goal|end&seed=N` stages one
// screenshot scene and draws it once; without it, the game runs live: the human
// plays the nearest cat to the ball, the AI runs the other nine, and the match
// ends after two minutes or at three goals.
import { FIELD, PHASE, STEP } from './config.js';
import { decideMoves } from './ai.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { controlledPlayer, createWorld, stepWorld } from './world.js';
import { sound, toggleMuted } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

let world = createWorld(seed);
const input = createInput(canvas);
window.__game = { world };

function draw(nowSeconds) {
  const scale = canvas.width / FIELD.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  render(ctx, world, nowSeconds);
}

function announce() {
  status.textContent = `Nuomici ${world.score.cats} vs Woof ${world.score.dogs}, `
    + `${world.phase === PHASE.RESULT ? 'full time' : 'in play'}, `
    + `ball with ${world.ball.owner ? `${world.ball.owner.name} #${world.ball.owner.number}` : 'no one'}`;
}

if (shotName) {
  const staged = stageShot(shotName, world);
  draw(4.2);
  document.title = `糯米糍杯 · ${staged.screen}`;
  announce();
} else {
  let last = performance.now();
  let acc = 0;
  let nowSeconds = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    nowSeconds += dt;
    const hasBall = world.ball.owner && world.ball.owner.team === 'cats';
    const inp = input.poll(hasBall);
    if (inp.mutePressedOut) toggleMuted();
    if (inp.pausePressed && (world.phase === PHASE.PLAY || world.paused)) world.paused = !world.paused;
    if (inp.restartPressed && world.phase === PHASE.RESULT) {
      world = createWorld((Math.random() * 1e9) | 0);
      window.__game.world = world;
    }
    if (!world.paused) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const controlled = controlledPlayer(world);
        inp.lastX = controlled ? controlled.x : 640;
        inp.lastY = controlled ? controlled.y : 360;
        stepWorld(world, STEP, inp, (w, c) => decideMoves(w, c));
      }
    }
    draw(nowSeconds);
    announce();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  canvas.addEventListener('click', () => sound.kick());
}
