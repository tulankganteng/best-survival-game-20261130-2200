// Emberwild — the world: one clearing, its resources, its wolves, and the
// survival loop that ties them together. Everything here is deterministic:
// the same seed and the same inputs always play out the same way.
import {
  AXE_ARC, AXE_DAMAGE, AXE_RANGE, BERRY_FOOD, BUSH_BERRIES, BUSH_REGROW_SECONDS,
  CAMPFIRE_COST, DAYLIGHT_END, DAY_SECONDS, FIRE_HEAL, FIRE_RADIUS, FIRE_WARM_RADIUS,
  GATHER_RANGE, GATHER_TIME, HUNGER_DRAIN, HUNGER_DRAIN_BY_FIRE, MEAT_FOOD, MEAT_HEAL,
  PLAYER_MAX_HP, PLAYER_MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED, ROCK_HITS, ROCK_STONE,
  STARVE_DAMAGE, TREE_HITS, TREE_WOOD, WALL_COST, WOLF_ATTACK_COOLDOWN, WOLF_DAMAGE,
  WOLF_HP, WOLF_SPEED, WORLD_H, WORLD_W,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_GATHER = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_WOLF_DOWN = 32;

const WALL_LONG = 66;
const WALL_THICK = 14;

/** The three things the player can gather, in the order the HUD lists them. */
export function resourceLabel(node) {
  if (node.kind === 'tree') return 'Wood';
  if (node.kind === 'rock') return 'Stone';
  return 'Berries';
}

export function createWorld(rng) {
  const state = {
    day: 1,
    time: 0.08, // just after dawn on day one
    rng,
    player: { x: WORLD_W / 2, y: WORLD_H / 2, hp: PLAYER_MAX_HP, hunger: PLAYER_MAX_HUNGER, face: -Math.PI / 2, swingT: 0, swung: false, moving: false },
    target: null,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    wolves: [],
    fires: [],
    walls: [],
    particles: [],
    toasts: [],
    gathered: 0,
    built: 0,
    kills: 0,
    over: false,
    nightSpawned: false,
    rain: 0,
    gatherTarget: null,
    gatherT: 0,
    message: '',
    messageT: 0,
  };

  function scatter(count, minPlayerDist) {
    const out = [];
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries += 1) {
        x = rng.range(70, WORLD_W - 70);
        y = rng.range(70, WORLD_H - 70);
        const dx = x - state.player.x;
        const dy = y - state.player.y;
        if (dx * dx + dy * dy > minPlayerDist * minPlayerDist) break;
      }
      out.push({ x, y });
    }
    return out;
  }

  function reset() {
    state.day = 1;
    state.time = 0.08;
    state.player.x = WORLD_W / 2;
    state.player.y = WORLD_H / 2;
    state.player.hp = PLAYER_MAX_HP;
    state.player.hunger = PLAYER_MAX_HUNGER;
    state.player.face = -Math.PI / 2;
    state.player.swingT = 0;
    state.target = null;
    state.inv = { wood: 0, stone: 0, berry: 0, meat: 0 };
    state.trees = scatter(30, 220).map((p) => ({ ...p, kind: 'tree', hitsLeft: TREE_HITS, pine: rng.next() < 0.55, sway: rng.range(0, Math.PI * 2) }));
    state.rocks = scatter(16, 220).map((p) => ({ ...p, kind: 'rock', hitsLeft: ROCK_HITS }));
    state.bushes = scatter(14, 200).map((p) => ({ ...p, kind: 'bush', berries: BUSH_BERRIES, regrow: 0 }));
    state.wolves = [];
    state.fires = [];
    state.walls = [];
    state.particles = [];
    state.toasts = [];
    state.gathered = 0;
    state.built = 0;
    state.kills = 0;
    state.over = false;
    state.nightSpawned = false;
    state.rain = rng.next() < 0.25 ? rng.range(0.3, 0.7) : 0;
    state.gatherTarget = null;
    state.gatherT = 0;
    state.message = '';
    state.messageT = 0;
  }

  function say(text) {
    state.message = text;
    state.messageT = 3.2;
    state.toasts.push({ text, life: 3.2 });
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const speed = rng.range(24, 90);
      state.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 30, life: rng.range(0.4, 0.8), color });
    }
  }

  function allNodes() {
    const nodes = [];
    for (const t of state.trees) if (t.hitsLeft > 0) nodes.push(t);
    for (const r of state.rocks) if (r.hitsLeft > 0) nodes.push(r);
    for (const b of state.bushes) if (b.berries > 0) nodes.push(b);
    return nodes;
  }

  function nearestNode(x, y) {
    let best = null;
    let bestD = GATHER_RANGE;
    for (const node of allNodes()) {
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  function nearFire(x, y, radius) {
    for (const fire of state.fires) {
      if (Math.hypot(fire.x - x, fire.y - y) < radius) return true;
    }
    return false;
  }

  function collideWalls(p, radius) {
    for (const wall of state.walls) {
      const hw = wall.vertical ? WALL_THICK / 2 : WALL_LONG / 2;
      const hh = wall.vertical ? WALL_LONG / 2 : WALL_THICK / 2;
      const cx = Math.max(wall.x - hw, Math.min(p.x, wall.x + hw));
      const cy = Math.max(wall.y - hh, Math.min(p.y, wall.y + hh));
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < radius * radius && d2 > 0.01) {
        const d = Math.sqrt(d2);
        p.x = cx + (dx / d) * radius;
        p.y = cy + (dy / d) * radius;
      }
    }
  }

  function spawnWolves() {
    const count = Math.min(1 + state.day, 4);
    for (let i = 0; i < count; i += 1) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = rng.range(420, 560);
      const x = Math.max(50, Math.min(WORLD_W - 50, state.player.x + Math.cos(angle) * dist));
      const y = Math.max(50, Math.min(WORLD_H - 50, state.player.y + Math.sin(angle) * dist));
      state.wolves.push({ x, y, hp: WOLF_HP, attackCd: 0, face: angle, howl: rng.range(0, 2) });
    }
    say(`Night falls — ${count} ${count === 1 ? 'wolf' : 'wolves'} prowl the dark. Stay by the fire!`);
  }

  function payOut(node) {
    const p = state.player;
    if (node.kind === 'tree') {
      state.inv.wood += TREE_WOOD;
      burst(node.x, node.y - 20, '#8a5a2b', 8);
      say(`+${TREE_WOOD} Wood`);
    } else if (node.kind === 'rock') {
      state.inv.stone += ROCK_STONE;
      burst(node.x, node.y - 8, '#9aa0a8', 8);
      say(`+${ROCK_STONE} Stone`);
    } else {
      state.inv.berry += BUSH_BERRIES;
      burst(node.x, node.y - 10, '#d94f6a', 8);
      say(`+${BUSH_BERRIES} Berries`);
    }
    node.hitsLeft -= 1;
    if (node.kind === 'bush') {
      node.berries = 0;
      node.regrow = BUSH_REGROW_SECONDS;
    }
    state.gathered += 1;
  }

  function step(dt, input, attract) {
    if (state.over) {
      for (const pt of state.particles) {
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
      state.particles = state.particles.filter((pt) => pt.life > 0);
      return 0;
    }
    let events = 0;
    const p = state.player;

    // The clock always runs; a new day begins at dawn.
    state.time += dt / DAY_SECONDS;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.nightSpawned = false;
      state.rain = rng.next() < 0.25 ? rng.range(0.3, 0.7) : 0;
      say(`Day ${state.day} — the sun rises over Emberwild.`);
    }
    const isNight = state.time >= DAYLIGHT_END;
    if (isNight && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnWolves();
    }

    if (!attract) {
      // Movement: keys first, a mouse click target second.
      let mx = input.mx;
      let my = input.my;
      if (mx === 0 && my === 0 && state.target) {
        const dx = state.target.x - p.x;
        const dy = state.target.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 10) state.target = null;
        else {
          mx = dx / d;
          my = dy / d;
        }
      }
      if (input.click) state.target = input.click;
      const len = Math.hypot(mx, my);
      if (len > 0.01) {
        p.face = Math.atan2(my, mx);
        p.moving = true;
        p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_W - PLAYER_RADIUS, p.x + (mx / len) * PLAYER_SPEED * dt));
        p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_H - PLAYER_RADIUS, p.y + (my / len) * PLAYER_SPEED * dt));
        collideWalls(p, PLAYER_RADIUS);
      } else {
        p.moving = false;
      }

      // Gathering: hold E beside a tree, a rock or a berry bush.
      if (input.gather) {
        const node = nearestNode(p.x, p.y);
        if (node) {
          if (state.gatherTarget !== node) {
            state.gatherTarget = node;
            state.gatherT = 0;
          }
          state.gatherT += dt;
          if (state.gatherT >= GATHER_TIME) {
            payOut(node);
            events |= EVENT_GATHER;
            state.gatherT = 0;
            state.gatherTarget = null;
          }
        } else {
          state.gatherTarget = null;
          state.gatherT = 0;
        }
      } else {
        state.gatherTarget = null;
        state.gatherT = 0;
      }

      // The axe swing: one hit lands mid-swing.
      if (input.attack && p.swingT <= 0) {
        p.swingT = 0.3;
        p.swung = false;
      }
      if (p.swingT > 0) {
        p.swingT -= dt;
        if (!p.swung && p.swingT <= 0.16) {
          p.swung = true;
          for (const wolf of state.wolves) {
            const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
            if (d > AXE_RANGE + 14) continue;
            let da = Math.atan2(wolf.y - p.y, wolf.x - p.x) - p.face;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            if (Math.abs(da) > AXE_ARC) continue;
            wolf.hp -= AXE_DAMAGE;
            burst(wolf.x, wolf.y, '#c94f4f', 6);
            if (wolf.hp <= 0) {
              state.inv.meat += 2;
              state.kills += 1;
              say('+2 Meat — the wolf is down');
              burst(wolf.x, wolf.y, '#8a8f96', 12);
              events |= EVENT_WOLF_DOWN;
            }
          }
        }
      }
      state.wolves = state.wolves.filter((w) => w.hp > 0);

      // Building: a campfire warms and lights; a log wall blocks wolves.
      if (input.buildFire) {
        if (state.inv.wood >= CAMPFIRE_COST.wood && state.inv.stone >= CAMPFIRE_COST.stone) {
          if (nearFire(p.x, p.y, 110)) say('Too close to another campfire.');
          else {
            state.inv.wood -= CAMPFIRE_COST.wood;
            state.inv.stone -= CAMPFIRE_COST.stone;
            state.fires.push({ x: p.x, y: p.y + 26 });
            state.built += 1;
            burst(p.x, p.y + 26, '#ffb347', 14);
            say('Campfire built — warmth and light!');
            events |= EVENT_BUILD;
          }
        } else {
          say(`Campfire needs ${CAMPFIRE_COST.wood} wood and ${CAMPFIRE_COST.stone} stone.`);
        }
      }
      if (input.buildWall) {
        if (state.inv.wood >= WALL_COST.wood) {
          state.inv.wood -= WALL_COST.wood;
          const vertical = Math.abs(Math.cos(p.face)) < 0.5;
          const ox = Math.cos(p.face) * 44;
          const oy = Math.sin(p.face) * 44;
          state.walls.push({ x: p.x + ox, y: p.y + oy, vertical });
          state.built += 1;
          burst(p.x + ox, p.y + oy, '#a9743f', 10);
          say('Log wall raised.');
          events |= EVENT_BUILD;
        } else {
          say(`A log wall needs ${WALL_COST.wood} wood.`);
        }
      }

      // Eating: berries fill the belly, meat fills it and mends a little.
      if (input.eatBerry && state.inv.berry > 0) {
        state.inv.berry -= 1;
        p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + BERRY_FOOD);
        events |= EVENT_EAT;
        say('Ate berries. +hunger');
      }
      if (input.eatMeat && state.inv.meat > 0) {
        state.inv.meat -= 1;
        p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + MEAT_FOOD);
        p.hp = Math.min(PLAYER_MAX_HP, p.hp + MEAT_HEAL);
        events |= EVENT_EAT;
        say('Ate meat. +hunger +health');
      }

      // Hunger drains; an empty belly eats health instead. Firelight warms
      // and heals, and slows the drain.
      const warm = nearFire(p.x, p.y, FIRE_WARM_RADIUS);
      p.hunger = Math.max(0, p.hunger - (warm ? HUNGER_DRAIN_BY_FIRE : HUNGER_DRAIN) * dt);
      if (p.hunger <= 0) {
        p.hp -= STARVE_DAMAGE * dt;
      } else if (warm && p.hp < PLAYER_MAX_HP) {
        p.hp = Math.min(PLAYER_MAX_HP, p.hp + FIRE_HEAL * dt);
      }
      if (p.hp <= 0) {
        p.hp = 0;
        state.over = true;
        events |= EVENT_OVER;
      }
    }

    // Berry bushes grow their berries back.
    for (const bush of state.bushes) {
      if (bush.berries === 0) {
        bush.regrow -= dt;
        if (bush.regrow <= 0) bush.berries = BUSH_BERRIES;
      }
    }

    // Wolves hunt at night and scatter at dawn; firelight holds them off.
    for (const wolf of state.wolves) {
      wolf.attackCd = Math.max(0, wolf.attackCd - dt);
      wolf.howl -= dt;
      const dx = p.x - wolf.x;
      const dy = p.y - wolf.y;
      const d = Math.hypot(dx, dy);
      const fireNear = nearFire(wolf.x, wolf.y, FIRE_RADIUS);
      if (isNight && !state.over) {
        if (fireNear && d > 60) {
          // Circle the firelight's edge, looking for a way in.
          const fx = state.fires[0].x;
          const fy = state.fires[0].y;
          const fa = Math.atan2(wolf.y - fy, wolf.x - fx) + dt * 0.7;
          const tx = fx + Math.cos(fa) * (FIRE_RADIUS + 8);
          const ty = fy + Math.sin(fa) * (FIRE_RADIUS + 8);
          wolf.x += ((tx - wolf.x) / Math.max(1, Math.hypot(tx - wolf.x, ty - wolf.y))) * WOLF_SPEED * 0.7 * dt;
          wolf.y += ((ty - wolf.y) / Math.max(1, Math.hypot(tx - wolf.x, ty - wolf.y))) * WOLF_SPEED * 0.7 * dt;
          wolf.face = Math.atan2(p.y - wolf.y, p.x - wolf.x);
        } else if (d > 26) {
          wolf.x += (dx / d) * WOLF_SPEED * dt;
          wolf.y += (dy / d) * WOLF_SPEED * dt;
          wolf.face = Math.atan2(dy, dx);
        }
        collideWalls(wolf, 12);
        if (d < 34 && wolf.attackCd <= 0 && !attract) {
          p.hp -= WOLF_DAMAGE;
          wolf.attackCd = WOLF_ATTACK_COOLDOWN;
          burst(p.x, p.y, '#c94f4f', 8);
          say('A wolf bites you!');
          events |= EVENT_HIT;
          if (p.hp <= 0) {
            p.hp = 0;
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      } else {
        // Dawn: the pack melts back into the treeline.
        wolf.x += (dx / d) * -WOLF_SPEED * 0.5 * dt;
        wolf.y += (dy / d) * -WOLF_SPEED * 0.5 * dt;
        if (d > 700) wolf.hp = 0;
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);

    // Wolves keep their distance from each other.
    for (let i = 0; i < state.wolves.length; i += 1) {
      for (let j = i + 1; j < state.wolves.length; j += 1) {
        const a = state.wolves[i];
        const b = state.wolves[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 30) {
          const push = (30 - d) / 2;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }

    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    state.toasts = state.toasts.filter((t) => (t.life -= dt) > 0);
    if (state.messageT > 0) state.messageT -= dt;

    return events;
  }

  function score() {
    return state.gathered * 5 + state.built * 20 + state.kills * 15 + (state.day - 1) * 50;
  }

  function isDay() {
    return state.time < DAYLIGHT_END;
  }

  reset();
  return { state, reset, step, score, isDay, nearestNode };
}
