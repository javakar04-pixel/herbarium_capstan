(() => {
const HC = (globalThis.HC = globalThis.HC || {});
const { DIRS, LEVELS } = HC;

class GameEngine {
  constructor() {
    this.loadLevel(1);
  }

  loadLevel(levelId = 1) {
    const def = LEVELS[levelId] || LEVELS[1];
    this.levelId = def.id;
    this.level = def;
    this.rows = def.layout.length;
    this.cols = def.layout[0].length;
    this.status = 'playing'; // 'playing' | 'paused' | 'victory' | 'defeat'
    this.failReason = '';
    this.elapsed = 0;
    this.integrity = 3;
    this.maxIntegrity = 3;
    this.playerHurtCooldown = 0;

    // Build tile grid
    this.grid = [];
    for (let y = 0; y < this.rows; y++) {
      const row = [];
      for (let x = 0; x < this.cols; x++) {
        const ch = def.layout[y][x];
        const type =
          ch === 'W'
            ? 'wall'
            : ch === '~'
            ? 'canal'
            : ch === 'B'
            ? 'bridge'
            : ch === 'P'
            ? 'planter'
            : ch === 'D'
            ? 'dock'
            : 'walkway';
        row.push({
          x,
          y,
          type,
          contamination: 0,
        });
      }
      this.grid.push(row);
    }

    this.player = {
      x: def.playerStart.x,
      y: def.playerStart.y,
      facing: 'right',
      moving: false,
      walkPhase: 0,
      speed: 3.8,
      radius: 0.24,
    };

    this.barges = def.barges.map((b) => ({
      ...b,
      drawX: b.x,
      drawY: b.y,
      docked: false,
    }));

    this.capstans = def.capstans.map((c) => ({
      ...c,
      pullDirIndex: c.defaultDir ?? 1,
      connectedBargeId: null,
      ratchetAngle: 0,
      targetRatchetAngle: 0,
      pullTimer: 0,
    }));

    this.sentries = def.sentries.map((s) => ({
      ...s,
      homeY: s.y,
      homeX: s.x,
      facingAngle: s.dir > 0 ? 0 : Math.PI,
      state: 'patrol', // 'patrol' | 'suspicious' | 'alert'
      alertTimer: 0,
      targetX: s.x,
      targetY: s.y,
      cooldown: 0,
    }));

    this.currentIndex = 0;
    this.currentTimer = def.currents[0].duration;

    this.sporeZones = def.sporeZones.map((z) => ({
      ...z,
      contamination: 12,
      blocked: false,
    }));

    this.soundRipples = [];
    this.logs = [];
    this.addLog(`${def.name} initialized. Haul all barges to their docks!`, 'good');
  }

  addLog(text, tone = 'info') {
    this.logs.unshift({ time: Math.floor(this.elapsed), text, tone });
    if (this.logs.length > 24) this.logs.pop();
  }

  inBounds(x, y) {
    return x >= 0 && x < this.cols && y >= 0 && y < this.rows;
  }

  getTile(x, y) {
    if (!this.inBounds(x, y)) return null;
    return this.grid[y][x];
  }

  getCurrent() {
    return this.level.currents[this.currentIndex];
  }

  getCapstanAt(x, y) {
    return this.capstans.find((c) => c.x === x && c.y === y) || null;
  }

  getBargeAt(x, y, excludeId = null) {
    return this.barges.find((b) => b.x === x && b.y === y && b.id !== excludeId) || null;
  }

  isWalkableForPlayer(tx, ty) {
    const t = this.getTile(tx, ty);
    if (!t) return false;
    if (t.type !== 'walkway' && t.type !== 'bridge') return false;
    if (this.getCapstanAt(tx, ty)) return false;
    if (t.contamination >= 70) return false;
    return true;
  }

  isNavigableForBarge(nx, ny, excludeBargeId = null) {
    const t = this.getTile(nx, ny);
    if (!t) return false;
    if (t.type !== 'canal' && t.type !== 'bridge' && t.type !== 'dock') return false;
    if (this.getBargeAt(nx, ny, excludeBargeId)) return false;
    return true;
  }

  getNearestCapstan() {
    let best = null;
    let bestDist = 1.55;
    for (const c of this.capstans) {
      const d = Math.hypot(this.player.x - (c.x + 0.5), this.player.y - (c.y + 0.5));
      if (d <= bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  movePlayer(dx, dy, dt) {
    if (this.status !== 'playing') {
      this.player.moving = false;
      return;
    }
    if (dx === 0 && dy === 0) {
      this.player.moving = false;
      return;
    }
    const len = Math.hypot(dx, dy);
    const nx = dx / len;
    const ny = dy / len;
    const r = this.player.radius;

    // Sub-step to prevent tunneling on large dt
    const steps = Math.max(1, Math.ceil((this.player.speed * dt) / 0.15));
    const subDt = dt / steps;

    for (let i = 0; i < steps; i++) {
      // X axis
      const nextX = this.player.x + nx * this.player.speed * subDt;
      const minTY = Math.floor(this.player.y - r + 0.04);
      const maxTY = Math.floor(this.player.y + r - 0.04);
      const checkTX = nx > 0 ? Math.floor(nextX + r) : Math.floor(nextX - r);
      let blockedX = false;
      for (let ty = minTY; ty <= maxTY; ty++) {
        if (!this.isWalkableForPlayer(checkTX, ty)) {
          blockedX = true;
          break;
        }
      }
      if (!blockedX) this.player.x = nextX;

      // Y axis
      const nextY = this.player.y + ny * this.player.speed * subDt;
      const minTX = Math.floor(this.player.x - r + 0.04);
      const maxTX = Math.floor(this.player.x + r - 0.04);
      const checkTY = ny > 0 ? Math.floor(nextY + r) : Math.floor(nextY - r);
      let blockedY = false;
      for (let tx = minTX; tx <= maxTX; tx++) {
        if (!this.isWalkableForPlayer(tx, checkTY)) {
          blockedY = true;
          break;
        }
      }
      if (!blockedY) this.player.y = nextY;
    }

    this.player.moving = true;
    this.player.walkPhase += dt * 11;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.player.facing = dx > 0 ? 'right' : 'left';
    } else {
      this.player.facing = dy > 0 ? 'down' : 'up';
    }
  }

  cycleCapstanDir() {
    if (this.status !== 'playing') return { ok: false, reason: 'Game is not active.' };
    const cap = this.getNearestCapstan();
    if (!cap) return { ok: false, reason: 'Stand near a Capstan to change pull direction.' };
    cap.pullDirIndex = (cap.pullDirIndex + 1) % DIRS.length;
    const dir = DIRS[cap.pullDirIndex];
    this.addLog(`${cap.name} pull direction set to ${dir.label}.`);
    return { ok: true, capstan: cap, dir };
  }

  disconnectNearestCapstan() {
    if (this.status !== 'playing') return { ok: false, reason: 'Game is not active.' };
    const cap = this.getNearestCapstan();
    if (!cap) return { ok: false, reason: 'Stand near a Capstan to disconnect rope.' };
    if (!cap.connectedBargeId) return { ok: false, reason: `${cap.name} has no rope connected.` };
    cap.connectedBargeId = null;
    this.addLog(`Disconnected rope from ${cap.name}.`);
    return { ok: true, capstan: cap };
  }

  interactNearestCapstan() {
    if (this.status !== 'playing') return { ok: false, reason: 'Game is not active.' };
    const cap = this.getNearestCapstan();
    if (!cap) {
      return { ok: false, reason: 'Walk near a Pressed-Flora Capstan and press [E].' };
    }

    // 1. Connect rope if not connected
    if (!cap.connectedBargeId) {
      let bestBarge = null;
      let bestDist = Infinity;
      for (const b of this.barges) {
        if (b.docked) continue;
        const dist = Math.hypot(b.x - cap.x, b.y - cap.y);
        if (dist <= cap.reach && dist < bestDist) {
          bestDist = dist;
          bestBarge = b;
        }
      }
      if (!bestBarge) {
        this.emitSound(cap.x + 0.5, cap.y + 0.5, 4.0, true);
        this.addLog(`${cap.name}: No barge within ${cap.reach}m rope reach!`, 'warn');
        return { ok: false, loud: true, reason: `No undocked barge within rope reach (${cap.reach} tiles)!` };
      }
      cap.connectedBargeId = bestBarge.id;
      this.addLog(`Connected ${cap.name} rope to ${bestBarge.name}.`, 'good');
      return { ok: true, action: 'connect', capstan: cap, barge: bestBarge };
    }

    // 2. Pull connected barge in selected direction
    const barge = this.barges.find((b) => b.id === cap.connectedBargeId);
    if (!barge || barge.docked) {
      cap.connectedBargeId = null;
      return { ok: false, reason: 'Connected barge is already docked.' };
    }

    const dist = Math.hypot(barge.x - cap.x, barge.y - cap.y);
    if (dist > cap.reach + 0.2) {
      cap.connectedBargeId = null;
      this.emitSound(cap.x + 0.5, cap.y + 0.5, 4.2, true);
      this.addLog(`Rope snapped! ${barge.name} drifted out of reach.`, 'warn');
      return { ok: false, loud: true, reason: 'Barge out of rope reach — rope snapped!' };
    }

    const dir = DIRS[cap.pullDirIndex];
    const cur = this.getCurrent();

    // Strong opposing current blocks manual cranking
    if (cur.strength >= 2 && dir.dx === -cur.dx && dir.dy === -cur.dy) {
      this.emitSound(cap.x + 0.5, cap.y + 0.5, 4.4, true);
      this.addLog(`${cap.name}: Opposing ${cur.name} blocked pull!`, 'warn');
      return {
        ok: false,
        loud: true,
        reason: `Strong ${cur.name} blocks pulling ${dir.label}! Wait for current to shift.`,
      };
    }

    const nx = barge.x + dir.dx;
    const ny = barge.y + dir.dy;
    if (!this.isNavigableForBarge(nx, ny, barge.id)) {
      this.emitSound(cap.x + 0.5, cap.y + 0.5, 4.2, true);
      this.addLog(`${cap.name}: Canal blocked in direction ${dir.label}!`, 'warn');
      return {
        ok: false,
        loud: true,
        reason: `Cannot pull ${dir.label} — canal wall or another barge blocks the way!`,
      };
    }

    // Perform pull
    barge.x = nx;
    barge.y = ny;
    cap.targetRatchetAngle += Math.PI / 3;
    cap.pullTimer = 0.55;
    this.emitSound(cap.x + 0.5, cap.y + 0.5, 3.0, false);

    // Check dock arrival
    if (barge.x === barge.dockX && barge.y === barge.dockY) {
      barge.docked = true;
      cap.connectedBargeId = null;
      this.addLog(`${barge.name} docked at destination!`, 'good');
      this.checkVictory();
      return { ok: true, action: 'pull', moored: true, capstan: cap, barge };
    }

    // If barge moves out of reach after pull, unhook cleanly
    if (Math.hypot(barge.x - cap.x, barge.y - cap.y) > cap.reach + 0.2) {
      cap.connectedBargeId = null;
      this.addLog(`${barge.name} moved to canal junction; rope unhooked.`);
    } else {
      this.addLog(`${cap.name} hauled ${barge.name} ${dir.label}.`);
    }

    return { ok: true, action: 'pull', moored: false, capstan: cap, barge };
  }

  emitSound(x, y, radius, isError = false) {
    this.soundRipples.push({
      x,
      y,
      maxRadius: radius,
      age: 0,
      duration: 0.7,
      isError,
    });

    const effective = radius + (isError ? 1.1 : 0);
    let alerted = false;
    for (const s of this.sentries) {
      if (s.cooldown > 0) continue;
      const dist = Math.hypot(s.x - x, s.y - y);
      if (dist <= effective + s.hearRadius * 0.5) {
        const wasCalm = s.state === 'patrol';
        s.state = dist <= effective || isError ? 'alert' : 'suspicious';
        s.alertTimer = s.state === 'alert' ? 3.5 : 2.0;
        s.targetX = Math.max(1.2, Math.min(this.cols - 1.2, x));
        s.targetY = s.homeY; // Patrols stay on walkable central walkway axis
        alerted = true;
        if (wasCalm) {
          this.addLog(
            isError
              ? `⚠ Loud mechanical clank alerted ${s.name}!`
              : `⚠ ${s.name} heard capstan operation!`,
            'warn'
          );
        }
      }
    }
    return alerted;
  }

  checkVictory() {
    if (this.barges.every((b) => b.docked)) {
      this.status = 'victory';
      this.addLog(`${this.level.name} Complete!`, 'good');
    }
  }

  update(dt) {
    if (this.status !== 'playing') return { event: null };
    this.elapsed += dt;
    if (this.playerHurtCooldown > 0) {
      this.playerHurtCooldown = Math.max(0, this.playerHurtCooldown - dt);
    }

    // 1. Interpolate barge & ratchet animations
    for (const b of this.barges) {
      const rate = Math.min(1, dt * 10);
      b.drawX += (b.x - b.drawX) * rate;
      b.drawY += (b.y - b.drawY) * rate;
    }
    for (const c of this.capstans) {
      c.ratchetAngle += (c.targetRatchetAngle - c.ratchetAngle) * Math.min(1, dt * 12);
      if (c.pullTimer > 0) c.pullTimer = Math.max(0, c.pullTimer - dt);
    }

    // 2. Sound ripples
    for (let i = this.soundRipples.length - 1; i >= 0; i--) {
      this.soundRipples[i].age += dt;
      if (this.soundRipples[i].age >= this.soundRipples[i].duration) {
        this.soundRipples.splice(i, 1);
      }
    }

    // 3. Water Current cycle & barge drift
    this.currentTimer -= dt;
    if (this.currentTimer <= 0) {
      const activeCur = this.getCurrent();
      if (activeCur.strength > 0) {
        for (const b of this.barges) {
          if (b.docked) continue;
          const nx = b.x + activeCur.dx;
          const ny = b.y + activeCur.dy;
          if (this.isNavigableForBarge(nx, ny, b.id)) {
            b.x = nx;
            b.y = ny;
            if (b.x === b.dockX && b.y === b.dockY) {
              b.docked = true;
              this.addLog(`${b.name} drifted into dock!`, 'good');
              this.checkVictory();
            }
          }
        }
        // Check if any connected rope snapped due to drift
        for (const c of this.capstans) {
          if (!c.connectedBargeId) continue;
          const b = this.barges.find((bg) => bg.id === c.connectedBargeId);
          if (!b || b.docked || Math.hypot(b.x - c.x, b.y - c.y) > c.reach + 0.2) {
            c.connectedBargeId = null;
          }
        }
      }

      this.currentIndex = (this.currentIndex + 1) % this.level.currents.length;
      const nextCur = this.getCurrent();
      this.currentTimer = nextCur.duration;
      this.addLog(`Water current shifted: ${nextCur.icon} ${nextCur.name}`);
    }

    // 4. Sentries patrol & investigation
    let outEvent = null;
    for (const s of this.sentries) {
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);

      if (s.state === 'alert' || s.state === 'suspicious') {
        s.alertTimer -= dt;
        const dx = s.targetX - s.x;
        const speed = s.state === 'alert' ? s.alertSpeed : s.speed;
        if (Math.abs(dx) > 0.12) {
          const step = Math.min(Math.abs(dx), speed * dt) * Math.sign(dx);
          s.x = Math.max(s.min, Math.min(s.max, s.x + step));
          s.facingAngle = step > 0 ? 0 : Math.PI;
        }

        const pDist = Math.hypot(this.player.x - s.x, this.player.y - s.y);
        if (s.state === 'alert' && pDist < 0.72 && this.playerHurtCooldown <= 0) {
          this.playerHurtCooldown = 2.4;
          s.cooldown = 2.0;
          s.state = 'patrol';
          this.integrity -= 1;
          this.addLog(`Caught by ${s.name}! (-1 Stealth Integrity)`, 'bad');
          outEvent = 'sentry_catch';
          if (this.integrity <= 0) {
            this.status = 'defeat';
            this.failReason = `Intercepted by ${s.name} on the conservatory walkway!`;
            return { event: 'defeat' };
          }
        }

        if (s.alertTimer <= 0) {
          s.state = 'patrol';
        }
      } else {
        s.x += s.dir * s.speed * dt;
        if (s.x >= s.max) {
          s.x = s.max;
          s.dir = -1;
        } else if (s.x <= s.min) {
          s.x = s.min;
          s.dir = 1;
        }
        s.facingAngle = s.dir > 0 ? 0 : Math.PI;
      }
    }

    // 5. Green Spore-Drift contamination spread
    let maxContam = 0;
    for (const z of this.sporeZones) {
      z.contamination = Math.min(100, z.contamination + z.rate * dt);
      maxContam = Math.max(maxContam, z.contamination);
      const wasBlocked = z.blocked;
      z.blocked = z.contamination >= 70;
      if (!wasBlocked && z.blocked) {
        this.addLog(`☣ ${z.name} reached 70% — walkway blocked!`, 'warn');
      }
      for (let y = z.minY; y <= z.maxY; y++) {
        for (let x = z.minX; x <= z.maxX; x++) {
          const t = this.getTile(x, y);
          if (t && (t.type === 'walkway' || t.type === 'bridge')) {
            t.contamination = z.contamination;
          }
        }
      }
    }

    if (maxContam >= 100) {
      this.status = 'defeat';
      this.failReason = 'Green Spore-Drift Contamination overran the conservatory!';
      return { event: 'defeat' };
    }

    return { event: outEvent };
  }
}

HC.GameEngine = GameEngine;
})();
