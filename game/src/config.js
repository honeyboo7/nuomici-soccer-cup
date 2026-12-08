// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes; first to three goals ends it early. */
export const MATCH_SECONDS = 120;
export const MATCH_LABEL = '5v5 · FIRST TO 3';
/** The mechanisms the entry is built around, named the way the screenshots
 * name them, so the source outline and the pictures tell the same story:
 * throughBall (lead pass), risingShot (lifted shot), goalkeeperSave (GK
 * smothers a live shot), cupSemiFinal (Nuomici Cup semi-final), matchStats
 * (shots, on target, passes, saves, possession, goal scorers). */
export const MECHANISMS = ['throughBall', 'risingShot', 'goalkeeperSave', 'cupSemiFinal', 'matchStats'];
export const WIN_GOALS = 3;

/** The pitch sits below the scoreboard strip and the crowd stands. */
export const PITCH = { x: 70, y: 118, width: 1140, height: 540 };
export const GOAL = { mouthTop: 300, mouthBottom: 420, depth: 26, barHeight: 64 };

export const BALL = { radius: 11, friction: 0.4, gravity: 900, maxSpeed: 980 };

export const PLAYER = {
  radius: 17,
  speed: 235,
  sprintMultiplier: 1.38,
  carrySpeed: 0.92,
  staminaDrain: 26,
  staminaRegen: 13,
  stealRadius: 30,
  stealHoldSeconds: 0.45,
};

export const PASS = { speed: 520, leadSeconds: 0.35 };
export const SHOT = { speed: 760, lift: 260, nearGoal: 420 };

export const PHASE = {
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULL_TIME: 'fulltime',
  RESULT: 'result',
};

export const TEAMS = {
  cats: {
    name: 'Nuomici',
    short: 'CATS',
    full: 'NUOMICI FC',
    colour: '#ff9ec7',
    dark: '#e56aa5',
    trim: '#fff3f8',
    attack: 1,
    kit: 'pink',
  },
  dogs: {
    name: 'Woof',
    short: 'DOGS',
    full: 'WOOF UNITED',
    colour: '#7fa8d9',
    dark: '#4f7fb8',
    trim: '#eef4fb',
    attack: -1,
    kit: 'blue',
  },
};

export const PALETTE = {
  skyTop: '#2b2350',
  skyBottom: '#e8875a',
  floodlight: '#ffd98a',
  pitchA: '#4da34d',
  pitchB: '#458f46',
  line: 'rgba(255,255,255,0.85)',
  board: '#171226',
  boardText: '#fff6e8',
  text: '#fff6e8',
  muted: '#cbbede',
  banner: '#ffcf3f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'nuomici-cup.best';
