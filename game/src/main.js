// Emberwild — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the clearing's layout. ?shot=start|gather|night|shelter
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_BUILD, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_OVER, EVENT_WOLF_DOWN, createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { sfx, unlockAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest(), world.score());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (sx, sy) => renderer.toWorld(world.state, sx, sy));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevDay = 1;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    prevDay = 1;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood, stone and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    sfx.gameOver();
    announce(`Game over. You survived ${world.state.day} days. Score ${world.score()}.`);
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) sfx.pickup();
    if (events & EVENT_BUILD) sfx.build();
    if (events & EVENT_EAT) sfx.eat();
    if (events & EVENT_HIT) sfx.hurt();
    if (events & EVENT_WOLF_DOWN) sfx.wolfDown();
    if (events & EVENT_OVER) endGame();
  }

  function step() {
    const frame = input.takeFrame();
    if (screen === SCREEN_TITLE) {
      if (frame.confirm || frame.click) {
        unlockAudio();
        startGame();
      }
      world.step(STEP, { mx: 0, my: 0, gather: false, attack: false, buildFire: false, buildWall: false, eatBerry: false, eatMeat: false, click: null }, true);
      return;
    }
    if (screen === SCREEN_OVER) {
      if (frame.restart || frame.confirm) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (frame.pause || frame.confirm) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (frame.pause) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    const events = world.step(STEP, frame, false);
    if (world.state.day !== prevDay) {
      prevDay = world.state.day;
      sfx.dawn();
    }
    playEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP && screen !== SCREEN_OVER) {
      step();
      accumulator -= STEP;
      if (screen === SCREEN_OVER) break;
    }
    if (screen === SCREEN_OVER) accumulator = 0;
    renderer.draw(world.state, screen, best, world.score());
  }

  // Leaving the tab pauses a running game rather than letting the night
  // hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
