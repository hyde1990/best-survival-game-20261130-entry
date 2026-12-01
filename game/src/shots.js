// The screenshot scenes behind ?shot=day|night|build. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk to the nearest resource, gather it, build with
// what was gathered), so the frame is what real play looks like and the same
// seed always gives the same frame.
import { PLAYER, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** Walk toward (tx, ty) for up to `maxSeconds`, one fixed step at a time. */
function walkTo(world, tx, ty, maxSeconds) {
  const p = world.state.player;
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    // 55 px: close enough to gather (gather range is 96); the node's own
    // collision ring holds the player ~40 px out, so 30 px never arrives.
    if (d < 55) return true;
    world.step(STEP, { mx: dx / d, my: dy / d, gather: false, attack: false, eat: false, build: -1 });
    if (p.dead) return false;
  }
  return Math.hypot(tx - p.x, ty - p.y) < 60;
}

/** Gather `node` until it is spent, standing next to it. */
function gatherNode(world, node, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (node.hits <= 0) return;
    world.step(STEP, { mx: 0, my: 0, gather: true, attack: false, eat: false, build: -1 });
  }
}

function nearestNodeOf(world, kind) {
  const p = world.state.player;
  let best = null;
  let bestD = Infinity;
  for (const n of world.nodes) {
    if (n.kind !== kind || n.hits <= 0) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** A morning of foraging: chop a tree, smash a rock, pick berries. */
function stageDay(world) {
  world.reset();
  world.timeOfDay = 0.25; // noon — the foraging sim runs ~25 s, still daylight
  const tree = nearestNodeOf(world, 'tree');
  if (tree) {
    walkTo(world, tree.x, tree.y, 8);
    gatherNode(world, tree, 4);
  }
  const rock = nearestNodeOf(world, 'rock');
  if (rock) {
    walkTo(world, rock.x, rock.y, 8);
    gatherNode(world, rock, 4);
  }
  const bush = nearestNodeOf(world, 'bush');
  if (bush) {
    walkTo(world, bush.x, bush.y, 8);
    gatherNode(world, bush, 3);
  }
  // The last gather's toast may have faded; restate the real last one fresh.
  const lastToast = world.toasts[world.toasts.length - 1];
  if (lastToast) world.toast(lastToast.text);
  return { screen: SCREEN_PLAY };
}

/** Midnight by a campfire, with the pack circling just outside the light. */
function stageNight(world) {
  world.reset();
  world.timeOfDay = 0.72; // ~23:15, deep night
  const inv = world.state.inventory;
  inv.wood = 8;
  inv.stone = 5;
  world.build(0); // campfire, by the real build rules
  // Two wolves close in from the dark, as the real night spawner does.
  world.spawnWolf();
  world.spawnWolf();
  const steps = Math.floor(9 / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, { mx: 0, my: 0, gather: false, attack: false, eat: false, build: -1 });
  }
  world.toast('BUILT CAMPFIRE!');
  return { screen: SCREEN_PLAY };
}

/** An afternoon camp: fire lit, hut raised, fence up, stores spent. */
function stageBuild(world) {
  world.reset();
  world.timeOfDay = 0.35; // ~14:25, afternoon
  const p = world.state.player;
  const inv = world.state.inventory;
  inv.wood = 20;
  inv.stone = 12;
  world.build(0); // campfire
  p.x += 230;
  world.build(1); // hut — the big spend, its toast reads last
  p.x -= 460;
  world.build(2); // fence
  p.x += 230; // back to the middle of the camp
  // No forced toast: the three build toasts are all seconds old at most.
  return { screen: SCREEN_PLAY };
}

/**
 * Set `world` to the named scene (day, night or build; any other name is
 * day) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'night') return stageNight(world);
  if (name === 'build') return stageBuild(world);
  return stageDay(world);
}
