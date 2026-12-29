import {
  GRID_COLS,
  GRID_ROWS,
  MAX_CYCLES,
  TARGET_PRESTIGE,
  BASE_AP,
  CAPSTANS,
  CAPSTAN_SWITCHES,
  CISTERNS,
  MOORING_PLINTHS,
  WEATHER_SCHEDULE,
  CURRENT_SCHEDULE,
  PLANTS,
  TOOLS,
  PRISM_POSITIONS,
} from './data.js';

// Directions: 0=N, 1=E, 2=S, 3=W
const DIRS = [
  { dx: 0, dy: -1, opp: 2 },
  { dx: 1, dy: 0, opp: 3 },
  { dx: 0, dy: 1, opp: 0 },
  { dx: -1, dy: 0, opp: 1 },
];

export function getPipeConnections(pipe) {
  if (!pipe) return [];
  const r = ((pipe.rot % 4) + 4) % 4;
  if (pipe.kind === 'straight') {
    return r % 2 === 0 ? [1, 3] : [0, 2];
  }
  // elbow: 0=N-E, 1=E-S, 2=S-W, 3=W-N
  return [r, (r + 1) % 4];
}

export class GameEngine {
  constructor() {
    this.reset(1);
  }

  reset(level = 1) {
    this.level = level;
    this.levelName = level === 1 ? 'Conservatory Training Room' : 'Spore Drift Conservatory';
    this.targetPrestige = level === 1 ? 35 : TARGET_PRESTIGE;
    this.cycle = 1;
    this.prestige = 0;
    this.dew = level === 1 ? 6 : 5;
    this.brass = level === 1 ? 5 : 4;
    this.ap = BASE_AP;
    this.maxAp = BASE_AP;
    this.integrity = level === 1 ? 5 : 4;
    this.maxIntegrity = 5;
    this.prismWest = 1; // 0..2
    this.prismEast = 1; // 0..2
    this.prismShiftFreeUsed = false;
    this.endlessMode = false;
    this.gameOver = null; // null | 'victory' | 'defeat'
    this.logs = [];
    this.spinAnim = null; // { capstanId, dir, startTime, duration }
    this.player = {
      x: 2.5,
      y: 5.5,
      facing: 'up',
      moving: false,
      walkPhase: 0,
      speed: 3.4, // tiles per second
      pushTargetId: null,
      pushCharge: 0,
      pushCooldown: 0,
    };

    if (level === 1) {
      // Level 1: Conservatory Training Room — Capstan & Barge Alignment Challenges
      this.barges = [
        { id: 'barge_west', name: 'Training Ore Barge', x: 3, y: 5, drawX: 3, drawY: 5, moored: false, cargo: 'Training Ballast' },
        { id: 'barge_east', name: 'Training Urn Barge', x: 6, y: 3, drawX: 6, drawY: 3, moored: false, cargo: 'Training Urns' },
      ];
      this.sentries = [];
      this.sporeZones = [];
      this.sporeClouds = [];
    } else {
      // Level 2: Spore Drift Conservatory — 3 barges & coordinated capstan operation
      this.barges = [
        { id: 'barge_west', name: 'Brass Ore Barge', x: 2, y: 0, drawX: 2, drawY: 0, moored: false, cargo: 'Brass & Soil' },
        { id: 'barge_east', name: 'Specimen Urn Barge', x: 5, y: 2, drawX: 5, drawY: 2, moored: false, cargo: 'Royal Urns' },
        { id: 'barge_center', name: 'Twin-Coupled Ballast Barge', x: 3, y: 3, drawX: 3, drawY: 3, moored: false, heavyOnlyWinch: true, cargo: 'Coupled Ballast' },
      ];
      this.sentries = [
        {
          id: 'sentry_h',
          name: 'Central Walkway Sentry',
          axis: 'x',
          homeCoord: 3.5,
          x: 1.5,
          y: 3.5,
          min: 1.2,
          max: 6.8,
          dir: 1,
          facingAngle: 0,
          hearRadius: 2.5,
          patrolSpeed: 1.75,
          alertSpeed: 2.8,
          state: 'patrol', // 'patrol' | 'alert'
          alertTimer: 0,
          cooldown: 0,
          targetX: 1.5,
          targetY: 3.5,
        },
        {
          id: 'sentry_v',
          name: 'Cross-Walkway Sentry',
          axis: 'y',
          homeCoord: 3.5,
          x: 3.5,
          y: 1.5,
          min: 1.2,
          max: 4.8,
          dir: 1,
          facingAngle: Math.PI / 2,
          hearRadius: 2.5,
          patrolSpeed: 1.75,
          alertSpeed: 2.8,
          state: 'patrol',
          alertTimer: 0,
          cooldown: 0,
          targetX: 3.5,
          targetY: 1.5,
        },
        {
          id: 'sentry_upper',
          name: 'Upper Gallery Sentry',
          axis: 'x',
          homeCoord: 1.5,
          x: 5.8,
          y: 1.5,
          min: 1.2,
          max: 6.8,
          dir: -1,
          facingAngle: Math.PI,
          hearRadius: 2.5,
          patrolSpeed: 1.9,
          alertSpeed: 2.9,
          state: 'patrol',
          alertTimer: 0,
          cooldown: 0,
          targetX: 5.8,
          targetY: 1.5,
        },
      ];
      this.sporeZones = [
        { id: 'zone_nw', name: 'Northwest Spore-Drift Wing', minX: 0, minY: 0, maxX: 3, maxY: 2 },
        { id: 'zone_se', name: 'Southeast Spore-Drift Wing', minX: 4, minY: 3, maxX: 7, maxY: 5 },
      ];
      this.sporeClouds = [
        { id: 'spore_nw', zoneId: 'zone_nw', x: 1.2, y: 0.8, vx: 0.55, vy: 0.35, touchCooldown: 0, spreadTimer: 0 },
        { id: 'spore_se', zoneId: 'zone_se', x: 6.4, y: 4.5, vx: -0.5, vy: -0.35, touchCooldown: 0, spreadTimer: 0 },
      ];
    }
    this.switches = CAPSTAN_SWITCHES.map((s) => ({ ...s, flipped: false }));
    this.soundRipples = [];

    this.grid = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      const row = [];
      for (let x = 0; x < GRID_COLS; x++) {
        row.push({
          x,
          y,
          isCistern: false,
          isMooring: false,
          pipe: null,
          lantern: false,
          floraCapstan: null,
          plant: null,
          blight: false,
          blightSeverity: 0,
          blightWarning: false,
          manualMist: false,
          // Computed microclimate
          sunlit: false,
          sunStrength: 0,
          moist: false,
          pipeWet: false,
          warm: false,
          frosted: false,
          current: null,
        });
      }
      this.grid.push(row);
    }

    for (const c of CISTERNS) {
      this.grid[c.y][c.x].isCistern = true;
    }
    for (const m of MOORING_PLINTHS) {
      this.grid[m.y][m.x].isMooring = true;
    }

