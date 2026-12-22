// PROJECT 017 — Wake Protocol: the hand-in program for the
// make.fun escape-room bounty. Node 22+, standard library only.
//
// It copies this repository's game/ and screenshots/ into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR
// elsewhere) and writes dossier.json there with buildDossier from
// the vendored make.fun library, so the judge reads exactly the
// game and screenshots shipped here. Deterministic: two runs over
// the same files write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTreeIntoOutput(name: string): void {
  const from = join(repoDir, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

function handInGame(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTreeIntoOutput('game');
  copyTreeIntoOutput('screenshots');

  // The caps the sealed gate applies: dossier text, screenshot
  // count and size, and the game tree's file/byte/path limits.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };

  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

handInGame();
