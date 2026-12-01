// Emberfall Survival — everything the player sees: the world, the night
// darkness with its pools of firelight, and the big high-contrast HUD
// (health, hunger, clock, inventory, build menu, toasts).
import { DAY_LENGTH, NIGHT_END, NIGHT_START, PALETTE, PLAYER, RECIPES, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x + 2, y + 2, Math.max(8, (w - 4) * frac), h - 4, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dark = document.createElement('canvas');
    this.dark.width = VIEW.width;
    this.dark.height = VIEW.height;
    this.camera = { x: WORLD.width / 2, y: WORLD.height / 2 };
  }

  resize(cssW, cssH, dpr) {
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
  }

  /** 0 = full daylight, 1 = deep night. */
  darkness(world) {
    const t = world.timeOfDay;
    if (t < NIGHT_START) return 0;
    if (t < NIGHT_START + 0.06) return (t - NIGHT_START) / 0.06;
    if (t < NIGHT_END - 0.06) return 1;
    if (t < NIGHT_END) return 1 - (t - (NIGHT_END - 0.06)) / 0.06;
    return 0;
  }

  draw(world, screen, best) {
    const ctx = this.ctx;
    const p = world.state.player;
    const scale = this.canvas.width / VIEW.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Camera follows the survivor, clamped to the world.
    const tx = Math.max(VIEW.width / 2, Math.min(WORLD.width - VIEW.width / 2, p.x));
    const ty = Math.max(VIEW.height / 2, Math.min(WORLD.height - VIEW.height / 2, p.y));
    this.camera.x += (tx - this.camera.x) * 0.2;
    this.camera.y += (ty - this.camera.y) * 0.2;
    const camX = this.camera.x - VIEW.width / 2;
    const camY = this.camera.y - VIEW.height / 2;

    this.drawGround(ctx, world, camX, camY);
    this.drawStructures(ctx, world, camX, camY);
    this.drawNodes(ctx, world, camX, camY);
    this.drawWolves(ctx, world, camX, camY);
    this.drawPlayer(ctx, world, camX, camY);
    this.drawNight(ctx, world, camX, camY);
    if (p.hurtFlash > 0) {
      ctx.fillStyle = `rgba(229, 72, 77, ${p.hurtFlash * 0.35})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    this.drawHud(ctx, world, screen);
    if (screen === SCREEN_TITLE) this.drawTitle(ctx, world);
    if (screen === SCREEN_OVER) this.drawOver(ctx, world);
  }

  drawGround(ctx, world, camX, camY) {
    // Grass, checkered so movement reads at a glance.
    const tile = 80;
    const x0 = Math.max(0, Math.floor(camX / tile));
    const y0 = Math.max(0, Math.floor(camY / tile));
    const x1 = Math.min(Math.ceil(WORLD.width / tile), Math.ceil((camX + VIEW.width) / tile));
    const y1 = Math.min(Math.ceil(WORLD.height / tile), Math.ceil((camY + VIEW.height) / tile));
    for (let ty = y0; ty < y1; ty += 1) {
      for (let tx = x0; tx < x1; tx += 1) {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? PALETTE.grass : PALETTE.grassDark;
        ctx.fillRect(tx * tile - camX, ty * tile - camY, tile, tile);
      }
    }
    // The lake and its sandy shore.
    const lake = world.lake;
    ctx.fillStyle = PALETTE.lakeEdge;
    ctx.beginPath();
    ctx.ellipse(lake.x - camX, lake.y - camY, lake.rx + 14, lake.ry + 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lake;
    ctx.beginPath();
    ctx.ellipse(lake.x - camX, lake.y - camY, lake.rx, lake.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(lake.x - camX, lake.y - camY, lake.rx - 18, lake.ry - 18, 0, 0.3, 2.4);
    ctx.stroke();
    // Flowers.
    for (const f of world.flowers) {
      const x = f.x - camX;
      const y = f.y - camY;
      if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawNodes(ctx, world, camX, camY) {
    for (const n of world.nodes) {
      const x = n.x - camX;
      const y = n.y - camY;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      if (n.hits <= 0) {
        // A stump where a tree stood, a rubble pile where a rock was.
        ctx.fillStyle = n.kind === 'bush' ? '#4a7a3a' : '#6b6b72';
        ctx.beginPath();
        ctx.arc(x, y, n.kind === 'tree' ? 14 : 10, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (n.kind === 'tree') {
        const sway = Math.sin(world.time * 1.2 + n.sway) * 2;
        ctx.fillStyle = PALETTE.treeTrunk;
        ctx.fillRect(x - 5, y - 6, 10, 26);
        ctx.fillStyle = PALETTE.treeLeaf;
        ctx.beginPath();
        ctx.arc(x + sway, y - 26, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.treeLeafLight;
        ctx.beginPath();
        ctx.arc(x + sway - 8, y - 34, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + sway + 9, y - 32, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (n.kind === 'rock') {
        ctx.fillStyle = PALETTE.rockDark;
        ctx.beginPath();
        ctx.moveTo(x - 22, y + 12);
        ctx.lineTo(x - 12, y - 16);
        ctx.lineTo(x + 10, y - 18);
        ctx.lineTo(x + 22, y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.rock;
        ctx.beginPath();
        ctx.moveTo(x - 16, y + 10);
        ctx.lineTo(x - 8, y - 10);
        ctx.lineTo(x + 10, y - 12);
        ctx.lineTo(x + 16, y + 8);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#2f6b2a';
        ctx.beginPath();
        ctx.arc(x - 8, y, 12, 0, Math.PI * 2);
        ctx.arc(x + 8, y, 12, 0, Math.PI * 2);
        ctx.arc(x, y - 8, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.berry;
        for (let i = 0; i < 5; i += 1) {
          const a = i * 1.256 + 0.4;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 9, y - 3 + Math.sin(a) * 7, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Hits left, as small pips above the node.
      if (n.hits < n.maxHits) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < n.hits; i += 1) {
          ctx.fillRect(x - 12 + i * 10, y - 52, 7, 7);
        }
      }
    }
  }

  drawStructures(ctx, world, camX, camY) {
    for (const s of world.structures) {
      const x = s.x - camX;
      const y = s.y - camY;
      if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) continue;
      if (s.kind === 'campfire') {
        const flick = Math.sin(world.time * 9 + s.born) * 3;
        ctx.fillStyle = '#7a7a80';
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = PALETTE.fire;
        ctx.beginPath();
        ctx.moveTo(x - 12, y + 6);
        ctx.quadraticCurveTo(x - 6, y - 22 - flick, x, y - 30 - flick);
        ctx.quadraticCurveTo(x + 6, y - 22 + flick, x + 12, y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.fireCore;
        ctx.beginPath();
        ctx.moveTo(x - 6, y + 6);
        ctx.quadraticCurveTo(x - 3, y - 12, x, y - 16);
        ctx.quadraticCurveTo(x + 3, y - 12, x + 6, y + 6);
        ctx.closePath();
        ctx.fill();
      } else if (s.kind === 'hut') {
        ctx.fillStyle = PALETTE.hutWall;
        ctx.fillRect(x - 52, y - 30, 104, 62);
        ctx.fillStyle = PALETTE.hutRoof;
        ctx.beginPath();
        ctx.moveTo(x - 62, y - 28);
        ctx.lineTo(x, y - 78);
        ctx.lineTo(x + 62, y - 28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4a2f1a';
        ctx.fillRect(x - 14, y + 2, 28, 30);
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(x - 40, y - 16, 16, 16);
        ctx.fillRect(x + 24, y - 16, 16, 16);
      } else {
        // Fence: a ring of posts around its spot.
        ctx.strokeStyle = PALETTE.fence;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(x, y, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = PALETTE.fence;
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2;
          ctx.fillRect(x + Math.cos(a) * 26 - 3, y + Math.sin(a) * 26 - 8, 6, 16);
        }
      }
    }
  }

  drawWolves(ctx, world, camX, camY) {
    for (const w of world.wolves) {
      const x = w.x - camX;
      const y = w.y - camY;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      const dir = world.state.player.x > w.x ? 1 : -1;
      const bob = Math.sin(world.time * 8 + w.phase) * 2;
      // At night the pack reads as pale shapes with glowing eyes, so the
      // threat is visible even at the edge of the firelight.
      ctx.fillStyle = w.flash > 0 ? '#ffffff' : world.isNight ? '#9aa0ad' : PALETTE.wolf;
      // Tail, body, head, ears.
      ctx.beginPath();
      ctx.ellipse(x - dir * 22, y - 4 + bob, 12, 5, dir * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y + bob, 24, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + dir * 22, y - 6 + bob, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + dir * 16, y - 14 + bob);
      ctx.lineTo(x + dir * 20, y - 26 + bob);
      ctx.lineTo(x + dir * 26, y - 14 + bob);
      ctx.closePath();
      ctx.fill();
      // Eyes glow red at night.
      if (world.isNight) {
        ctx.fillStyle = 'rgba(255, 59, 48, 0.35)';
        ctx.beginPath();
        ctx.arc(x + dir * 26, y - 8 + bob, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = world.isNight ? '#ff3b30' : '#1c1c22';
      ctx.beginPath();
      ctx.arc(x + dir * 26, y - 8 + bob, world.isNight ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Health pips when hurt.
      if (w.hp < 50) {
        ctx.fillStyle = '#e5484d';
        ctx.fillRect(x - 16, y - 34, 32 * (w.hp / 50), 5);
      }
    }
  }

  drawPlayer(ctx, world, camX, camY) {
    const p = world.state.player;
    const x = p.x - camX;
    const y = p.y - camY;
    const bob = p.moving ? Math.sin(world.time * 12) * 2 : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Spear swing arc.
    if (p.swing > 0) {
      const prog = 1 - p.swing / 0.35;
      const a0 = -1.2 + prog * 2.4;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER.attackRange - 8, a0 - 0.5, a0 + 0.5);
      ctx.stroke();
      ctx.strokeStyle = '#8a6b45';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a0) * 14, y + Math.sin(a0) * 14);
      ctx.lineTo(x + Math.cos(a0) * 58, y + Math.sin(a0) * 58);
      ctx.stroke();
    }
    // Body (orange jacket), head, hat.
    ctx.fillStyle = p.hurtFlash > 0 ? '#ffffff' : PALETTE.player;
    ctx.beginPath();
    ctx.arc(x, y + 4 + bob, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(x, y - 14 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerDark;
    ctx.beginPath();
    ctx.arc(x, y - 17 + bob, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x - 12, y - 19 + bob, 24, 4);
    // Eyes look where the player faces.
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(x + p.facing * 4 - 3, y - 15 + bob, 1.8, 0, Math.PI * 2);
    ctx.arc(x + p.facing * 4 + 4, y - 15 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // A spear on the back when not swinging.
    if (p.swing <= 0) {
      ctx.strokeStyle = '#8a6b45';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 14);
      ctx.lineTo(x + 12, y - 22);
      ctx.stroke();
    }
  }

  drawNight(ctx, world, camX, camY) {
    const dark = this.darkness(world);
    if (dark <= 0) return;
    const dctx = this.dark.getContext('2d');
    const p = world.state.player;
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.clearRect(0, 0, VIEW.width, VIEW.height);
    dctx.fillStyle = `rgba(6, 10, 34, ${0.55 * dark})`;
    dctx.fillRect(0, 0, VIEW.width, VIEW.height);
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = dctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(x, y, r, 0, Math.PI * 2);
      dctx.fill();
    };
    hole(p.x - camX, p.y - camY, 190);
    for (const s of world.structures) {
      if (s.kind === 'campfire') {
        const flick = 290 + Math.sin(world.time * 7 + s.born) * 18;
        hole(s.x - camX, s.y - camY, flick);
      }
    }
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.dark, 0, 0);
    // Moon.
    ctx.fillStyle = 'rgba(240, 240, 220, 0.9)';
    ctx.beginPath();
    ctx.arc(VIEW.width - 120, 84, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(6, 10, 34, ${0.35 * dark})`;
    ctx.beginPath();
    ctx.arc(VIEW.width - 112, 78, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHud(ctx, world, screen) {
    const p = world.state.player;
    const inv = world.state.inventory;
    ctx.textBaseline = 'alphabetic';
    // --- Top-left: health + hunger ---
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, 16, 14, 330, 92, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 21px ' + '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('HEALTH', 30, 42);
    bar(ctx, 128, 24, 196, 22, p.health / PLAYER.maxHealth, PALETTE.health, PALETTE.healthBack);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(Math.ceil(p.health)), 134, 41);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 21px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('HUNGER', 30, 82);
    bar(ctx, 128, 64, 196, 22, p.hunger / PLAYER.maxHunger, PALETTE.hunger, PALETTE.hungerBack);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(Math.ceil(p.hunger)), 134, 81);

    // --- Top-center: the day/night clock ---
    const clock = world.clockText();
    ctx.font = 'bold 26px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    const cw = ctx.measureText(clock).width;
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, VIEW.width / 2 - cw / 2 - 44, 14, cw + 88, 46, 12);
    ctx.fill();
    // Sun or moon dot beside the clock.
    const dotX = VIEW.width / 2 - cw / 2 - 24;
    ctx.fillStyle = world.isNight ? '#e8e8d8' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(dotX, 37, 12, 0, Math.PI * 2);
    ctx.fill();
    if (world.isNight) {
      ctx.fillStyle = PALETTE.hudPanel;
      ctx.beginPath();
      ctx.arc(dotX + 5, 33, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = world.isNight ? '#cdd8ff' : PALETTE.hudText;
    ctx.fillText(clock, VIEW.width / 2 - cw / 2, 46);

    // --- Top-right: day objective ---
    const goal = world.isNight
      ? (world.nearFire ? 'WARM BY THE FIRE — WOLVES KEEP AWAY' : 'NIGHT! GET TO YOUR CAMPFIRE')
      : 'GATHER WOOD + STONE, THEN BUILD [1] [2] [3]';
    ctx.font = 'bold 17px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    const gw = ctx.measureText(goal).width;
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, VIEW.width - gw - 46, 14, gw + 30, 40, 12);
    ctx.fill();
    ctx.fillStyle = world.isNight && !world.nearFire ? '#ff9d9d' : PALETTE.hudMuted;
    ctx.fillText(goal, VIEW.width - gw - 31, 41);

    // --- Bottom-left: inventory ---
    const items = [
      ['WOOD', inv.wood, '#8a6b45'],
      ['STONE', inv.stone, '#9a9aa2'],
      ['BERRY', inv.berry, '#c0392b'],
      ['MEAT', inv.meat, '#d96a4a'],
    ];
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, 16, VIEW.height - 66, 470, 50, 12);
    ctx.fill();
    ctx.font = 'bold 20px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    let ix = 34;
    for (const [name, count, color] of items) {
      ctx.fillStyle = color;
      ctx.fillRect(ix, VIEW.height - 48, 18, 18);
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(`${name} ${count}`, ix + 24, VIEW.height - 33);
      ix += 24 + ctx.measureText(`${name} ${count}`).width + 22;
    }

    // --- Bottom-right: build menu ---
    // Panel widened (470 -> 500) and labels shrunk (17px -> 15px): at 17px
    // the three labels measured 462.8px wide and ran past the panel's right
    // edge (1264), clipping "[3] FENCE 3W+0S" at the viewport edge. At 15px
    // they measure 411.2px and end at x=1191, 73px inside the panel.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, VIEW.width - 516, VIEW.height - 96, 500, 80, 12);
    ctx.fill();
    ctx.font = 'bold 15px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudText;
    let bx = VIEW.width - 500;
    for (const r of RECIPES) {
      const label = `[${r.key}] ${r.name} ${r.wood}W+${r.stone}S`;
      const afford = inv.wood >= r.wood && inv.stone >= r.stone;
      ctx.fillStyle = afford ? '#ffe066' : '#9aa58c';
      ctx.fillText(label, bx, VIEW.height - 66);
      bx += ctx.measureText(label).width + 12;
    }
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '16px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('WASD move · CLICK gather/attack · SPACE attack · F eat', VIEW.width - 500, VIEW.height - 38);

    // --- Toasts, centre-top under the clock ---
    ctx.textAlign = 'center';
    const now = world.time;
    let ty = 78;
    for (const t of world.toasts) {
      const age = now - t.born;
      if (age > t.ttl) continue;
      const alpha = age > t.ttl - 0.5 ? (t.ttl - age) / 0.5 : 1;
      ctx.font = 'bold 24px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
      const tw = ctx.measureText(t.text).width;
      ctx.fillStyle = `rgba(12, 16, 10, ${0.72 * alpha})`;
      roundRect(ctx, VIEW.width / 2 - tw / 2 - 16, ty, tw + 32, 38, 10);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 224, 102, ${alpha})`;
      ctx.fillText(t.text, VIEW.width / 2, ty + 27);
      ty += 46;
    }
    ctx.textAlign = 'left';

    // Low-health warning.
    if (p.health > 0 && p.health <= 25) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = Math.sin(world.time * 6) > 0 ? '#ff6b6b' : '#ffffff';
      ctx.fillText('LOW HEALTH — EAT SOMETHING!', VIEW.width / 2, VIEW.height - 110);
      ctx.textAlign = 'left';
    }
  }

  drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(8, 12, 8, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 72px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('EMBERFALL SURVIVAL', VIEW.width / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Gather by day. Survive the wolves by night.', VIEW.width / 2, 272);
    ctx.font = '22px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#d8e2c8';
    ctx.fillText('Chop trees for wood · Smash rocks for stone · Pick berries to eat', VIEW.width / 2, 330);
    ctx.fillText('Build a campfire [1], a hut [2], a fence [3] — fire keeps wolves away', VIEW.width / 2, 364);
    ctx.fillText('WASD / arrows to move · Click or SPACE to gather and fight · F to eat', VIEW.width / 2, 398);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 30px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(Math.sin(world.time * 4) > -0.2 ? 'CLICK OR PRESS ENTER TO START' : '', VIEW.width / 2, 480);
    ctx.textAlign = 'left';
  }

  drawOver(ctx, world) {
    ctx.fillStyle = 'rgba(10, 4, 4, 0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 64px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('YOU DID NOT SURVIVE', VIEW.width / 2, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '28px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    const s = world.state;
    ctx.fillText(`Day ${world.day} · ${s.kills} wolves slain · ${s.gathered} gathers · ${s.built} built`, VIEW.width / 2, 360);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 28px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PRESS R TO TRY AGAIN', VIEW.width / 2, 430);
    ctx.textAlign = 'left';
  }
}
