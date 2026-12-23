// main.ts — Rivalread GP hand-in program (Node 22, standard library only).
// The game is finished static files under game/ plus screenshots/ taken from
// it; this program copies both beside itself into the output directory and
// writes dossier.json with the kit's vendored library, exactly as the
// starter does. It renders nothing and reads no network, so two runs in the
// grader sandbox (read-only repo, empty /output) are byte-identical.
//
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  python3 -m http.server -d game 8080   then open localhost:8080

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The output directory is a mount point in the grader: never remove or chmod
// it itself, only write inside it. Copies inherit the repo's read-only modes,
// so walk the copy afterwards and make every file/directory world-readable.
function makeReadable(dir: string): void {
  chmodSync(dir, 0o755);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) makeReadable(path);
    else chmodSync(path, 0o644);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
makeReadable(join(out, 'game'));
makeReadable(join(out, 'screenshots'));

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
chmodSync(join(out, 'dossier.json'), 0o644);
console.log('Rivalread GP handed in: game/, screenshots/, dossier.json');
