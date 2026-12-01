// Emberwild — the hand-in program for make.fun's best survival game
// bounty (Node 22, standard library only). The game is this directory's
// game/ folder: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library, no network request).
// This program copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes;
// the rest refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; game/ over 993 files or 48 MiB in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// A local pre-check that names every refusal at once, instead of stopping
// at buildDossier's first: screenshot count, size and format, and the
// game tree's file count, total bytes and index.html. A local run is
// where these are read; the grader keeps a run's output from you.
function localRefusals(): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) found.push(`screenshots/ has ${shots.length} files (max ${DOSSIER_MAX_IMAGES})`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const file = join(shotsDir, name);
      const bytes = lstatSync(file).size;
      if (bytes > DOSSIER_MAX_BYTES) found.push(`screenshots/${name} is ${n(bytes)} bytes (max ${n(DOSSIER_MAX_BYTES)})`);
      const head = readFileSync(file).subarray(0, 8);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  let entries = 0;
  let total = 0;
  let indexBytes = -1;
  const stack = [''];
  const gameDir = join(out, 'game');
  while (stack.length > 0) {
    const rel = stack.pop()!;
    for (const e of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes!) found.push(`game/${path} is over ${n(caps.game_path_max_bytes!)} bytes of path`);
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) {
        total += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else found.push(`game/${path} is a symbolic link or special file`);
    }
  }
  if (entries > caps.game_max_files!) found.push(`game/ has ${n(entries)} files and directories (max ${n(caps.game_max_files!)})`);
  if (total > caps.game_max_bytes!) found.push(`game/'s files come to ${n(total)} bytes (max ${n(caps.game_max_bytes!)})`);
  if (indexBytes === -1) found.push('game/index.html is missing');
  else if (indexBytes > 1024 * 1024) found.push(`game/index.html is ${n(indexBytes)} bytes (max 1,048,576)`);
  return found;
}

const refused = localRefusals();
if (refused.length > 0) {
  console.error(`main.ts: no dossier.json written: the entry refuses itself (${refused.length} ${refused.length === 1 ? 'reason' : 'reasons'}):`);
  for (const line of refused) console.error(`  ${line}`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`dossier.json written to ${out}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
