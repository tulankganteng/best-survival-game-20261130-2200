// Emberwild — the four scenes behind ?shot=start|gather|night|shelter.
// Each one plays the real rules forward from a fresh world with a fixed
// seed, so the same seed always paints the same frame: a scripted wanderer
// gathers for the midday shot, and the night and dawn shots are staged
// from the same pieces a player builds — fire, walls, wolves — then left
// to settle for a few seconds of real simulation.
import { GATHER_RANGE, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const SETTLE_SECONDS = 2.5;
const SAMPLE = STEP;

/** Steer toward the nearest node of the wanted kind and work it when close. */
function botInput(world, want) {
  const { state } = world;
  const p = state.player;
  const nodes = [];
  if (want === 'wood') for (const t of state.trees) if (t.hitsLeft > 0) nodes.push(t);
  if (want === 'stone') for (const r of state.rocks) if (r.hitsLeft > 0) nodes.push(r);
  if (want === 'berry') for (const b of state.bushes) if (b.berries > 0) nodes.push(b);
  let best = null;
  let bestD = Infinity;
  for (const node of nodes) {
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  if (!best) return { mx: 0, my: 0, gather: false, attack: false, buildFire: false, buildWall: false, eatBerry: false, eatMeat: false, click: null };
  if (bestD < GATHER_RANGE - 12) {
    return { mx: 0, my: 0, gather: true, attack: false, buildFire: false, buildWall: false, eatBerry: false, eatMeat: false, click: null };
  }
  return {
    mx: (best.x - p.x) / bestD,
    my: (best.y - p.y) / bestD,
    gather: false, attack: false, buildFire: false, buildWall: false, eatBerry: false, eatMeat: false, click: null,
  };
}

function idleInput() {
  return { mx: 0, my: 0, gather: false, attack: false, buildFire: false, buildWall: false, eatBerry: false, eatMeat: false, click: null };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  const { state } = world;
  world.reset();
  if (name === 'gather') {
    // Midday, and the wanderer has been at it a while: wood, stone and
    // berries in the pack, a half-worked pine beside them.
    state.time = 0.3;
    for (let i = 0; i < 90 / SAMPLE; i += 1) {
      const want = state.inv.wood < 6 ? 'wood' : state.inv.stone < 4 ? 'stone' : state.inv.berry < 2 ? 'berry' : null;
      if (!want) break;
      world.step(SAMPLE, botInput(world, want), false);
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    // Deep night: a campfire burning, log walls at its flanks, and three
    // wolves circling just outside the light.
    state.time = 0.74;
    state.nightSpawned = true;
    state.player.hp = 82;
    state.player.hunger = 64;
    state.inv = { wood: 6, stone: 4, berry: 4, meat: 2 };
    state.gathered = 11;
    state.built = 3;
    const p = state.player;
    state.fires.push({ x: p.x + 30, y: p.y + 62 });
    state.walls.push({ x: p.x - 70, y: p.y + 30, vertical: true });
    state.walls.push({ x: p.x + 120, y: p.y + 30, vertical: true });
    for (let i = 0; i < 3; i += 1) {
      const angle = -0.9 + i * 0.9;
      state.wolves.push({
        x: p.x + 30 + Math.cos(angle) * 205,
        y: p.y + 62 + Math.sin(angle) * 205,
        hp: 3, attackCd: 0, face: angle + Math.PI, howl: 0,
      });
    }
    for (let i = 0; i < SETTLE_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, idleInput(), false);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'shelter') {
    // Dawn of day two: the fire still burns inside a little log shelter,
    // the pack is full, and the wolves are gone with the night.
    state.day = 2;
    state.time = 0.06;
    state.player.hp = 96;
    state.player.hunger = 88;
    state.inv = { wood: 8, stone: 6, berry: 6, meat: 2 };
    state.gathered = 18;
    state.built = 4;
    const p = state.player;
    state.fires.push({ x: p.x, y: p.y + 46 });
    state.walls.push({ x: p.x - 64, y: p.y + 10, vertical: true });
    state.walls.push({ x: p.x + 64, y: p.y + 10, vertical: true });
    state.walls.push({ x: p.x, y: p.y - 58, vertical: false });
    for (let i = 0; i < SETTLE_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, idleInput(), false);
    return { screen: SCREEN_PLAY };
  }
  // The title scene: dawn light over a fresh clearing, the wanderer idle.
  for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, idleInput(), true);
  return { screen: SCREEN_TITLE };
}
