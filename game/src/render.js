// Emberwild — everything the eye sees: the clearing, its trees and wolves,
// the campfire's light, the night that swallows it, and the HUD that tells
// the player how hungry, hurt and prepared they are. All art is drawn with
// canvas shapes, so the game ships no image files at all.
import { hash2 } from './random.js';
import {
  CAMPFIRE_COST, DAYLIGHT_END, FIRE_RADIUS, GATHER_TIME, PLAYER_MAX_HP,
  PLAYER_MAX_HUNGER, PLAYER_RADIUS, VIEW_H, VIEW_W, WALL_COST, WORLD_H, WORLD_W,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** 0 = deep night, 1 = full day. Dawn and dusk ease between the two. */
export function daylight(time) {
  if (time < 0.04) return 0.25 + (time / 0.04) * 0.75;
  if (time < DAYLIGHT_END - 0.06) return 1;
  if (time < DAYLIGHT_END) return 1 - ((time - (DAYLIGHT_END - 0.06)) / 0.06) * 0.65;
  if (time < 0.94) return 0.35;
  return 0.35 + ((time - 0.94) / 0.06) * 0.65;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewW = VIEW_W;
  let viewH = VIEW_H;
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth || VIEW_W;
    viewH = canvas.clientHeight || VIEW_H;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function camera(state) {
    const p = state.player;
    return {
      x: Math.max(0, Math.min(WORLD_W - viewW, p.x - viewW / 2)),
      y: Math.max(0, Math.min(WORLD_H - viewH, p.y - viewH / 2)),
    };
  }

  function drawGround(state, cam) {
    const light = daylight(state.time);
    const g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, `rgb(${26 + light * 30}, ${58 + light * 62}, ${26 + light * 26})`);
    g.addColorStop(1, `rgb(${20 + light * 24}, ${46 + light * 52}, ${20 + light * 22})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
    // Grass tufts and wildflowers, placed by a hash so they never move.
    const x0 = Math.floor(cam.x / 46);
    const y0 = Math.floor(cam.y / 46);
    const x1 = Math.floor((cam.x + viewW) / 46) + 1;
    const y1 = Math.floor((cam.y + viewH) / 46) + 1;
    for (let gx = x0; gx <= x1; gx += 1) {
      for (let gy = y0; gy <= y1; gy += 1) {
        const h = hash2(gx, gy);
        if (h < 0.45) continue;
        const sx = gx * 46 + h * 40 - cam.x;
        const sy = gy * 46 + hash2(gy, gx) * 40 - cam.y;
        if (h > 0.93) {
          ctx.fillStyle = light > 0.6 ? '#e8d44d' : '#8a7f2e';
          ctx.beginPath();
          ctx.arc(sx, sy, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(20, ${60 + light * 60}, 30, 0.8)`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 3, sy - 7);
          ctx.moveTo(sx + 3, sy);
          ctx.lineTo(sx + 5, sy - 6);
          ctx.stroke();
        }
      }
    }
    // The world's edge: a ring of dark pines hems the clearing in.
    ctx.fillStyle = '#12240f';
    ctx.fillRect(-cam.x - 40, -cam.y - 40, WORLD_W + 80, 40);
    ctx.fillRect(-cam.x - 40, WORLD_H - cam.y, WORLD_W + 80, 40);
    ctx.fillRect(-cam.x - 40, -cam.y, 40, WORLD_H);
    ctx.fillRect(WORLD_W - cam.x, -cam.y, 40, WORLD_H);
  }

  function drawTree(tree, cam, time) {
    const sx = tree.x - cam.x;
    const sy = tree.y - cam.y;
    if (sx < -60 || sx > viewW + 60 || sy < -90 || sy > viewH + 60) return;
    const sway = Math.sin(time * 40 + tree.sway) * 2;
    if (tree.hitsLeft <= 0) {
      ctx.fillStyle = '#6e4a26';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 13, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a9804f';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = '#5d3d20';
    ctx.fillRect(sx - 5, sy - 26, 10, 30);
    if (tree.pine) {
      ctx.fillStyle = '#1d4d24';
      for (let i = 0; i < 3; i += 1) {
        const w = 34 - i * 9;
        const y = sy - 24 - i * 20;
        ctx.beginPath();
        ctx.moveTo(sx - w / 2 + sway * (i + 1) * 0.4, y);
        ctx.lineTo(sx + sway * (i + 1) * 0.4, y - 26);
        ctx.lineTo(sx + w / 2 + sway * (i + 1) * 0.4, y);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#2f6b2a';
      ctx.beginPath();
      ctx.arc(sx - 14 + sway, sy - 44, 17, 0, Math.PI * 2);
      ctx.arc(sx + 14 + sway, sy - 44, 17, 0, Math.PI * 2);
      ctx.arc(sx + sway, sy - 58, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f8a35';
      ctx.beginPath();
      ctx.arc(sx - 6 + sway, sy - 52, 10, 0, Math.PI * 2);
      ctx.arc(sx + 10 + sway, sy - 48, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (tree.hitsLeft < 3) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(3 - tree.hitsLeft), sx, sy - 72);
    }
  }

  function drawRock(rock, cam) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) return;
    ctx.fillStyle = '#7d838c';
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy + 6);
    ctx.lineTo(sx - 12, sy - 14);
    ctx.lineTo(sx + 8, sy - 16);
    ctx.lineTo(sx + 20, sy + 2);
    ctx.lineTo(sx + 10, sy + 10);
    ctx.lineTo(sx - 10, sy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9adb4';
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy - 14);
    ctx.lineTo(sx + 8, sy - 16);
    ctx.lineTo(sx + 2, sy - 4);
    ctx.lineTo(sx - 8, sy - 4);
    ctx.closePath();
    ctx.fill();
    if (rock.hitsLeft < 3) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(3 - rock.hitsLeft), sx, sy - 22);
    }
  }

  function drawBush(bush, cam) {
    const sx = bush.x - cam.x;
    const sy = bush.y - cam.y;
    if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) return;
    ctx.fillStyle = '#256b2e';
    ctx.beginPath();
    ctx.arc(sx - 10, sy - 4, 13, 0, Math.PI * 2);
    ctx.arc(sx + 10, sy - 4, 13, 0, Math.PI * 2);
    ctx.arc(sx, sy - 12, 15, 0, Math.PI * 2);
    ctx.fill();
    if (bush.berries > 0) {
      ctx.fillStyle = '#e14b6a';
      for (let i = 0; i < bush.berries; i += 1) {
        ctx.beginPath();
        ctx.arc(sx - 9 + i * 9, sy - 8 - (i % 2) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawWall(wall, cam) {
    const sx = wall.x - cam.x;
    const sy = wall.y - cam.y;
    ctx.fillStyle = '#8a5a2b';
    ctx.strokeStyle = '#5d3d20';
    ctx.lineWidth = 2;
    if (wall.vertical) {
      ctx.fillRect(sx - 7, sy - 33, 14, 66);
      ctx.strokeRect(sx - 7, sy - 33, 14, 66);
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy - 11);
      ctx.lineTo(sx + 7, sy - 11);
      ctx.moveTo(sx - 7, sy + 11);
      ctx.lineTo(sx + 7, sy + 11);
      ctx.stroke();
    } else {
      ctx.fillRect(sx - 33, sy - 7, 66, 14);
      ctx.strokeRect(sx - 33, sy - 7, 66, 14);
      ctx.beginPath();
      ctx.moveTo(sx - 11, sy - 7);
      ctx.lineTo(sx - 11, sy + 7);
      ctx.moveTo(sx + 11, sy - 7);
      ctx.lineTo(sx + 11, sy + 7);
      ctx.stroke();
    }
  }

  function drawCampfire(fire, cam, time) {
    const sx = fire.x - cam.x;
    const sy = fire.y - cam.y;
    const flick = Math.sin(time * 620 + fire.x * 0.7) * 2 + Math.sin(time * 977 + fire.y) * 1.5;
    ctx.fillStyle = '#6b6f75';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 8, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a4d52';
    ctx.beginPath();
    ctx.arc(sx - 10, sy + 2, 5, 0, Math.PI * 2);
    ctx.arc(sx + 11, sy + 3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d3d20';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 4);
    ctx.lineTo(sx + 12, sy - 2);
    ctx.moveTo(sx + 12, sy + 4);
    ctx.lineTo(sx - 12, sy - 2);
    ctx.stroke();
    ctx.fillStyle = '#ff7b1c';
    ctx.beginPath();
    ctx.moveTo(sx - 10, sy + 2);
    ctx.quadraticCurveTo(sx - 8 + flick, sy - 22, sx + flick * 0.5, sy - 30 - Math.abs(flick));
    ctx.quadraticCurveTo(sx + 8 + flick, sy - 20, sx + 10, sy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy + 2);
    ctx.quadraticCurveTo(sx - 4, sy - 12, sx + flick * 0.3, sy - 18 - Math.abs(flick) * 0.5);
    ctx.quadraticCurveTo(sx + 4, sy - 12, sx + 5, sy + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawWolf(wolf, cam, time) {
    const sx = wolf.x - cam.x;
    const sy = wolf.y - cam.y;
    if (sx < -50 || sx > viewW + 50 || sy < -50 || sy > viewH + 50) return;
    const bob = Math.sin(time * 300 + wolf.x) * 1.5;
    const dir = Math.cos(wolf.face) >= 0 ? 1 : -1;
    ctx.fillStyle = '#6f7680';
    ctx.beginPath();
    ctx.ellipse(sx, sy + bob, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx - dir * 22, sy - 4 + bob);
    ctx.lineTo(sx - dir * 34, sy - 10 + bob);
    ctx.lineTo(sx - dir * 30, sy + 2 + bob);
    ctx.closePath();
    ctx.fill();
    const hx = sx + dir * 24;
    ctx.fillStyle = '#7d838c';
    ctx.beginPath();
    ctx.arc(hx, sy - 6 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, sy - 13 + bob);
    ctx.lineTo(hx - 3, sy - 21 + bob);
    ctx.lineTo(hx + 1, sy - 13 + bob);
    ctx.moveTo(hx + 2, sy - 13 + bob);
    ctx.lineTo(hx + 6, sy - 21 + bob);
    ctx.lineTo(hx + 8, sy - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a6068';
    ctx.beginPath();
    ctx.moveTo(hx + dir * 8, sy - 8 + bob);
    ctx.lineTo(hx + dir * 18, sy - 4 + bob);
    ctx.lineTo(hx + dir * 8, sy - 1 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = daylight(0.8) > 0.6 ? '#1c1c1c' : '#ff5a3c';
    ctx.beginPath();
    ctx.arc(hx + dir * 3, sy - 8 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (wolf.hp < 3) {
      ctx.fillStyle = '#c94f4f';
      ctx.fillRect(sx - 14, sy - 26 + bob, 28 * (wolf.hp / 3), 3);
    }
  }

  function drawPlayer(state, cam) {
    const p = state.player;
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    const bob = p.moving ? Math.sin(state.time * 900) * 2 : 0;
    const swing = p.swingT > 0 ? Math.sin((0.3 - p.swingT) / 0.3 * Math.PI) : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 14, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = '#2e6f5e';
    ctx.beginPath();
    ctx.moveTo(sx - 13, sy + 14);
    ctx.quadraticCurveTo(sx - 15, sy - 8, sx, sy - 12);
    ctx.quadraticCurveTo(sx + 15, sy - 8, sx + 13, sy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#35806c';
    ctx.fillRect(sx - 13, sy + 8, 26, 4);
    // Hood and face.
    ctx.fillStyle = '#24584b';
    ctx.beginPath();
    ctx.arc(sx, sy - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(p.face) * 3, sy - 11 + bob * 0.3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(p.face) * 5 - 2, sy - 12 + bob * 0.3, 1.4, 0, Math.PI * 2);
    ctx.arc(sx + Math.cos(p.face) * 5 + 2.5, sy - 12 + bob * 0.3, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // The axe, raised high mid-swing.
    const ax = sx + Math.cos(p.face) * 18;
    const ay = sy - 4 + Math.sin(p.face) * 10 - swing * 14;
    ctx.strokeStyle = '#6e4a26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(p.face) * 8, sy);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(ax, ay - 8);
    ctx.lineTo(ax + 9, ay - 1);
    ctx.lineTo(ax, ay + 5);
    ctx.closePath();
    ctx.fill();
    // Gather progress ring over the node being worked.
    if (state.gatherTarget) {
      const node = state.gatherTarget;
      const nx = node.x - cam.x;
      const ny = node.y - cam.y - 30;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(nx, ny, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(nx, ny, 12, -Math.PI / 2, -Math.PI / 2 + (state.gatherT / GATHER_TIME) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawParticles(state, cam) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / 0.8);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - cam.x - 2, pt.y - cam.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawNight(state, cam) {
    const light = daylight(state.time);
    if (light > 0.97) return;
    const darkness = (1 - light) * 0.72;
    ctx.fillStyle = `rgba(8, 12, 38, ${darkness})`;
    ctx.fillRect(0, 0, viewW, viewH);
    // Campfire light punches holes in the dark.
    for (const fire of state.fires) {
      const sx = fire.x - cam.x;
      const sy = fire.y - cam.y;
      const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, FIRE_RADIUS);
      glow.addColorStop(0, 'rgba(255, 176, 66, 0.5)');
      glow.addColorStop(0.5, 'rgba(255, 140, 40, 0.18)');
      glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - FIRE_RADIUS, sy - FIRE_RADIUS, FIRE_RADIUS * 2, FIRE_RADIUS * 2);
    }
    // Fireflies drift over the dark grass.
    if (light < 0.6) {
      for (let i = 0; i < 24; i += 1) {
        const fx = (hash2(i, 7) * WORLD_W + Math.sin(state.time * 200 + i * 2.1) * 26 - cam.x + viewW * 4) % viewW;
        const fy = (hash2(i, 13) * WORLD_H + Math.cos(state.time * 160 + i * 1.3) * 18 - cam.y + viewH * 4) % viewH;
        ctx.fillStyle = `rgba(220, 255, 130, ${0.25 + 0.45 * Math.abs(Math.sin(state.time * 500 + i))})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Moon, high and clear of the HUD.
    if (light < 0.7) {
      ctx.fillStyle = `rgba(240, 238, 210, ${0.9 - light * 0.5})`;
      ctx.beginPath();
      ctx.arc(viewW - 300, 66, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(8, 12, 38, ${0.5})`;
      ctx.beginPath();
      ctx.arc(viewW - 307, 61, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRain(state) {
    if (state.rain <= 0) return;
    ctx.strokeStyle = `rgba(180, 200, 230, ${0.35 * state.rain})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const rx = (hash2(i, 3) * viewW + state.time * 9000 * state.rain) % viewW;
      const ry = (hash2(i, 5) * viewH + state.time * 14000) % viewH;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 12);
    }
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, fill, label, text) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.65)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * Math.min(1, frac)), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h - 4);
  }

  function drawHud(state, score) {
    const p = state.player;
    const inv = state.inv;
    // Top-left: the day, the score, and what the day has given so far.
    ctx.fillStyle = 'rgba(10, 14, 10, 0.65)';
    ctx.fillRect(12, 12, 218, 54);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${state.day}`, 22, 34);
    ctx.fillStyle = '#fff';
    ctx.font = '12px sans-serif';
    ctx.fillText(`Score ${score}  ·  Gathered ${state.gathered}  ·  Built ${state.built}`, 22, 54);
    // Top-centre: the sun's arc across the day, so day and night read at a glance.
    const pillX = viewW / 2 - 78;
    const pillY = 12;
    ctx.fillStyle = 'rgba(10, 14, 10, 0.65)';
    ctx.fillRect(pillX, pillY, 156, 30);
    const arcX = pillX + 30;
    const arcY = pillY + 15;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(arcX, arcY + 7, 13, Math.PI, 0);
    ctx.stroke();
    const sunA = Math.PI + state.time * Math.PI;
    ctx.fillStyle = state.time < DAYLIGHT_END ? '#ffd166' : '#dfe6f2';
    ctx.beginPath();
    ctx.arc(arcX + Math.cos(sunA) * 13, arcY + 7 + Math.sin(sunA) * 13, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(state.time < DAYLIGHT_END ? 'Daytime' : 'Night', pillX + 56, pillY + 20);
    // Top-right: health and hunger.
    bar(viewW - 232, 12, 220, 18, p.hp / PLAYER_MAX_HP, '#d94f4f', '♥ HEALTH', `${Math.ceil(p.hp)}`);
    bar(viewW - 232, 36, 220, 18, p.hunger / PLAYER_MAX_HUNGER, '#e8963c', '◆ HUNGER', `${Math.ceil(p.hunger)}`);
    // Bottom-left: the inventory, four slots with drawn icons.
    const slots = [
      { key: 'wood', label: 'Wood', n: inv.wood, color: '#8a5a2b' },
      { key: 'stone', label: 'Stone', n: inv.stone, color: '#9aa0a8' },
      { key: 'berry', label: 'Berry', n: inv.berry, color: '#d94f6a' },
      { key: 'meat', label: 'Meat', n: inv.meat, color: '#a9743f' },
    ];
    ctx.fillStyle = 'rgba(10, 14, 10, 0.65)';
    ctx.fillRect(12, viewH - 58, 262, 46);
    slots.forEach((slot, i) => {
      const x = 22 + i * 64;
      const y = viewH - 48;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, 52, 26);
      ctx.fillStyle = slot.color;
      if (slot.key === 'wood') ctx.fillRect(x + 8, y + 10, 20, 7);
      if (slot.key === 'stone') { ctx.beginPath(); ctx.arc(x + 18, y + 13, 8, 0, Math.PI * 2); ctx.fill(); }
      if (slot.key === 'berry') {
        ctx.beginPath(); ctx.arc(x + 13, y + 13, 4, 0, Math.PI * 2); ctx.arc(x + 22, y + 13, 4, 0, Math.PI * 2); ctx.fill();
      }
      if (slot.key === 'meat') { ctx.beginPath(); ctx.ellipse(x + 18, y + 13, 9, 6, 0.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(slot.n), x + 48, y + 20);
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cfe3cf';
      ctx.fillText(slot.label, x + 26, y + 38);
    });
    // Bottom-right: what the hands can do, green when affordable.
    const canFire = inv.wood >= CAMPFIRE_COST.wood && inv.stone >= CAMPFIRE_COST.stone;
    const canWall = inv.wood >= WALL_COST.wood;
    ctx.fillStyle = 'rgba(10, 14, 10, 0.65)';
    ctx.fillRect(viewW - 452, viewH - 58, 440, 46);
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.fillText('WASD move · E gather · Space axe · Q berry · F meat', viewW - 442, viewH - 38);
    ctx.fillStyle = canFire ? '#9fe08a' : '#ffb3a0';
    ctx.fillText(`1 Campfire (${CAMPFIRE_COST.wood} wood ${CAMPFIRE_COST.stone} stone)`, viewW - 442, viewH - 20);
    ctx.fillStyle = canWall ? '#9fe08a' : '#ffb3a0';
    ctx.fillText(`2 Log wall (${WALL_COST.wood} wood)`, viewW - 250, viewH - 20);
    // Toasts, newest on top, fading. The message line is the newest toast;
    // nothing else repeats it, so the two never stack on each other.
    ctx.textAlign = 'center';
    state.toasts.slice(-3).forEach((toast, i) => {
      ctx.globalAlpha = Math.min(1, toast.life);
      ctx.font = 'bold 15px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(toast.text, viewW / 2, 84 + i * 20);
    });
    ctx.globalAlpha = 1;
  }

  function panel(title, lines, best, shade = 0.78) {
    ctx.fillStyle = `rgba(8, 16, 10, ${shade})`;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(title, viewW / 2, viewH / 2 - 86);
    ctx.fillStyle = '#f2e8d5';
    ctx.font = '18px Georgia, serif';
    lines.forEach((line, i) => ctx.fillText(line, viewW / 2, viewH / 2 - 44 + i * 28));
    if (best > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`Best run: ${best} day${best === 1 ? '' : 's'} survived`, viewW / 2, viewH / 2 + 96);
    }
  }

  function draw(state, screen, best, score) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cam = camera(state);
    const light = daylight(state.time);
    drawGround(state, cam);
    const actors = [];
    for (const tree of state.trees) actors.push({ y: tree.y, fn: () => drawTree(tree, cam, state.time) });
    for (const rock of state.rocks) actors.push({ y: rock.y, fn: () => drawRock(rock, cam) });
    for (const bush of state.bushes) actors.push({ y: bush.y, fn: () => drawBush(bush, cam) });
    for (const wall of state.walls) actors.push({ y: wall.y, fn: () => drawWall(wall, cam) });
    for (const wolf of state.wolves) actors.push({ y: wolf.y, fn: () => drawWolf(wolf, cam, state.time) });
    actors.push({ y: state.player.y, fn: () => drawPlayer(state, cam) });
    actors.sort((a, b) => a.y - b.y);
    for (const actor of actors) actor.fn();
    for (const fire of state.fires) drawCampfire(fire, cam, state.time);
    drawParticles(state, cam);
    drawRain(state);
    drawNight(state, cam);
    if (screen === SCREEN_TITLE) {
      // A light shade on the title screen, so the clearing shows through.
      panel('EMBERWILD', [
        'A tiny survival game: gather by day, build by dusk, hide by the fire at night.',
        'WASD / arrows move · click to walk · E gather · Space swing the axe',
        '1 build a campfire (3 wood, 2 stone) · 2 raise a log wall (4 wood)',
        'Q eat berries · F eat meat · P pause',
        '',
        'Wolves hunt after dark. Firelight holds them back. Eat, or starve.',
        'Press ENTER or click to begin',
      ], best, 0.5);
    } else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['The clearing waits for you.', 'Press P or ENTER to keep playing.'], best);
    } else if (screen === SCREEN_OVER) {
      panel('THE WILD CLAIMS YOU', [
        `You survived ${state.day} day${state.day === 1 ? '' : 's'} in Emberwild.`,
        `Score ${score} · gathered ${state.gathered} · built ${state.built} · wolves driven off ${state.kills}`,
        'Press R to try again',
      ], best);
    } else {
      drawHud(state, score);
      if (light < 0.6 && state.wolves.length > 0) {
        ctx.fillStyle = '#ff8a7a';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚠ ${state.wolves.length} ${state.wolves.length === 1 ? 'wolf' : 'wolves'} in the dark — stay by the fire!`, viewW / 2, 62);
      }
    }
  }

  // Screen point to world point, for a mouse click's walk target.
  function toWorld(state, sx, sy) {
    const cam = camera(state);
    return { x: cam.x + sx, y: cam.y + sy };
  }

  return { draw, resize, toWorld };
}
