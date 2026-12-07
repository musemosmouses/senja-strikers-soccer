// Senja Strikers — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ (the playable game, plain static files
// a desktop browser loads offline) and screenshots/ (three or four real
// renders of the game) into the output directory, then writes
// /output/dossier.json with the vendored make.fun library — the summary the
// judge reads. Run it outside the grader with MAKEFUN_OUTPUT_DIR:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader runs it as an unprivileged user on a read-only filesystem with
// /output writable, so it never deletes, moves or renames anything: it only
// creates the output directory, copies files into it, and writes the one
// dossier file. Dotfiles (a .gitkeep that keeps an empty folder in git, for
// example) are never copied into the output — the grader rejects any output
// path that is not a plain relative name.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this competition: the dossier text cap shapes
// the bytes; the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Skip anything whose name starts with a dot, on every copy into /output.
const skipDotfiles = { recursive: true, filter: (src: string) => !src.split('/').pop()?.startsWith('.') };

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), skipDotfiles);
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), skipDotfiles);
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