    if (level === 1) {
      // Puzzle 1: Spin West Capstan CW to swing Sun-Orchid at (2, 2) to (1, 2) next to Cistern & Sunbeam
      this.grid[2][2].plant = { id: 'sun_orchid', growth: 1, health: 2, maxHealth: 2 };
      // Puzzle 2: Align Training Ore Barge from (3, 5) onto row 4 via South Capstan CW (or push Up), then crank Flora Ratchet at (0, 4)
      this.grid[4][0].floraCapstan = {
        notches: 0,
        angle: 0,
        targetAngle: 0,
        linkedBargeId: 'barge_west',
        cableBargeId: null,
        cableTimer: 0,
      };
      this.recomputeMicroclimate();
      this.addLog('Level 1: Conservatory Training Room — Reach 35 Prestige!', 'good');
      this.addLog('Challenge 1: Spin West Capstan to align the Sun-Orchid with Cistern & Sun.', 'info');
      this.addLog('Challenge 2: Spin South Capstan (or push Up) to align Ore Barge on Row 5, then reel it with the Flora Ratchet.', 'info');
      this.addLog('Challenge 3: Push the East Urn Barge at (7, 4) South onto the ⚓ Plinth.', 'info');
    } else {
      // Level 2: Spore Drift Conservatory — harder puzzles, active blight, and tight pipes
      this.grid[2][1].pipe = { kind: 'elbow', rot: 1 }; // needs rotation/capstan to connect to Cistern
      this.grid[2][2].pipe = { kind: 'elbow', rot: 2 };
      this.grid[1][2].plant = { id: 'sun_orchid', growth: 1, health: 2, maxHealth: 2 };
      this.grid[1][5].plant = { id: 'moon_fern', growth: 1, health: 2, maxHealth: 2 }; // sunlit! needs shade
      this.grid[2][6].pipe = { kind: 'straight', rot: 1 }; // N-S, needs turn to connect East Cistern
      this.grid[0][1].blight = true;
      this.grid[0][1].blightSeverity = 1;
      this.grid[5][6].blight = true;
      this.grid[5][6].blightSeverity = 1;
      this.grid[3][0].blightWarning = true;
      this.grid[3][7].blightWarning = true;
      this.grid[4][0].floraCapstan = {
        notches: 0,
        angle: 0,
        targetAngle: 0,
        linkedBargeId: 'barge_west',
        cableBargeId: null,
        cableTimer: 0,
      };
      this.grid[4][7].floraCapstan = {
        notches: 0,
        angle: 0,
        targetAngle: 0,
        linkedBargeId: 'barge_east',
        cableBargeId: null,
        cableTimer: 0,
      };
      this.grid[1][4].isMooring = true; // 3rd Mooring Plinth for Twin-Coupled Ballast Barge
      this.grid[0][4].floraCapstan = {
        notches: 0,
        angle: 0,
        targetAngle: 0,
        linkedBargeId: 'barge_center',
        cableBargeId: null,
        cableTimer: 0,
      };
      this.recomputeMicroclimate();
      this.addLog('Level 2: Spore Drift Conservatory — Reach 100 Prestige in 12 cycles!', 'good');
      this.addLog('Coordinate all 3 barges & Flora Ratchets while evading sentries and spore clouds.', 'warn');
    }
  }

  inBounds(x, y) {
    return x >= 0 && x < GRID_COLS && y >= 0 && y < GRID_ROWS;
  }

  getTile(x, y) {
    if (!this.inBounds(x, y)) return null;
    return this.grid[y][x];
  }

  getBargeAt(x, y) {
    return this.barges.find((b) => b.x === x && b.y === y) || null;
  }

  isSolidForPlayer(tx, ty) {
    const t = this.getTile(tx, ty);
    if (!t) return true;
    if (t.isCistern) return true;
    if (this.getBargeAt(tx, ty)) return true;
    return false;
  }

  isBargeTileClear(nx, ny) {
    const dest = this.getTile(nx, ny);
    if (!dest) return { ok: false, reason: 'Conservatory wall blocks the barge.' };
    if (dest.isCistern) return { ok: false, reason: 'Stone Cistern blocks the barge.' };
    if (this.getBargeAt(nx, ny)) return { ok: false, reason: 'Another Heavy Barge is in the way.' };
    if (dest.plant) return { ok: false, reason: 'Specimen bed blocks the barge.' };
    if (dest.lantern) return { ok: false, reason: 'Steam Lantern blocks the barge.' };
    if (dest.floraCapstan) return { ok: false, reason: 'Flora Ratchet Capstan blocks the barge.' };
    return { ok: true, dest };
  }

  tryPushBarge(barge, pdx, pdy, options = {}) {
    if (barge.moored) return { ok: false, reason: 'Barge is already moored on a plinth.' };
    if (barge.heavyOnlyWinch && !options.byRatchet && !options.fromCurrent) {
      return {
        ok: false,
        reason: `${barge.name} is too heavy to hand-push! Coordinate a Capstan turn & Flora Ratchet.`,
      };
    }

    const curTile = this.getTile(barge.x, barge.y);
    const cur = curTile ? curTile.current : null;

    // Resisting an active water current
    if (cur && !options.fromCurrent && !options.byRatchet) {
      if (pdx === -cur.dx && pdy === -cur.dy) {
        return {
          ok: false,
          reason: `Strong ${cur.name} current resists pushing upstream! Use a Flora Ratchet or wait for shift.`,
        };
      }
    }

    const nx = barge.x + pdx;
    const ny = barge.y + pdy;
    const check = this.isBargeTileClear(nx, ny);
    if (!check.ok) return check;

    barge.x = nx;
    barge.y = ny;

    if (check.dest.isMooring) {
      barge.moored = true;
      this.prestige += 15;
      this.brass += 2;
      this.addLog(`${barge.name} moored on Brass Plinth! (+15 Prestige, +2 Brass)`, 'good');
      this.checkVictory();
      return { ok: true, moored: true };
    }

    // Riding WITH the current grants +1 momentum tile
    let surged = false;
    if (cur && !options.fromCurrent && pdx === cur.dx && pdy === cur.dy) {
      const sx = nx + pdx;
      const sy = ny + pdy;
      const surgeCheck = this.isBargeTileClear(sx, sy);
      if (surgeCheck.ok) {
        barge.x = sx;
        barge.y = sy;
        surged = true;
        if (surgeCheck.dest.isMooring) {
          barge.moored = true;
          this.prestige += 15;
          this.brass += 2;
          this.addLog(`${barge.name} rode the ${cur.name} current onto a Plinth! (+15 Prestige)`, 'good');
          this.checkVictory();
          return { ok: true, moored: true, surged: true };
        }
      }
    }

    if (!options.fromCurrent) {
      this.emitSound(barge.x + 0.5, barge.y + 0.5, 2.2, 'Barge Rumble');
    }

    return { ok: true, moored: false, surged };
  }

  emitSound(x, y, radius, label = 'Noise') {
    this.soundRipples.push({
      x,
      y,
      maxRadius: radius,
      age: 0,
      duration: 0.65,
    });
    let heard = false;
    for (const s of this.sentries) {
      if (s.cooldown > 0) continue;
      const dist = Math.hypot(s.x - x, s.y - y);
      if (dist <= radius + s.hearRadius) {
        const wasPatrol = s.state === 'patrol';
        s.state = 'alert';
        s.alertTimer = this.level === 2 ? 3.4 : 2.6;
        s.targetX = Math.max(1.0, Math.min(7.0, x));
        s.targetY = Math.max(1.0, Math.min(5.0, y));
        heard = true;
        if (wasPatrol) {
          this.addLog(`⚠ ${label} alerted ${s.name}!`, 'warn');
        }
      }
    }
    return heard;
  }

  updateSentries(dt) {
    // Update sound ripples
    for (let i = this.soundRipples.length - 1; i >= 0; i--) {
      this.soundRipples[i].age += dt;
      if (this.soundRipples[i].age >= this.soundRipples[i].duration) {
        this.soundRipples.splice(i, 1);
      }
    }

    const res = { caught: false, alerted: false };
    if (this.gameOver) return res;
    for (const s of this.sentries) {
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);

      if (s.state === 'alert') {
        res.alerted = true;
        s.alertTimer -= dt;
        const dx = s.targetX - s.x;
        const dy = s.targetY - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.12) {
          const speed = s.alertSpeed || 2.2;
          const step = Math.min(dist, speed * dt);
          s.x += (dx / dist) * step;
          s.y += (dy / dist) * step;
          s.facingAngle = Math.atan2(dy, dx);
        }

        // Check if alerted sentry intercepts the Botanist
        const pDist = Math.hypot(this.player.x - s.x, this.player.y - s.y);
        if (pDist < 0.55 && s.cooldown <= 0) {
          s.cooldown = this.level === 2 ? 1.8 : 2.5;
          s.state = 'patrol';
          s.alertTimer = 0;
          if (this.ap > 0) {
            this.ap -= 1;
            this.addLog(`Acoustic Sentry intercepted you! (-1 Brass Turn)`, 'bad');
          } else {
            this.prestige = Math.max(0, this.prestige - 5);
            this.addLog(`Acoustic Sentry fined you for noise! (-5 Prestige)`, 'bad');
          }
          // Nudge player away from sentry
          const pushAngle = Math.atan2(this.player.y - s.y, this.player.x - s.x);
          this.player.x = Math.max(0.4, Math.min(GRID_COLS - 0.4, this.player.x + Math.cos(pushAngle) * 0.6));
          this.player.y = Math.max(0.4, Math.min(GRID_ROWS - 0.4, this.player.y + Math.sin(pushAngle) * 0.6));
          res.caught = true;
        }

        if (s.alertTimer <= 0) {
          s.state = 'patrol';
        }
      } else {
        // Patrol along walkway axis
        const speed = s.patrolSpeed || 1.25;
        const home = s.homeCoord ?? 3.5;
        if (s.axis === 'x') {
          s.y += (home - s.y) * Math.min(1, dt * 6);
          s.x += s.dir * speed * dt;
          if (s.x >= s.max) {
            s.x = s.max;
            s.dir = -1;
          } else if (s.x <= s.min) {
            s.x = s.min;
            s.dir = 1;
          }
          s.facingAngle = s.dir > 0 ? 0 : Math.PI;
        } else {
          s.x += (home - s.x) * Math.min(1, dt * 6);
          s.y += s.dir * speed * dt;
          if (s.y >= s.max) {
            s.y = s.max;
            s.dir = -1;
          } else if (s.y <= s.min) {
            s.y = s.min;
            s.dir = 1;
          }
          s.facingAngle = s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      }
    }
    return res;
  }

  getSporeZoneAt(x, y) {
    return (
      this.sporeZones.find((z) => x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY) || null
    );
  }

  updateSporeClouds(dt) {
    const out = { contaminated: false };
    if (this.gameOver || !this.sporeClouds.length) return out;
    const cur = this.getCurrent(0);

    for (const c of this.sporeClouds) {
      if (c.touchCooldown > 0) c.touchCooldown = Math.max(0, c.touchCooldown - dt);
      const zone = this.sporeZones.find((z) => z.id === c.zoneId);
      if (!zone) continue;

      // Drift with stronger influence from active conservatory current in Level 2
      const curFactor = this.level === 2 ? 0.35 : 0.18;
      const dvx = c.vx + cur.dx * curFactor;
      const dvy = c.vy + cur.dy * curFactor;
      c.x += dvx * dt;
      c.y += dvy * dt;

      if (c.x < zone.minX + 0.4) {
        c.x = zone.minX + 0.4;
        c.vx = Math.abs(c.vx);
      } else if (c.x > zone.maxX + 0.6) {
        c.x = zone.maxX + 0.6;
        c.vx = -Math.abs(c.vx);
      }
      if (c.y < zone.minY + 0.4) {
        c.y = zone.minY + 0.4;
        c.vy = Math.abs(c.vy);
      } else if (c.y > zone.maxY + 0.6) {
        c.y = zone.maxY + 0.6;
        c.vy = -Math.abs(c.vy);
      }

      // Contaminate underlying bed & spread through selected area every 1.8s
      c.spreadTimer = (c.spreadTimer || 0) + dt;
      const tx = Math.floor(c.x);
      const ty = Math.floor(c.y);
      const tile = this.getTile(tx, ty);
      if (tile && !tile.isCistern && !tile.manualMist) {
        const hasPurifier =
          tile.plant &&
          (PLANTS[tile.plant.id].purifiesBlight || PLANTS[tile.plant.id].eatsBlight);
        if (!hasPurifier) {
          if (!tile.blight && !tile.blightWarning) {
            tile.blightWarning = true;
          } else if (c.spreadTimer >= 1.8) {
            if (tile.blightWarning) {
              tile.blightWarning = false;
              tile.blight = true;
              tile.blightSeverity = 1;
            }
            // Spread spore warning to 1 orthogonal neighbor inside the same selected zone
            for (const d of DIRS) {
              const nx = tx + d.dx;
              const ny = ty + d.dy;
              if (nx < zone.minX || nx > zone.maxX || ny < zone.minY || ny > zone.maxY) continue;
              const nt = this.getTile(nx, ny);
              if (nt && !nt.isCistern && !nt.blight && !nt.blightWarning && !nt.manualMist) {
                nt.blightWarning = true;
                break;
              }
            }
          }
        }
      }
      if (c.spreadTimer >= 1.8) {
        c.spreadTimer = 0;
      }

      // Check Botanist contact
      const pDist = Math.hypot(this.player.x - c.x, this.player.y - c.y);
      if (pDist < 0.52 && c.touchCooldown <= 0) {
        c.touchCooldown = 2.5;
        if (this.dew > 0) {
          this.dew -= 1;
          this.addLog('Spore-Drift Cloud contaminated your satchel! (-1 Dew)', 'bad');
        } else {
          this.prestige = Math.max(0, this.prestige - 2);
          this.addLog('Spore-Drift Cloud dazed you! (-2 Prestige)', 'bad');
        }
        out.contaminated = true;
      }
    }
    return out;
  }

  updateAnimations(dt) {
    for (const b of this.barges) {
      const rate = Math.min(1, dt * 14);
      b.drawX += (b.x - b.drawX) * rate;
      b.drawY += (b.y - b.drawY) * rate;
    }
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const fc = this.grid[y][x].floraCapstan;
        if (!fc) continue;
        fc.angle += (fc.targetAngle - fc.angle) * Math.min(1, dt * 14);
        if (fc.cableTimer > 0) {
          fc.cableTimer = Math.max(0, fc.cableTimer - dt);
        }
      }
    }
  }

  movePlayer(dx, dy, dt) {
    const events = { pushed: false, moored: false, blockedReason: null };
    if (this.gameOver) {
      this.player.moving = false;
      return events;
    }
    if (this.player.pushCooldown > 0) {
      this.player.pushCooldown = Math.max(0, this.player.pushCooldown - dt);
    }

    if (dx === 0 && dy === 0) {
      this.player.moving = false;
      this.player.pushCharge = 0;
      this.player.pushTargetId = null;
      return events;
    }

    const len = Math.hypot(dx, dy);
    const nx = dx / len;
    const ny = dy / len;
    const r = 0.24;

    let pushedBarge = null;
    let pushDx = 0;
    let pushDy = 0;

    // X-axis movement & collision
    const nextX = Math.max(0.28, Math.min(GRID_COLS - 0.28, this.player.x + nx * this.player.speed * dt));
    const minTY = Math.floor(this.player.y - r + 0.04);
    const maxTY = Math.floor(this.player.y + r - 0.04);
    const checkTX = nx > 0 ? Math.floor(nextX + r) : Math.floor(nextX - r);
    let blockedX = false;
    for (let ty = minTY; ty <= maxTY; ty++) {
      if (this.isSolidForPlayer(checkTX, ty)) {
        blockedX = true;
        const b = this.getBargeAt(checkTX, ty);
        if (b && Math.abs(nx) >= Math.abs(ny)) {
          pushedBarge = b;
          pushDx = nx > 0 ? 1 : -1;
          pushDy = 0;
        }
        break;
      }
    }
    if (!blockedX) {
      this.player.x = nextX;
    }

    // Y-axis movement & collision
    const nextY = Math.max(0.28, Math.min(GRID_ROWS - 0.28, this.player.y + ny * this.player.speed * dt));
    const minTX = Math.floor(this.player.x - r + 0.04);
    const maxTX = Math.floor(this.player.x + r - 0.04);
    const checkTY = ny > 0 ? Math.floor(nextY + r) : Math.floor(nextY - r);
    let blockedY = false;
    for (let tx = minTX; tx <= maxTX; tx++) {
      if (this.isSolidForPlayer(tx, checkTY)) {
        blockedY = true;
        const b = this.getBargeAt(tx, checkTY);
        if (b && Math.abs(ny) > Math.abs(nx)) {
          pushedBarge = b;
          pushDx = 0;
          pushDy = ny > 0 ? 1 : -1;
        }
        break;
      }
    }
    if (!blockedY) {
      this.player.y = nextY;
    }

    // Heavy Barge heave logic
    if (pushedBarge && this.player.pushCooldown <= 0) {
      if (this.player.pushTargetId === pushedBarge.id) {
        this.player.pushCharge += dt;
        if (this.player.pushCharge >= 0.09) {
          const res = this.tryPushBarge(pushedBarge, pushDx, pushDy);
          this.player.pushCharge = 0;
          this.player.pushCooldown = 0.22;
          if (res.ok) {
            events.pushed = true;
            events.moored = res.moored;
          } else {
            events.blockedReason = res.reason;
          }
        }
      } else {
        this.player.pushTargetId = pushedBarge.id;
        this.player.pushCharge = dt;
      }
    } else if (!pushedBarge) {
      this.player.pushCharge = 0;
      this.player.pushTargetId = null;
    }

    this.player.moving = true;
    this.player.walkPhase += dt * 11;

    if (Math.abs(dx) >= Math.abs(dy)) {
      this.player.facing = dx > 0 ? 'right' : 'left';
    } else {
      this.player.facing = dy > 0 ? 'down' : 'up';
    }

    return events;
  }

  getPlayerTile() {
    const tx = Math.floor(this.player.x);
    const ty = Math.floor(this.player.y);
    return this.getTile(tx, ty);
  }

  getWeather(offset = 0) {
    const idx = (this.cycle - 1 + offset) % WEATHER_SCHEDULE.length;
    return WEATHER_SCHEDULE[idx];
  }

  getCurrent(offset = 0) {
    const idx = (this.cycle - 1 + offset) % CURRENT_SCHEDULE.length;
    return CURRENT_SCHEDULE[idx];
  }

  addLog(text, tone = 'info') {
    this.logs.unshift({ cycle: this.cycle, text, tone });
    if (this.logs.length > 35) this.logs.pop();
  }

  recomputeMicroclimate() {
    const weather = this.getWeather(0);
    const current = this.getCurrent(0);
    const westCols = PRISM_POSITIONS[this.prismWest].cols; // 0..3
    const eastCols = PRISM_POSITIONS[this.prismEast].cols.map((c) => c + 4); // 4..7
    const sunCols = new Set([...westCols, ...eastCols]);

    // Reset computed flags
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const t = this.grid[y][x];
        t.sunStrength = weather.sunStrength > 0 && sunCols.has(x) ? weather.sunStrength : 0;
        t.sunlit = t.sunStrength > 0;
        t.pipeWet = false;
        t.moist = t.isCistern || t.manualMist;
        t.warm = t.lantern;
        t.frosted = false;
        const inCurrent =
          !t.isCistern &&
          ((current.rows && current.rows.includes(y)) || (current.cols && current.cols.includes(x)));
        t.current = inCurrent ? { dx: current.dx, dy: current.dy, name: current.name, icon: current.icon } : null;
      }
    }

    // 1. Water BFS from Cisterns through connected pipes
    const queue = [];
    for (const c of CISTERNS) {
      const ct = this.getTile(c.x, c.y);
      if (ct) {
        ct.moist = true;
        // Hydrate orthogonal neighbors of cistern and enter adjacent pipes
        for (let d = 0; d < 4; d++) {
          const nx = c.x + DIRS[d].dx;
          const ny = c.y + DIRS[d].dy;
          const nt = this.getTile(nx, ny);
          if (!nt) continue;
          nt.moist = true;
          if (nt.pipe && getPipeConnections(nt.pipe).includes(DIRS[d].opp)) {
            if (!nt.pipeWet) {
              nt.pipeWet = true;
              queue.push(nt);
            }
          }
        }
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      const conns = getPipeConnections(cur.pipe);
      for (const d of conns) {
        const nx = cur.x + DIRS[d].dx;
        const ny = cur.y + DIRS[d].dy;
        const nt = this.getTile(nx, ny);
        if (!nt) continue;
        if (nt.pipe && getPipeConnections(nt.pipe).includes(DIRS[d].opp)) {
          if (!nt.pipeWet) {
            nt.pipeWet = true;
            queue.push(nt);
          }
        }
      }
    }

    // Wet pipes hydrate their own tile and 4 orthogonal neighbors
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const t = this.grid[y][x];
        if (t.pipeWet) {
          t.moist = true;
          for (const d of DIRS) {
            const nt = this.getTile(x + d.dx, y + d.dy);
            if (nt) nt.moist = true;
          }
        }
      }
    }

    // 2. Crystal Moss & Warmth (Steam Lanterns + Cinder-Lotus)
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const t = this.grid[y][x];
        if (t.lantern) {
          t.warm = true;
          for (const d of DIRS) {
            const nt = this.getTile(x + d.dx, y + d.dy);
            if (nt) nt.warm = true;
          }
        }
        if (t.plant) {
          const def = PLANTS[t.plant.id];
          if (def.radiatesWarmth) {
            t.warm = true;
            for (const d of DIRS) {
              const nt = this.getTile(x + d.dx, y + d.dy);
              if (nt) nt.warm = true;
            }
          }
          if (def.spreadsMoisture) {
            t.moist = true;
            for (const d of DIRS) {
              const nt = this.getTile(x + d.dx, y + d.dy);
              if (nt) nt.moist = true;
            }
          }
        }
      }
    }

    // 3. Frost Drafts on outer glass perimeter during Frost Night
    if (weather.frost) {
      for (let y = 0; y < GRID_ROWS; y++) {
        for (let x = 0; x < GRID_COLS; x++) {
          const isEdge = x === 0 || x === GRID_COLS - 1 || y === 0 || y === GRID_ROWS - 1;
          const t = this.grid[y][x];
          if (isEdge && !t.warm && !t.isCistern) {
            t.frosted = true;
          }
        }
      }
    }
  }

  spinCapstan(capstanId, dir = 1) {
    if (this.gameOver) return { ok: false, reason: 'Exhibition has concluded.' };
    const cap = CAPSTANS.find((c) => c.id === capstanId);
    if (!cap) return { ok: false, reason: 'Unknown capstan.' };
    if (this.ap < 1) {
      this.emitSound(cap.cx + 1, cap.cy + 1, 3.8, 'Jammed Capstan');
      return { ok: false, reason: 'Jammed! No Brass Turns remaining — loud clank!' };
    }

    const { cx, cy } = cap;
    // 4 tiles in clockwise order: TL, TR, BR, BL
    const coords = [
      { x: cx, y: cy },
      { x: cx + 1, y: cy },
      { x: cx + 1, y: cy + 1 },
      { x: cx, y: cy + 1 },
    ];
    const snapshots = coords.map(({ x, y }) => {
      const t = this.grid[y][x];
      return {
        pipe: t.pipe ? { ...t.pipe, rot: (t.pipe.rot + (dir > 0 ? 1 : 3)) % 4 } : null,
        lantern: t.lantern,
        floraCapstan: t.floraCapstan ? { ...t.floraCapstan } : null,
        plant: t.plant ? { ...t.plant } : null,
        blight: t.blight,
        blightSeverity: t.blightSeverity,
        blightWarning: t.blightWarning,
        manualMist: t.manualMist,
        barge: this.getBargeAt(x, y),
      };
    });

    for (let i = 0; i < 4; i++) {
      const srcIdx = dir > 0 ? (i + 3) % 4 : (i + 1) % 4;
      const dest = this.grid[coords[i].y][coords[i].x];
      const src = snapshots[srcIdx];
      dest.pipe = src.pipe;
      dest.lantern = src.lantern;
      dest.floraCapstan = src.floraCapstan;
      dest.plant = src.plant;
      dest.blight = src.blight;
      dest.blightSeverity = src.blightSeverity;
      dest.blightWarning = src.blightWarning;
      dest.manualMist = src.manualMist;
      if (src.barge) {
        src.barge.x = coords[i].x;
        src.barge.y = coords[i].y;
      }
    }

    this.ap -= 1;
    this.spinAnim = {
      capstanId,
      dir,
      startTime: performance.now(),
      duration: 280,
    };
    const hasHeavyLoad = snapshots.some((sn) => sn.barge || sn.floraCapstan);
    this.recomputeMicroclimate();
    this.emitSound(
      cap.cx + 1,
      cap.cy + 1,
      hasHeavyLoad ? 3.5 : 3.0,
      hasHeavyLoad ? 'Heavy Capstan Gears' : 'Capstan Gears'
    );
    this.addLog(`Turned ${cap.name} ${dir > 0 ? 'clockwise' : 'counter-clockwise'}.`);
    return { ok: true };
  }

  shiftPrism(side) {
    if (this.gameOver) return { ok: false, reason: 'Exhibition has concluded.' };
    const cost = this.prismShiftFreeUsed ? 1 : 0;
    if (this.ap < cost) return { ok: false, reason: 'Need 1 Brass Turn to shift prism again.' };

    if (side === 'west') {
      this.prismWest = (this.prismWest + 1) % PRISM_POSITIONS.length;
    } else {
      this.prismEast = (this.prismEast + 1) % PRISM_POSITIONS.length;
    }
    this.ap -= cost;
    this.prismShiftFreeUsed = true;
    this.recomputeMicroclimate();
    this.addLog(
      `Shifted ${side === 'west' ? 'West' : 'East'} Roof Prism (${cost === 0 ? 'Free' : '1 Turn'}).`
    );
    return { ok: true };
  }

  plantSpecimen(x, y, plantId) {
    if (this.gameOver) return { ok: false, reason: 'Exhibition has concluded.' };
    const tile = this.getTile(x, y);
    const def = PLANTS[plantId];
    if (!tile || !def) return { ok: false, reason: 'Invalid bed.' };
    if (tile.isCistern) return { ok: false, reason: 'Cannot plant inside a Stone Cistern.' };
    if (this.getBargeAt(x, y)) return { ok: false, reason: 'A Heavy Barge occupies this bed.' };
    if (tile.plant) return { ok: false, reason: 'Bed already holds a specimen.' };
    if (tile.lantern) return { ok: false, reason: 'Bed holds a Steam Lantern.' };
    if (tile.floraCapstan) return { ok: false, reason: 'Bed holds a Flora Ratchet Capstan.' };
    if (this.ap < 1) return { ok: false, reason: 'No Brass Turns remaining.' };
    if (this.dew < def.costDew) return { ok: false, reason: `Need ${def.costDew} Dew.` };

    this.ap -= 1;
    this.dew -= def.costDew;
    tile.plant = {
      id: plantId,
      growth: 0,
      health: 2,
      maxHealth: 2,
    };
    this.recomputeMicroclimate();
    this.addLog(`Planted ${def.name} at (${x + 1}, ${y + 1}).`, 'good');
    return { ok: true };
  }

  placeBrassware(x, y, toolId) {
    if (this.gameOver) return { ok: false, reason: 'Exhibition has concluded.' };
    const tile = this.getTile(x, y);
    const tool = TOOLS[toolId];
    if (!tile || !tool) return { ok: false, reason: 'Invalid bed.' };
    if (tile.isCistern) return { ok: false, reason: 'Cannot build on a Stone Cistern.' };

    if (toolId === 'pipe_straight' || toolId === 'pipe_elbow') {
      const kind = toolId === 'pipe_straight' ? 'straight' : 'elbow';
      if (tile.pipe && tile.pipe.kind === kind) {
        if (this.ap < 1) return { ok: false, reason: 'No Brass Turns remaining to rotate pipe.' };
        tile.pipe.rot = (tile.pipe.rot + 1) % 4;
        this.ap -= 1;
        this.recomputeMicroclimate();
        this.addLog(`Rotated brass pipe at (${x + 1}, ${y + 1}).`);
        return { ok: true };
      }
      if (tile.pipe) return { ok: false, reason: 'Bed already has a different pipe.' };
      if (this.ap < 1) return { ok: false, reason: 'No Brass Turns remaining.' };
      if (this.brass < tool.costBrass) return { ok: false, reason: `Need ${tool.costBrass} Brass.` };
      this.ap -= 1;
      this.brass -= tool.costBrass;
      tile.pipe = { kind, rot: 0 };
      this.recomputeMicroclimate();
      this.addLog(`Installed ${tool.name} at (${x + 1}, ${y + 1}).`);
      return { ok: true };
    }

    if (toolId === 'steam_lantern') {
      if (tile.lantern) return { ok: false, reason: 'Steam Lantern already installed here.' };
      if (this.getBargeAt(x, y)) return { ok: false, reason: 'Push the Heavy Barge off this bed first.' };
      if (tile.plant) return { ok: false, reason: 'Clear the specimen before placing a Lantern.' };
      if (tile.floraCapstan) return { ok: false, reason: 'Bed holds a Flora Ratchet Capstan.' };
      if (this.ap < 1) return { ok: false, reason: 'No Brass Turns remaining.' };
      if (this.brass < tool.costBrass) return { ok: false, reason: `Need ${tool.costBrass} Brass.` };
      this.ap -= 1;
      this.brass -= tool.costBrass;
      tile.lantern = true;
      this.recomputeMicroclimate();
      this.addLog(`Lit Steam Lantern at (${x + 1}, ${y + 1}).`, 'good');
      return { ok: true };
    }

    if (toolId === 'flora_capstan') {
      if (tile.floraCapstan) {
        return this.crankFloraCapstan(x, y);
      }
      if (this.getBargeAt(x, y)) return { ok: false, reason: 'Push the Heavy Barge off this bed first.' };
      if (tile.plant) return { ok: false, reason: 'Clear the specimen before placing a Flora Ratchet.' };
      if (tile.lantern) return { ok: false, reason: 'Bed holds a Steam Lantern.' };
      if (this.ap < 1) return { ok: false, reason: 'No Brass Turns remaining.' };
      if (this.brass < tool.costBrass) return { ok: false, reason: `Need ${tool.costBrass} Brass.` };
      this.ap -= 1;
      this.brass -= tool.costBrass;
      const nearestBarge = this.findNearestUnmooredBarge(x, y);
      tile.floraCapstan = {
        notches: 0,
        angle: 0,
        targetAngle: 0,
        linkedBargeId: nearestBarge ? nearestBarge.id : null,
        cableBargeId: null,
        cableTimer: 0,
      };
      this.addLog(`Installed Pressed Flora Ratchet Capstan at (${x + 1}, ${y + 1}).`, 'good');
      return { ok: true };
    }

    if (toolId === 'mist_purge') {
      if (this.ap < 1) return { ok: false, reason: 'No Brass Turns remaining.' };
      this.ap -= 1;
      const hadBlight = tile.blight || tile.blightWarning;
      tile.blight = false;
      tile.blightSeverity = 0;
      tile.blightWarning = false;
      tile.manualMist = true;

      let dispersedCloud = false;
      for (let i = this.sporeClouds.length - 1; i >= 0; i--) {
        const c = this.sporeClouds[i];
        if (Math.hypot(c.x - (x + 0.5), c.y - (y + 0.5)) <= 1.1) {
          this.sporeClouds.splice(i, 1);
          this.prestige += 5;
          dispersedCloud = true;
          this.checkVictory();
        }
      }

      this.recomputeMicroclimate();
      this.addLog(
        dispersedCloud
          ? `Dispersed Spore-Drift Cloud at (${x + 1}, ${y + 1})! (+5 Prestige)`
          : hadBlight
          ? `Purged Blight & misted bed (${x + 1}, ${y + 1}).`
          : `Misted bed (${x + 1}, ${y + 1}) with warm steam.`,
        'good'
      );
      return { ok: true, dispersedCloud };
    }

    return { ok: false, reason: 'Select a bed or tool.' };
  }

  findNearestUnmooredBarge(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const b of this.barges) {
      if (b.moored) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  crankFloraCapstan(x, y) {
    if (this.gameOver) return { ok: false, reason: 'Exhibition has concluded.' };
    const tile = this.getTile(x, y);
    if (!tile || !tile.floraCapstan) return { ok: false, reason: 'No Flora Ratchet Capstan here.' };
    if (this.ap < 1) {
      this.emitSound(x + 0.5, y + 0.5, 3.6, 'Jammed Flora Ratchet');
      return { ok: false, reason: 'Jammed! No Brass Turns remaining — ratchet slipped!' };
    }

    // Prioritize the barge tethered by rope if aligned along N, E, S, W
    let targetBarge = null;
    let bestDist = Infinity;
    const linked = tile.floraCapstan.linkedBargeId
      ? this.barges.find((b) => b.id === tile.floraCapstan.linkedBargeId && !b.moored)
      : null;
    if (linked && (linked.x === x || linked.y === y)) {
      targetBarge = linked;
      bestDist = Math.abs(linked.x - x) + Math.abs(linked.y - y);
    } else {
      for (const d of DIRS) {
        for (let step = 1; step < Math.max(GRID_COLS, GRID_ROWS); step++) {
          const sx = x + d.dx * step;
          const sy = y + d.dy * step;
          if (!this.inBounds(sx, sy)) break;
          const b = this.getBargeAt(sx, sy);
          if (b && !b.moored) {
            if (step < bestDist) {
              bestDist = step;
              targetBarge = b;
            }
            break;
          }
        }
      }
    }

    if (!targetBarge) {
      this.emitSound(x + 0.5, y + 0.5, 3.6, 'Empty Ratchet Slip');
      return { ok: false, reason: 'Ratchet slipped! No aligned unmoored Heavy Barge.' };
    }
    if (bestDist <= 1) {
      this.emitSound(x + 0.5, y + 0.5, 3.4, 'Ratchet Bind');
      return { ok: false, reason: 'Heavy Barge is already adjacent to the winch.' };
    }

    const stepX = Math.sign(x - targetBarge.x);
    const stepY = Math.sign(y - targetBarge.y);
    const pullRes = this.tryPushBarge(targetBarge, stepX, stepY, { byRatchet: true });
    if (!pullRes.ok) {
      this.emitSound(x + 0.5, y + 0.5, 3.6, 'Ratchet Jam');
      return pullRes;
    }

    this.ap -= 1;
    const fc = tile.floraCapstan;
    fc.notches += 1;
    fc.targetAngle += Math.PI / 4;
    fc.linkedBargeId = targetBarge.id;
    fc.cableBargeId = targetBarge.id;
    fc.cableTimer = 0.85;
    this.emitSound(x + 0.5, y + 0.5, 3.1, 'Flora Ratchet');

    this.addLog(
      `Flora Ratchet (${x + 1}, ${y + 1}) reeled ${targetBarge.name} 1 tile closer!`,
      'good'
    );
    return { ok: true, moored: pullRes.moored, barge: targetBarge };
  }

  getNearestInteractable() {
    const px = this.player.x;
    const py = this.player.y;
    let best = null;
    let bestDist = 1.25;

    for (const sw of this.switches) {
      const d = Math.hypot(px - (sw.x + 0.5), py - (sw.y + 0.5));
      if (d <= bestDist) {
        bestDist = d;
        best = { kind: 'switch', item: sw };
      }
    }

    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (!this.grid[y][x].floraCapstan) continue;
        const d = Math.hypot(px - (x + 0.5), py - (y + 0.5));
        if (d < bestDist) {
          bestDist = d;
          best = { kind: 'flora_capstan', x, y };
        }
      }
    }

    return best;
  }

  activateNearbySwitch() {
    const target = this.getNearestInteractable();
    if (!target) {
      return { ok: false, reason: 'Walk near a Brass Capstan Switch or Flora Ratchet to press [E].' };
    }
    if (target.kind === 'switch') {
      const res = this.spinCapstan(target.item.capstanId, 1);
      if (res.ok) {
        target.item.flipped = !target.item.flipped;
        return { ok: true, kind: 'switch', sw: target.item };
      }
      return res;
    }
    const res = this.crankFloraCapstan(target.x, target.y);
    if (res.ok) {
      return { ...res, kind: 'flora_capstan' };
    }
    return res;
  }

  getSporeZoneAt(x, y) {
    return (
      this.sporeZones.find((z) => x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY) || null
    );
  }

  updateSporeClouds(dt) {
    const out = { contaminated: false };
    if (this.gameOver || !this.sporeClouds.length) return out;
    const cur = this.getCurrent(0);

    for (const c of this.sporeClouds) {
      if (c.touchCooldown > 0) c.touchCooldown = Math.max(0, c.touchCooldown - dt);
      const zone = this.sporeZones.find((z) => z.id === c.zoneId);
      if (!zone) continue;

      // Drift with stronger influence from active conservatory current in Level 2
      const curFactor = this.level === 2 ? 0.35 : 0.18;
      const dvx = c.vx + cur.dx * curFactor;
      const dvy = c.vy + cur.dy * curFactor;
      c.x += dvx * dt;
      c.y += dvy * dt;

      if (c.x < zone.minX + 0.4) {
        c.x = zone.minX + 0.4;
        c.vx = Math.abs(c.vx);
      } else if (c.x > zone.maxX + 0.6) {
        c.x = zone.maxX + 0.6;
        c.vx = -Math.abs(c.vx);
      }
      if (c.y < zone.minY + 0.4) {
        c.y = zone.minY + 0.4;
        c.vy = Math.abs(c.vy);
      } else if (c.y > zone.maxY + 0.6) {
        c.y = zone.maxY + 0.6;
        c.vy = -Math.abs(c.vy);
      }

      // Contaminate underlying bed & spread through selected area every 1.8s
      c.spreadTimer = (c.spreadTimer || 0) + dt;
      const tx = Math.floor(c.x);
      const ty = Math.floor(c.y);
      const tile = this.getTile(tx, ty);
      if (tile && !tile.isCistern && !tile.manualMist) {
        const hasPurifier =
          tile.plant &&
          (PLANTS[tile.plant.id].purifiesBlight || PLANTS[tile.plant.id].eatsBlight);
        if (!hasPurifier) {
          if (!tile.blight && !tile.blightWarning) {
            tile.blightWarning = true;
          } else if (c.spreadTimer >= 1.8) {
            if (tile.blightWarning) {
              tile.blightWarning = false;
              tile.blight = true;
              tile.blightSeverity = 1;
            }
            // Spread spore warning to 1 orthogonal neighbor inside the same selected zone
            for (const d of DIRS) {
              const nx = tx + d.dx;
              const ny = ty + d.dy;
              if (nx < zone.minX || nx > zone.maxX || ny < zone.minY || ny > zone.maxY) continue;
              const nt = this.getTile(nx, ny);
              if (nt && !nt.isCistern && !nt.blight && !nt.blightWarning && !nt.manualMist) {
                nt.blightWarning = true;
                break;
              }
            }
          }
        }
      }
      if (c.spreadTimer >= 1.8) {
        c.spreadTimer = 0;
      }

      // Check Botanist contact
      const pDist = Math.hypot(this.player.x - c.x, this.player.y - c.y);
      if (pDist < 0.52 && c.touchCooldown <= 0) {
        c.touchCooldown = 2.5;
        if (this.dew > 0) {
          this.dew -= 1;
          this.addLog('Spore-Drift Cloud contaminated your satchel! (-1 Dew)', 'bad');
        } else {
          this.prestige = Math.max(0, this.prestige - 2);
          this.addLog('Spore-Drift Cloud dazed you! (-2 Prestige)', 'bad');
        }
        out.contaminated = true;
      }
    }
    return out;
  }

  harvestPlant(x, y) {
    if (this.gameOver) return { ok: false, reason: 'Exhibition has concluded.' };
    const tile = this.getTile(x, y);
    if (!tile || !tile.plant) return { ok: false, reason: 'No specimen here.' };
    const def = PLANTS[tile.plant.id];
    if (tile.plant.growth < def.maxGrowth) {
      return { ok: false, reason: 'Specimen is not yet in Full Bloom.' };
    }

    this.prestige += def.harvestPrestige || 0;
    this.dew += def.harvestDew || 0;
    this.brass += def.harvestBrass || 0;
    tile.plant = null;
    this.recomputeMicroclimate();
    this.addLog(`Harvested ${def.name}! +${def.harvestPrestige} Prestige.`, 'good');
    this.checkVictory();
    return { ok: true, prestige: def.harvestPrestige };
  }

  uprootPlant(x, y) {
    const tile = this.getTile(x, y);
    if (!tile || !tile.plant) return { ok: false, reason: 'No specimen to clear.' };
    const def = PLANTS[tile.plant.id];
    tile.plant = null;
    this.recomputeMicroclimate();
    this.addLog(`Cleared ${def.name} from (${x + 1}, ${y + 1}).`);
    return { ok: true };
  }

  checkVictory() {
    if (!this.endlessMode && this.prestige >= this.targetPrestige) {
      this.gameOver = 'victory';
      this.addLog(
        this.level === 1
          ? 'Training Room Complete! Ready for the Royal Conservatory!'
          : 'Royal Exhibition Goal Reached! 100+ Prestige!',
        'good'
      );
    }
  }

  advanceCycle() {
    if (this.gameOver) return;
    const weather = this.getWeather(0);
    let prestigeGained = 0;
    let dewGained = 2;
    let brassGained = 1;

    // 1. Clockwork Pitchers eat blight on self & orthogonal neighbors
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const t = this.grid[y][x];
        if (t.plant && PLANTS[t.plant.id].eatsBlight) {
          const targets = [t, ...DIRS.map((d) => this.getTile(x + d.dx, y + d.dy)).filter(Boolean)];
          for (const target of targets) {
            if (target.blight) {
              target.blight = false;
              target.blightSeverity = 0;
              prestigeGained += 3;
              brassGained += 1;
              this.addLog(`Clockwork Pitcher devoured Blight at (${target.x + 1}, ${target.y + 1})!`, 'good');
            }
          }
        }
      }
    }

    // 2. Moon-Ferns purify orthogonal blight
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const t = this.grid[y][x];
        if (t.plant && PLANTS[t.plant.id].purifiesBlight) {
          for (const d of DIRS) {
            const nt = this.getTile(x + d.dx, y + d.dy);
            if (nt && nt.blight) {
              nt.blight = false;
              nt.blightSeverity = 0;
              this.addLog(`Moon-Fern purified Blight at (${nt.x + 1}, ${nt.y + 1}).`, 'good');
            }
          }
        }
      }
    }

    // 3. Plant growth & stress evaluation
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const t = this.grid[y][x];
        if (!t.plant) continue;
        const p = t.plant;
        const def = PLANTS[p.id];
        let damaged = false;
        let stalled = false;

        if (t.frosted) {
          p.health -= 1;
          damaged = true;
          this.addLog(`${def.name} chilled by Frost at (${x + 1}, ${y + 1})!`, 'bad');
        }
        if (t.blight) {
          p.health -= 1;
          damaged = true;
          this.addLog(`${def.name} damaged by Blight at (${x + 1}, ${y + 1})!`, 'bad');
        }
        if (def.needsShade && t.sunlit && weather.sunStrength >= 2) {
          p.health -= 1;
          damaged = true;
          this.addLog(`${def.name} scorched by High Noon at (${x + 1}, ${y + 1})!`, 'warn');
        }

        if (p.health <= 0) {
          t.plant = null;
          this.addLog(`${def.name} withered at (${x + 1}, ${y + 1}).`, 'bad');
          continue;
        }

        if (def.needsSun && !t.sunlit) stalled = true;
        if (def.needsShade && t.sunlit) stalled = true;
        if (def.needsWater && !t.moist) stalled = true;

        if (!damaged && !stalled) {
          if (p.growth < def.maxGrowth) {
            p.growth += 1;
            if (p.growth === def.maxGrowth) {
              this.addLog(`${def.name} reached Full Bloom at (${x + 1}, ${y + 1})!`, 'good');
            }
          } else {
            // Passive bloom yield
            prestigeGained += def.bloomPassivePrestige || 2;
            if (p.id === 'moon_fern') dewGained += 1;
          }
        }
      }
    }

    // 4. Unpurged blight escalates and cracks glass panes
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const t = this.grid[y][x];
        if (t.blight) {
          t.blightSeverity += 1;
          if (t.blightSeverity >= 2) {
            this.integrity = Math.max(0, this.integrity - 1);
            t.blight = false;
            t.blightSeverity = 0;
            this.addLog(`Festering Blight cracked a glass pane at (${x + 1}, ${y + 1})! (-1 Integrity)`, 'bad');
          }
        }
        if (t.blightWarning) {
          t.blightWarning = false;
          t.blight = true;
          t.blightSeverity = 1;
        }
      }
    }

    this.prestige += prestigeGained;
    this.dew += dewGained;
    this.brass += brassGained;

    // 5. Shifting water currents drift unmoored Heavy Barges (2 tiles in fast Level 2 currents)
    const driftSteps = this.level === 2 ? 2 : 1;
    for (const b of this.barges) {
      if (b.moored) continue;
      let drifted = false;
      let lastCur = null;
      for (let step = 0; step < driftSteps; step++) {
        if (b.moored) break;
        const bt = this.getTile(b.x, b.y);
        if (!bt || !bt.current) break;
        lastCur = bt.current;
        const drift = this.tryPushBarge(b, bt.current.dx, bt.current.dy, { fromCurrent: true });
        if (drift.ok) drifted = true;
        else break;
      }
      if (drifted && lastCur) {
        this.addLog(
          `${lastCur.icon} Fast ${lastCur.name} current drifted ${b.name} to (${b.x + 1}, ${b.y + 1}).`,
          b.moored ? 'good' : 'info'
        );
      }
    }

    // Clear temporary mist & advance cycle
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        this.grid[y][x].manualMist = false;
      }
    }

    this.cycle += 1;
    this.ap = this.maxAp;
    this.prismShiftFreeUsed = false;

    // Telegraph new Blight Spores on outer perimeter beds (Level 2+)
    const sporeCount = this.level === 1 ? 0 : this.cycle >= 7 ? 3 : 2;
    const edgeCandidates = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const isEdge = x === 0 || x === GRID_COLS - 1 || y === 0 || y === GRID_ROWS - 1;
        const t = this.grid[y][x];
        if (isEdge && !t.isCistern && !t.blight && !t.blightWarning) {
          edgeCandidates.push(t);
        }
      }
    }
    for (let i = 0; i < sporeCount && edgeCandidates.length > 0; i++) {
      const idx = Math.floor(Math.random() * edgeCandidates.length);
      const chosen = edgeCandidates.splice(idx, 1)[0];
      chosen.blightWarning = true;
      this.addLog(`Blight Spores sighted on glass pane (${chosen.x + 1}, ${chosen.y + 1}).`, 'warn');
    }

    this.recomputeMicroclimate();

    if (this.integrity <= 0) {
      this.gameOver = 'defeat';
      this.addLog('The conservatory glass shattered from unchecked Blight!', 'bad');
    } else if (!this.endlessMode && this.prestige >= this.targetPrestige) {
      this.gameOver = 'victory';
      this.addLog(
        this.level === 1
          ? 'Training Room Complete! Ready for the Royal Conservatory!'
          : 'Royal Exhibition Triumph! 100+ Prestige achieved!',
        'good'
      );
    } else if (!this.endlessMode && this.cycle > MAX_CYCLES) {
      this.gameOver = 'defeat';
      this.addLog(`Cycle ${MAX_CYCLES} ended before reaching ${this.targetPrestige} Prestige.`, 'bad');
    } else {
      const nextW = this.getWeather(0);
      this.addLog(`Cycle ${this.cycle}: ${nextW.name}. (+${dewGained} Dew, +${brassGained} Brass)`);
    }
  }
}
