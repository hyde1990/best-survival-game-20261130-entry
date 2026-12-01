// Emberfall Survival — the entry point: fixed-step loop, screen state,
// and the ?shot= staging hook the screenshots are taken from.
import { STEP, VIEW } from './config.js';
import { World, EVENT_GAME_OVER } from './world.js';
import { Renderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const world = new World(seed);
const renderer = new Renderer(canvas);
const sfx = new Sfx();
let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(localStorage.getItem('emberfall.best') ?? 0) || 0;
} catch {
  best = 0;
}

const input = new Input(canvas, {
  onStart: () => {
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      world.toast('GATHER WOOD + STONE — BUILD BEFORE NIGHTFALL');
    }
  },
  onRestart: () => {
    if (screen === SCREEN_OVER) {
      world.reset();
      screen = SCREEN_TITLE;
    }
  },
});

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.resize(w, h, dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}
window.addEventListener('resize', fit);
fit();

function announce() {
  const p = world.state.player;
  const s = world.state;
  status.textContent = screen === SCREEN_TITLE
    ? 'Emberfall Survival. Press Enter to start.'
    : screen === SCREEN_OVER
      ? `You did not survive day ${world.day}. ${s.kills} wolves slain. Press R to try again.`
      : `${world.clockText()}. Health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}. `
        + `Wood ${s.inventory.wood}, stone ${s.inventory.stone}, berries ${s.inventory.berry}, meat ${s.inventory.meat}. `
        + `${world.wolves.length} wolves nearby.`;
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === SCREEN_PLAY) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const ev = world.step(STEP, input.poll());
      if (ev & EVENT_GAME_OVER) {
        screen = SCREEN_OVER;
        if (world.day > best) {
          best = world.day;
          try { localStorage.setItem('emberfall.best', String(best)); } catch { /* private mode */ }
        }
        break;
      }
    }
    // Sound follows what just happened, one blip per cause.
    const toasts = world.toasts;
    const lastToast = toasts[toasts.length - 1];
    if (lastToast && lastToast.born >= world.time - STEP * 2 && !lastToast.sounded) {
      lastToast.sounded = true;
      if (lastToast.text.startsWith('BITTEN')) sfx.hurt();
      else if (lastToast.text.startsWith('WOLF SLAIN')) sfx.wolfDie();
      else if (lastToast.text.startsWith('BUILT')) sfx.build();
      else if (lastToast.text.startsWith('ATE')) sfx.eat();
      else sfx.chop();
    }
  } else {
    // The title screen still lets the world breathe (leaves sway, fire flickers).
    world.time += dt;
  }
  renderer.draw(world, screen, best);
  announce();
  requestAnimationFrame(frame);
}

if (shot) {
  // Screenshot mode: stage the scene synchronously, draw one frame, and
  // stop — the frame is exactly what the staged simulation produced.
  const staged = stageShot(shot, world);
  screen = staged.screen;
  renderer.draw(world, screen, best);
  announce();
  window.__shotReady = true;
  // A later viewport resize resets the canvas bitmap; repaint the staged
  // frame instead of leaving a blank page behind.
  window.addEventListener('resize', () => {
    fit();
    renderer.draw(world, screen, best);
  });
} else {
  requestAnimationFrame(frame);
}
