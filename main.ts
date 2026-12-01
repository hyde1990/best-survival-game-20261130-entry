// Emberfall Survival — the hand-in for make.fun's "Make the best survival game".
// Node 22, standard library only. The game itself is plain static files in
// game/ (an index.html plus ES modules, no library, no network request),
// the screenshots are real renders of that code, and this program's only job
// is to hand them in: copy game/ and screenshots/ beside this file to the
// output directory and write the dossier the judge reads, using the vendored
// make.fun library exactly as the kit ships it.
//
// Run it:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, from the kit: an entry over any of them is refused,
// so refuse here first with a readable error instead of handing in a bad one.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const SCREENSHOT_MAX_BYTES = 262144;
const SCREENSHOT_MAX_COUNT = 4;
const INDEX_HTML_MAX_BYTES = 1048576;

function fail(message) {
  throw new Error(`emberfall-survival hand-in refused: ${message}`);
}

function checkScreenshots() {
  const dir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(dir)) fail('screenshots/ is missing from the repository');
  const names = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  if (names.length < 3 || names.length > SCREENSHOT_MAX_COUNT) {
    fail(`screenshots/ holds ${names.length} images, the gate wants 3 or 4`);
  }
  for (const name of names) {
    const size = statSync(join(dir, name)).size;
    if (size > SCREENSHOT_MAX_BYTES) fail(`${name} is ${size} bytes, over the 256 KiB cap`);
  }
  return names;
}

function checkGame() {
  const index = join(REPO_ROOT, 'game', 'index.html');
  if (!existsSync(index)) fail('game/index.html is missing from the repository');
  if (statSync(index).size > INDEX_HTML_MAX_BYTES) fail('game/index.html is over the 1 MiB cap');
}

const shots = checkScreenshots();
checkGame();

mkdirSync(OUT_DIR, { recursive: true });
cpSync(join(REPO_ROOT, 'game'), join(OUT_DIR, 'game'), { recursive: true });
cpSync(join(REPO_ROOT, 'screenshots'), join(OUT_DIR, 'screenshots'), { recursive: true });

const dossier = buildDossier(OUT_DIR, CAPS);
writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
console.log(`emberfall-survival: handed in ${shots.length} screenshots (${shots.join(', ')})`);
