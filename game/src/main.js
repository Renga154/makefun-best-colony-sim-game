// Boot and the one loop. Game time runs in fixed steps of STEP_HOURS at the chosen speed (several steps
// in a frame at 8x, none while paused); the renderer paints every frame.
//
// ?seed=N fixes the estuary. ?shot=NAME stages a screenshot scene instead (see shots.js): the real rules
// played forward by the autopilot, painted twice, then window.__shotReady is set.
import { SECONDS_PER_HOUR, SPEEDS, STEP_HOURS, VIEW } from './config.js';
import { attachInput } from './input.js';
import { createRenderer } from './render/renderer.js';
import { stageShot } from './shots.js';
import { chooseEvent, createWorld, stepWorld } from './sim/world.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : 1 + Math.floor(Math.random() * 99999);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const dpr = shot ? 1 : Math.min(2, window.devicePixelRatio || 1);
canvas.width = VIEW.width * dpr;
canvas.height = VIEW.height * dpr;
const renderer = createRenderer(canvas);
renderer.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

function fit() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
  canvas.style.left = `${(window.innerWidth - VIEW.width * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - VIEW.height * scale) / 2}px`;
}
window.addEventListener('resize', fit);
fit();

function createUi() {
  return {
    speed: 0, lastSpeed: 1, title: true, tab: 'colonists', selected: null, buildOpen: false, buildCat: 'coast', buildType: null,
    showTide: true, mouse: null, hover: null, hits: [], ghost: null, toast: null, hideReports: false,
  };
}

const game = { world: createWorld(seed), ui: createUi(), clock: 0 };
game.toast = (text) => {
  game.ui.toast = { text, until: game.clock + 2.5 };
};
game.ui.choose = (i) => chooseEvent(game.world, i);
game.ui.restart = () => {
  seed = 1 + Math.floor(Math.random() * 99999);
  game.world = createWorld(seed);
  const fresh = createUi();
  Object.assign(game.ui, fresh, { title: false, speed: 1, choose: game.ui.choose, restart: game.ui.restart });
};

function runShot(name) {
  const scene = stageShot(name, seed);
  game.world = scene.world;
  Object.assign(game.ui, scene.ui);
  let painted = 0;
  function paint() {
    renderer.draw(game.world, game.ui, scene.t);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  attachInput(canvas, game);
  let accumulator = 0;
  let last = performance.now();
  let lastLedger = '';
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    game.clock += dt;
    const world = game.world;
    accumulator += (dt / SECONDS_PER_HOUR) * SPEEDS[game.ui.speed];
    let steps = 0;
    while (accumulator >= STEP_HOURS && steps < 400) {
      stepWorld(world, STEP_HOURS);
      accumulator -= STEP_HOURS;
      steps += 1;
    }
    if (world.ledger[0] && world.ledger[0].text !== lastLedger) {
      lastLedger = world.ledger[0].text;
      status.textContent = lastLedger;
    }
    renderer.draw(world, game.ui, game.clock);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
