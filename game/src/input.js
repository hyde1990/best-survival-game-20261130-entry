// Emberfall Survival — keyboard + mouse, turned into the fixed-step
// input the world consumes: {mx, my, gather, attack, eat, build}.
import { RECIPES } from './config.js';

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // {onStart, onRestart, onPause}
    this.keys = new Set();
    this.mx = 0;
    this.my = 0;
    this.gather = false;
    this.attack = false;
    this.eat = false;
    this.build = -1;
    this.mouse = { x: 0, y: 0, down: false };
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'spacebar') this.attack = true;
      if (k === 'f') this.eat = true;
      if (k === 'e') this.gather = true;
      if (k === 'enter') this.hooks.onStart?.();
      if (k === 'r') this.hooks.onRestart?.();
      for (const r of RECIPES) {
        if (k === r.key) this.build = Number(r.key) - 1;
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('pointerdown', (e) => {
      this.hooks.onStart?.();
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
      this.mouse.down = true;
      this.gather = true;
    });
    this.canvas.addEventListener('pointerup', () => { this.mouse.down = false; });
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Read the held keys into a movement vector for this step. */
  poll() {
    const k = this.keys;
    let mx = 0;
    let my = 0;
    if (k.has('a') || k.has('arrowleft')) mx -= 1;
    if (k.has('d') || k.has('arrowright')) mx += 1;
    if (k.has('w') || k.has('arrowup')) my -= 1;
    if (k.has('s') || k.has('arrowdown')) my += 1;
    const out = { mx, my, gather: this.gather, attack: this.attack, eat: this.eat, build: this.build };
    this.gather = false;
    this.attack = false;
    this.eat = false;
    this.build = -1;
    return out;
  }
}
