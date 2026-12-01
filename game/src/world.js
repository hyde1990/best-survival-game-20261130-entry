// Emberfall Survival — the world: terrain, resources, the day/night clock,
// the survivor's needs, wolves, and everything the player can build.
// Pure simulation: no canvas, no input here, so the screenshot stager can
// drive it with scripted inputs and get the same frame every time.
import { BUSH, DAY_LENGTH, NIGHT_END, NIGHT_START, PLAYER, RECIPES, ROCK, STEP, TREE, WOLF, WORLD } from './config.js';
import { makeRng, randInt, randRange } from './random.js';

export const EVENT_GAME_OVER = 1;

/** A resource node the player can gather from (tree, rock, berry bush). */
function makeNode(kind, x, y, rng) {
  const base = kind === 'tree' ? TREE : kind === 'rock' ? ROCK : BUSH;
  return {
    kind, x, y,
    hits: base.hits,
    maxHits: base.hits,
    radius: kind === 'tree' ? 26 : kind === 'rock' ? 24 : 20,
    // Berry bushes regrow; trees and rocks come back at dawn.
    regrowAt: 0,
    sway: rng() * Math.PI * 2,
  };
}

/** A structure the player built: campfire, hut, or fence. */
function makeStructure(kind, x, y) {
  return { kind, x, y, radius: kind === 'hut' ? 64 : kind === 'campfire' ? 30 : 26, born: 0 };
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    const rng = makeRng(this.seed);
    this.rng = rng;
    this.time = 0; // seconds since the run started
    this.timeOfDay = 0.08; // just after dawn
    this.day = 1;
    this.state = {
      player: {
        x: WORLD.width / 2, y: WORLD.height / 2,
        vx: 0, vy: 0, facing: 1, moving: false,
        health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
        attackTimer: 0, gatherTimer: 0, eatTimer: 0,
        swing: 0, hurtFlash: 0, dead: false,
      },
      inventory: { wood: 0, stone: 0, berry: 0, meat: 0 },
      kills: 0,
      gathered: 0,
      built: 0,
    };
    // The lake: one ellipse the player walks around, not through.
    this.lake = { x: WORLD.width * 0.24, y: WORLD.height * 0.3, rx: 300, ry: 190 };
    this.nodes = [];
    const scatter = (kind, count, minGap) => {
      let placed = 0;
      let guard = 0;
      while (placed < count && guard < count * 40) {
        guard += 1;
        const x = randRange(rng, 90, WORLD.width - 90);
        const y = randRange(rng, 90, WORLD.height - 90);
        if (this.inLake(x, y, 60)) continue;
        if (Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 150) continue;
        if (this.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < minGap)) continue;
        this.nodes.push(makeNode(kind, x, y, rng));
        placed += 1;
      }
    };
    scatter('tree', TREE.count, 70);
    scatter('rock', ROCK.count, 80);
    scatter('bush', BUSH.count, 70);
    // A few decorative flower patches (no gameplay, just colour).
    this.flowers = [];
    for (let i = 0; i < 90; i += 1) {
      const x = randRange(rng, 40, WORLD.width - 40);
      const y = randRange(rng, 40, WORLD.height - 40);
      if (this.inLake(x, y, 20)) continue;
      this.flowers.push({ x, y, color: ['#e86a8a', '#f2d13d', '#ffffff', '#c77dff'][randInt(rng, 0, 3)] });
    }
    this.structures = [];
    this.wolves = [];
    this.toasts = [];
    this.wolfSpawnTimer = 6;
    this.dayLength = DAY_LENGTH;
  }

  inLake(x, y, pad = 0) {
    const dx = (x - this.lake.x) / (this.lake.rx + pad);
    const dy = (y - this.lake.y) / (this.lake.ry + pad);
    return dx * dx + dy * dy < 1;
  }

  get isNight() {
    return this.timeOfDay >= NIGHT_START && this.timeOfDay < NIGHT_END;
  }

  get isDay() {
    return !this.isNight;
  }

  /** "DAY 1 · 10:24" / "NIGHT 1 · 01:40" — the clock the HUD shows.
   * Dawn (timeOfDay 0) is 06:00, so nightfall lands around 20:00. */
  clockText() {
    const minutes = Math.floor((((6 + this.timeOfDay * 24) % 24) * 60));
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    return `${this.isNight ? 'NIGHT' : 'DAY'} ${this.day} · ${hh}:${mm}`;
  }

  toast(text) {
    const last = this.toasts[this.toasts.length - 1];
    // The same message twice in a row just refreshes, it never stacks.
    if (last && last.text === text) {
      last.born = this.time;
      return;
    }
    this.toasts.push({ text, born: this.time, ttl: 2.6 });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  /** The player gathers the nearest node in range, or swings at a wolf. */
  gatherOrAttack() {
    const p = this.state.player;
    if (p.dead || p.gatherTimer > 0) return;
    // A wolf in spear range is the priority: fight, don't forage.
    const wolf = this.nearestWolfInRange(PLAYER.attackRange + 20);
    if (wolf) {
      this.attack(wolf);
      return;
    }
    const node = this.nearestNodeInRange(PLAYER.gatherRange);
    if (!node) {
      this.attack(null);
      return;
    }
    p.gatherTimer = PLAYER.gatherCooldown;
    p.swing = 0.35;
    node.hits -= 1;
    if (node.kind === 'tree') {
      this.state.inventory.wood += TREE.woodPerHit;
      this.toast(`GATHERED WOOD +${TREE.woodPerHit}`);
    } else if (node.kind === 'rock') {
      this.state.inventory.stone += ROCK.stonePerHit;
      this.toast(`GATHERED STONE +${ROCK.stonePerHit}`);
    } else {
      this.state.inventory.berry += BUSH.berryPerHit;
      this.toast(`PICKED BERRIES +${BUSH.berryPerHit}`);
    }
    this.state.gathered += 1;
    if (node.hits <= 0) {
      node.regrowAt = this.time + (node.kind === 'bush' ? BUSH.regrowSeconds : Infinity);
      node.hits = 0;
    }
  }

  attack(wolf) {
    const p = this.state.player;
    if (p.attackTimer > 0) return;
    p.attackTimer = PLAYER.attackCooldown;
    p.swing = 0.35;
    const target = wolf ?? this.nearestWolfInRange(PLAYER.attackRange + 30);
    if (!target) return;
    target.hp -= PLAYER.attackDamage;
    target.flash = 0.25;
    if (target.hp <= 0) {
      target.dead = true;
      this.state.kills += 1;
      this.state.inventory.meat += 1;
      this.toast('WOLF SLAIN! +1 MEAT');
    } else {
      this.toast('HIT THE WOLF!');
    }
  }

  nearestNodeInRange(range) {
    const p = this.state.player;
    let best = null;
    let bestD = range;
    for (const n of this.nodes) {
      if (n.hits <= 0) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  nearestWolfInRange(range) {
    const p = this.state.player;
    let best = null;
    let bestD = range;
    for (const w of this.wolves) {
      if (w.dead) continue;
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best;
  }

  /** Build `recipe` beside the player, facing the way they face. */
  build(recipeIndex) {
    const p = this.state.player;
    const recipe = RECIPES[recipeIndex];
    if (!recipe || p.dead) return false;
    const inv = this.state.inventory;
    if (inv.wood < recipe.wood || inv.stone < recipe.stone) {
      this.toast(`NEED ${recipe.wood} WOOD + ${recipe.stone} STONE FOR ${recipe.name}`);
      return false;
    }
    inv.wood -= recipe.wood;
    inv.stone -= recipe.stone;
    const x = Math.max(60, Math.min(WORLD.width - 60, p.x + p.facing * 90));
    const y = Math.max(60, Math.min(WORLD.height - 60, p.y + 30));
    const s = makeStructure(recipe.name.toLowerCase(), x, y);
    s.born = this.time;
    this.structures.push(s);
    this.state.built += 1;
    this.toast(`BUILT ${recipe.name}!`);
    return true;
  }

  /** Eat a berry first, then meat — meat is worth more by a campfire. */
  eat() {
    const p = this.state.player;
    if (p.dead || p.eatTimer > 0) return;
    const inv = this.state.inventory;
    const nearFire = this.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 200);
    if (inv.berry > 0) {
      inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 25);
      this.toast('ATE BERRIES +25 HUNGER');
    } else if (inv.meat > 0) {
      inv.meat -= 1;
      const gain = nearFire ? 55 : 40;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + gain);
      p.health = Math.min(PLAYER.maxHealth, p.health + (nearFire ? 10 : 0));
      this.toast(nearFire ? `COOKED MEAT BY THE FIRE +${gain} HUNGER` : `ATE MEAT +${gain} HUNGER`);
    } else {
      this.toast('NOTHING TO EAT — GATHER BERRIES FIRST');
      return;
    }
    p.eatTimer = PLAYER.eatCooldown;
  }

  /** Warmth: within a campfire's glow the night is survivable. */
  get nearFire() {
    const p = this.state.player;
    return this.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 220);
  }

  get inHut() {
    const p = this.state.player;
    return this.structures.some((s) => s.kind === 'hut' && Math.hypot(s.x - p.x, s.y - p.y) < 70);
  }

  spawnWolf() {
    const p = this.state.player;
    const angle = this.rng() * Math.PI * 2;
    const dist = 520 + this.rng() * 120;
    const x = Math.max(50, Math.min(WORLD.width - 50, p.x + Math.cos(angle) * dist));
    const y = Math.max(50, Math.min(WORLD.height - 50, p.y + Math.sin(angle) * dist));
    this.wolves.push({ x, y, hp: WOLF.hp, flash: 0, biteTimer: 0, dead: false, phase: this.rng() * Math.PI * 2 });
  }

  /**
   * One fixed step. `input` is {mx, my} movement (-1..1) plus the action
   * flags the input layer sets this frame. Returns EVENT_GAME_OVER once.
   */
  step(dt, input) {
    const p = this.state.player;
    this.time += dt;
    this.timeOfDay += dt / this.dayLength;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.day += 1;
      // Dawn: the forest grows back, the pack melts away.
      for (const n of this.nodes) {
        if (n.kind !== 'bush') { n.hits = n.maxHits; n.regrowAt = 0; }
      }
      for (const w of this.wolves) w.dead = true;
      this.toast(`DAY ${this.day} — THE FOREST REGROWS`);
    }
    if (p.dead) return 0;

    // Movement, with the lake and solid nodes pushing the player out.
    const len = Math.hypot(input.mx, input.my);
    if (len > 0.01) {
      p.facing = input.mx < -0.1 ? -1 : input.mx > 0.1 ? 1 : p.facing;
      p.moving = true;
      p.x += (input.mx / Math.max(1, len)) * PLAYER.speed * dt;
      p.y += (input.my / Math.max(1, len)) * PLAYER.speed * dt;
    } else {
      p.moving = false;
    }
    p.x = Math.max(24, Math.min(WORLD.width - 24, p.x));
    p.y = Math.max(24, Math.min(WORLD.height - 24, p.y));
    if (this.inLake(p.x, p.y, 10)) {
      // Shove the player back out of the water along the shortest way.
      const dx = (p.x - this.lake.x) / this.lake.rx;
      const dy = (p.y - this.lake.y) / this.lake.ry;
      const d = Math.max(0.001, Math.hypot(dx, dy));
      p.x = this.lake.x + (dx / d) * (this.lake.rx + 12);
      p.y = this.lake.y + (dy / d) * (this.lake.ry + 12);
    }
    for (const n of this.nodes) {
      if (n.hits <= 0) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      const min = n.radius + PLAYER.radius - 6;
      if (d < min && d > 0.01) {
        p.x += ((p.x - n.x) / d) * (min - d);
        p.y += ((p.y - n.y) / d) * (min - d);
      }
    }

    if (input.gather) this.gatherOrAttack();
    if (input.attack) this.attack(null);
    if (input.eat) this.eat();
    if (input.build >= 0) this.build(input.build);

    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.gatherTimer = Math.max(0, p.gatherTimer - dt);
    p.eatTimer = Math.max(0, p.eatTimer - dt);
    p.swing = Math.max(0, p.swing - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // Needs: hunger always drains; faster at night, slower by the fire.
    let drain = PLAYER.hungerDrain * (this.isNight ? 1.35 : 1);
    if (this.nearFire) drain *= 0.55;
    p.hunger = Math.max(0, p.hunger - drain * dt);
    if (p.hunger <= 0) {
      p.health -= PLAYER.starveDamage * dt;
    } else if (this.nearFire) {
      p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.fireRegen * dt);
    } else if (this.isDay && p.hunger > 50) {
      p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.dayRegen * dt);
    }

    // Regrowing bushes.
    for (const n of this.nodes) {
      if (n.hits <= 0 && n.regrowAt > 0 && n.regrowAt !== Infinity && this.time >= n.regrowAt) {
        n.hits = n.maxHits;
        n.regrowAt = 0;
      }
    }

    // Wolves: they only hunt at night, and they hate firelight and huts.
    if (this.isNight) {
      this.wolfSpawnTimer -= dt;
      const alive = this.wolves.filter((w) => !w.dead).length;
      if (this.wolfSpawnTimer <= 0 && alive < WOLF.maxPack) {
        this.spawnWolf();
        this.wolfSpawnTimer = WOLF.spawnInterval;
        if (alive === 0) this.toast('WOLVES! SOMETHING HOWLS IN THE DARK…');
      }
    }
    for (const w of this.wolves) {
      if (w.dead) continue;
      w.flash = Math.max(0, w.flash - dt);
      w.biteTimer = Math.max(0, w.biteTimer - dt);
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      const afraid = this.nearFire && d < 260;
      const hutSafe = this.inHut;
      if (this.isDay || d > WOLF.leash || hutSafe) {
        // Daybreak, distance, or a hut roof: the wolf gives up.
        const away = Math.atan2(w.y - p.y, w.x - p.x);
        w.x += Math.cos(away) * WOLF.speed * 0.7 * dt;
        w.y += Math.sin(away) * WOLF.speed * 0.7 * dt;
        if (d > WOLF.leash + 260 || this.isDay) w.dead = true;
        continue;
      }
      if (afraid) {
        // Circle the firelight, snarling, but never step into it: the pack
        // rings the campfire, watching the survivor inside the light.
        const fire = this.structures
          .filter((s) => s.kind === 'campfire')
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        const cx = fire ? fire.x : p.x;
        const cy = fire ? fire.y : p.y;
        const orbit = Math.atan2(w.y - cy, w.x - cx) + 0.9 * dt;
        const tx = cx + Math.cos(orbit) * 270;
        const ty = cy + Math.sin(orbit) * 270;
        w.x += (tx - w.x) * 0.6 * dt;
        w.y += (ty - w.y) * 0.6 * dt;
        continue;
      }
      // The hunt: close in, then bite.
      const stepLen = WOLF.speed * dt;
      w.x += ((p.x - w.x) / Math.max(1, d)) * stepLen;
      w.y += ((p.y - w.y) / Math.max(1, d)) * stepLen;
      // Fences hold the pack back.
      for (const s of this.structures) {
        if (s.kind !== 'fence') continue;
        const sd = Math.hypot(s.x - w.x, s.y - w.y);
        const min = s.radius + WOLF.radius;
        if (sd < min && sd > 0.01) {
          w.x += ((w.x - s.x) / sd) * (min - sd);
          w.y += ((w.y - s.y) / sd) * (min - sd);
        }
      }
      if (d < PLAYER.radius + WOLF.radius + 6 && w.biteTimer <= 0) {
        w.biteTimer = WOLF.biteCooldown;
        p.health -= WOLF.damage;
        p.hurtFlash = 0.5;
        this.toast(`BITTEN! -${WOLF.damage} HEALTH`);
        if (p.health <= 0) {
          p.health = 0;
          p.dead = true;
          return EVENT_GAME_OVER;
        }
      }
    }
    this.wolves = this.wolves.filter((w) => !w.dead);

    if (p.health <= 0) {
      p.health = 0;
      p.dead = true;
      return EVENT_GAME_OVER;
    }
    return 0;
  }
}
