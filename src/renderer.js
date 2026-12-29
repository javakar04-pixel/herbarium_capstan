(() => {
const HC = (globalThis.HC = globalThis.HC || {});
const { DIRS } = HC;

class ConservatoryRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.tileSize = 56;
    this.boardX = 0;
    this.boardY = 0;
    this.boardW = 0;
    this.boardH = 0;

    this.motes = Array.from({ length: 40 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.015,
      vy: -0.008 - Math.random() * 0.012,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = 28;
    const padY = 26;
    const availW = Math.max(200, rect.width - padX * 2);
    const availH = Math.max(200, rect.height - padY * 2);
    this.tileSize = Math.max(36, Math.floor(Math.min(availW / this.engine.cols, availH / this.engine.rows)));
    this.boardW = this.tileSize * this.engine.cols;
    this.boardH = this.tileSize * this.engine.rows;
    this.boardX = Math.floor((rect.width - this.boardW) / 2);
    this.boardY = Math.floor((rect.height - this.boardH) / 2);
  }

  draw(now) {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const t = now * 0.001;
    const theme = this.engine.level.theme;

    ctx.clearRect(0, 0, w, h);

    // 1. Conservatory Glasshouse Backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.15, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, theme.bgTop);
    bg.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Iron roof arches
    ctx.save();
    ctx.strokeStyle = 'rgba(170, 225, 205, 0.07)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 5; i++) {
      const rx = (w / 5) * i;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.quadraticCurveTo(w * 0.5, h * 0.15, rx, h);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Map Tiles (Walkways, Canals, Docks, Planters, Glass Walls)
    this.drawGrid(ctx, t, theme);

    // 3. Green Spore-Drift Contamination Zones
    this.drawSporeZones(ctx, t);

    // 4. Heavy Barges & Bridges (Barges pass under bridges!)
    this.drawBarges(ctx, t);
    this.drawBridges(ctx);

    // 5. Pressed-Flora Capstans & Braided Ropes
    this.drawRopes(ctx, t);
    this.drawCapstans(ctx, t);

    // 6. Sound Ripples, Acoustic Sentries & Royal Botanist
    this.drawSoundRipples(ctx);
    this.drawSentries(ctx, t);
    this.drawPlayer(ctx, t);
    this.drawCapstanPrompt(ctx, t);

    // 7. Ambient Floating Motes
    this.drawMotes(ctx, w, h, t);
  }

  drawGrid(ctx, t, theme) {
    const s = this.tileSize;
    const cur = this.engine.getCurrent();

    for (let y = 0; y < this.engine.rows; y++) {
      for (let x = 0; x < this.engine.cols; x++) {
        const tile = this.engine.grid[y][x];
        const px = this.boardX + x * s;
        const py = this.boardY + y * s;

        if (tile.type === 'wall') {
          ctx.fillStyle = '#152520';
          ctx.fillRect(px, py, s, s);
          ctx.fillStyle = 'rgba(155, 225, 210, 0.12)';
          ctx.fillRect(px + 3, py + 3, s - 6, s - 6);
          ctx.strokeStyle = '#2d473e';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
        } else if (tile.type === 'canal' || tile.type === 'bridge' || tile.type === 'dock') {
          const grad = ctx.createLinearGradient(px, py, px, py + s);
          grad.addColorStop(0, theme.canal);
          grad.addColorStop(1, theme.canalDeep);
          ctx.fillStyle = grad;
          ctx.fillRect(px, py, s, s);

          // Animated water current chevrons
          if (cur.strength > 0) {
            this.drawCurrentFlow(ctx, px, py, s, cur, t);
          }

          if (tile.type === 'dock') {
            this.drawDock(ctx, px, py, s, x, y, t);
          }
        } else if (tile.type === 'walkway') {
          ctx.fillStyle = theme.walkway;
          ctx.fillRect(px, py, s, s);
          ctx.strokeStyle = theme.walkwayTrim;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
          // Plank lines
          ctx.beginPath();
          ctx.moveTo(px + 2, py + s * 0.33);
          ctx.lineTo(px + s - 2, py + s * 0.33);
          ctx.moveTo(px + 2, py + s * 0.66);
          ctx.lineTo(px + s - 2, py + s * 0.66);
          ctx.stroke();
        } else if (tile.type === 'planter') {
          ctx.fillStyle = theme.walkway;
          ctx.fillRect(px, py, s, s);
          ctx.fillStyle = '#1b3b2d';
          ctx.strokeStyle = '#7d5f24';
          ctx.lineWidth = 2;
          this.roundRect(ctx, px + 4, py + 4, s - 8, s - 8, 7);
          ctx.fill();
          ctx.stroke();
          this.drawAnimatedPlant(ctx, px + s / 2, py + s / 2, s, x, y, t);
        }
      }
    }
  }

  drawCurrentFlow(ctx, px, py, s, cur, t) {
    const cx = px + s / 2;
    const cy = py + s / 2;
    const angle = Math.atan2(cur.dy, cur.dx);
    const speed = cur.strength >= 2 ? 2.2 : 1.1;
    const flow = (t * speed) % 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.rect(-s * 0.44, -s * 0.38, s * 0.88, s * 0.76);
    ctx.clip();

    ctx.strokeStyle = cur.strength >= 2 ? 'rgba(130, 240, 255, 0.45)' : 'rgba(120, 220, 240, 0.28)';
    ctx.lineWidth = cur.strength >= 2 ? 2.2 : 1.6;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const ox = (i + flow) * s * 0.45 - s * 0.15;
      ctx.beginPath();
      ctx.moveTo(ox - 5, -5);
      ctx.lineTo(ox + 2, 0);
      ctx.lineTo(ox - 5, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDock(ctx, px, py, s, x, y, t) {
    const docked = this.engine.barges.some((b) => b.dockX === x && b.dockY === y && b.docked);
    const pulse = 0.65 + 0.3 * Math.sin(t * 3);
    ctx.save();
    ctx.strokeStyle = docked ? '#6ee8a8' : `rgba(242, 207, 126, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    this.roundRect(ctx, px + 4, py + 4, s - 8, s - 8, 6);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = docked ? '#6ee8a8' : `rgba(242, 207, 126, ${0.75 * pulse})`;
    ctx.font = `bold ${Math.max(12, Math.floor(s * 0.28))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(docked ? '✓' : '⚓', px + s / 2, py + s / 2);
    ctx.restore();
  }

  drawAnimatedPlant(ctx, cx, cy, s, x, y, t) {
    const sway = Math.sin(t * 2.1 + x * 0.8 + y * 0.6) * 2.8;
    const r = s * 0.26;
    ctx.save();
    ctx.translate(cx, cy);

    // Fern leaves
    ctx.strokeStyle = '#42c48c';
    ctx.lineWidth = 2.5;
    for (const dir of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.7);
      ctx.quadraticCurveTo(dir * r * 0.9, 0, dir * r * 0.7 + sway * 0.6, -r * 0.85);
      ctx.stroke();
    }

    // Center blossom
    ctx.fillStyle = (x + y) % 2 === 0 ? '#ff9d54' : '#f7d66b';
    ctx.beginPath();
    ctx.arc(sway * 0.25, -r * 0.15, Math.max(3.5, s * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBridges(ctx) {
    const s = this.tileSize;
    for (let y = 0; y < this.engine.rows; y++) {
      for (let x = 0; x < this.engine.cols; x++) {
        if (this.engine.grid[y][x].type !== 'bridge') continue;
        const px = this.boardX + x * s;
        const py = this.boardY + y * s;
        ctx.save();
        ctx.fillStyle = '#735334';
        ctx.fillRect(px + 2, py + 4, s - 4, s - 8);
        ctx.strokeStyle = '#d4a84b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 2, py + 5);
        ctx.lineTo(px + s - 2, py + 5);
        ctx.moveTo(px + 2, py + s - 5);
        ctx.lineTo(px + s - 2, py + s - 5);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawSporeZones(ctx, t) {
    const s = this.tileSize;
    for (const z of this.engine.sporeZones) {
      const zx = this.boardX + z.minX * s + 2;
      const zy = this.boardY + z.minY * s + 2;
      const zw = (z.maxX - z.minX + 1) * s - 4;
      const zh = (z.maxY - z.minY + 1) * s - 4;
      const alpha = 0.08 + (z.contamination / 100) * 0.34;

      ctx.save();
      ctx.fillStyle = z.blocked
        ? `rgba(72, 235, 118, ${alpha + 0.12})`
        : `rgba(64, 215, 108, ${alpha})`;
      this.roundRect(ctx, zx, zy, zw, zh, 8);
      ctx.fill();

      ctx.strokeStyle = z.blocked ? '#6eff9b' : 'rgba(90, 235, 130, 0.55)';
      ctx.lineWidth = z.blocked ? 2.2 : 1.4;
      ctx.setLineDash([5, 4]);
      this.roundRect(ctx, zx, zy, zw, zh, 8);
      ctx.stroke();
      ctx.setLineDash([]);

      // Drifting green spore motes
      ctx.fillStyle = 'rgba(135, 255, 165, 0.75)';
      for (let i = 0; i < 6; i++) {
        const mx = zx + ((Math.sin(t * 0.9 + i * 1.7) * 0.5 + 0.5) * (zw - 12)) + 6;
        const my = zy + ((Math.cos(t * 1.1 + i * 2.1) * 0.5 + 0.5) * (zh - 12)) + 6;
        ctx.beginPath();
        ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = z.blocked ? '#a8ffbf' : '#8ce8a8';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        z.blocked ? `☣ BLOCKED (${Math.floor(z.contamination)}%)` : `☣ ${Math.floor(z.contamination)}%`,
        zx + 6,
        zy + 13
      );
      ctx.restore();
    }
  }

  drawBarges(ctx, t) {
    const s = this.tileSize;
    for (const b of this.engine.barges) {
      const px = this.boardX + b.drawX * s;
      const py = this.boardY + b.drawY * s;
      const pad = Math.max(5, s * 0.1);
      const bx = px + pad;
      const by = py + pad;
      const bw = s - pad * 2;
      const bh = s - pad * 2;

      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      this.roundRect(ctx, bx + 2, by + 4, bw, bh, 7);
      ctx.fill();

      ctx.fillStyle = b.docked ? '#2c5442' : '#2a3633';
      ctx.strokeStyle = b.docked ? '#7cf2b2' : '#d4a84b';
      ctx.lineWidth = b.docked ? 2.5 : 2;
      this.roundRect(ctx, bx, by, bw, bh, 7);
      ctx.fill();
      ctx.stroke();

      // Cargo crate
      ctx.fillStyle = b.color;
      ctx.strokeStyle = '#f2cf7e';
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, bx + bw * 0.2, by + bh * 0.2, bw * 0.6, bh * 0.6, 4);
      ctx.fill();
      ctx.stroke();

      if (b.docked) {
        ctx.fillStyle = '#a6ffd0';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓', bx + bw / 2, by + bh / 2);
      }
      ctx.restore();
    }
  }

  drawRopes(ctx, t) {
    const s = this.tileSize;
    for (const c of this.engine.capstans) {
      if (!c.connectedBargeId) continue;
      const b = this.engine.barges.find((bg) => bg.id === c.connectedBargeId);
      if (!b) continue;

      const sx = this.boardX + (c.x + 0.5) * s;
      const sy = this.boardY + (c.y + 0.5) * s;
      const tx = this.boardX + (b.drawX + 0.5) * s;
      const ty = this.boardY + (b.drawY + 0.5) * s;
      const dist = Math.hypot(tx - sx, ty - sy);
      const taut = c.pullTimer > 0;
      const sag = taut ? 0 : Math.min(20, dist * 0.12) + Math.sin(t * 2) * 1.5;

      ctx.save();
      ctx.strokeStyle = taut ? '#ffe28a' : '#c49d5a';
      ctx.lineWidth = taut ? 3.2 : 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + tx) / 2, (sy + ty) / 2 + sag, tx, ty);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(70, 46, 18, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawCapstans(ctx, t) {
    const s = this.tileSize;
    const nearCap = this.engine.getNearestCapstan();

    for (const c of this.engine.capstans) {
      const cx = this.boardX + (c.x + 0.5) * s;
      const cy = this.boardY + (c.y + 0.5) * s;
      const r = Math.max(12, s * 0.34);
      const isNear = nearCap && nearCap.id === c.id;

      ctx.save();

      // Show rope reach ring when player is near
      if (isNear) {
        ctx.strokeStyle = 'rgba(242, 207, 126, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, c.reach * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.translate(cx, cy);

      // Baseplate
      ctx.fillStyle = '#1b2622';
      ctx.strokeStyle = isNear ? '#ffe28a' : '#7d5f24';
      ctx.lineWidth = isNear ? 2.2 : 1.5;
      this.roundRect(ctx, -r * 1.05, -r * 1.05, r * 2.1, r * 2.1, 6);
      ctx.fill();
      ctx.stroke();

      // Rotating 8-tooth ratchet wheel
      ctx.save();
      ctx.rotate(c.ratchetAngle);
      ctx.fillStyle = '#b98932';
      ctx.strokeStyle = '#f2cf7e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI * 2) / 8;
        const a1 = a0 + (Math.PI * 2) / 17;
        if (i === 0) ctx.moveTo(Math.cos(a0) * r * 0.72, Math.sin(a0) * r * 0.72);
        else ctx.lineTo(Math.cos(a0) * r * 0.72, Math.sin(a0) * r * 0.72);
        ctx.lineTo(Math.cos(a0) * r * 0.98, Math.sin(a0) * r * 0.98);
        ctx.lineTo(Math.cos(a1) * r * 0.72, Math.sin(a1) * r * 0.72);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Pressed Flora glass center
      ctx.fillStyle = '#16382d';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7ce6b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.28);
      ctx.lineTo(0, -r * 0.28);
      ctx.moveTo(-r * 0.18, 0);
      ctx.lineTo(r * 0.18, -r * 0.12);
      ctx.stroke();

      // Pull direction indicator arrow
      const dir = DIRS[c.pullDirIndex];
      ctx.fillStyle = c.connectedBargeId ? '#6effb3' : '#ffe28a';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dir.short, dir.dx * (r + 9), dir.dy * (r + 9));

      ctx.restore();
    }
  }

  drawCapstanPrompt(ctx, t) {
    const cap = this.engine.getNearestCapstan();
    if (!cap) return;
    const s = this.tileSize;
    const cx = this.boardX + (cap.x + 0.5) * s;
    const cy = this.boardY + cap.y * s - 10 + Math.sin(t * 5) * 2;
    const dir = DIRS[cap.pullDirIndex];
    const label = cap.connectedBargeId ? `[E] Pull ${dir.short} · [R] Dir` : '[E] Connect Rope';

    ctx.save();
    ctx.font = 'bold 11px sans-serif';
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(10, 24, 20, 0.94)';
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 1.4;
    this.roundRect(ctx, cx - w / 2, cy - 10, w, 20, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe28a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy);
    ctx.restore();
  }

  drawSoundRipples(ctx) {
    const s = this.tileSize;
    for (const r of this.engine.soundRipples) {
      const p = Math.min(1, r.age / r.duration);
      const rad = p * r.maxRadius * s;
      const alpha = (1 - p) * 0.6;
      ctx.save();
      ctx.strokeStyle = r.isError
        ? `rgba(255, 100, 100, ${alpha})`
        : `rgba(255, 215, 120, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(this.boardX + r.x * s, this.boardY + r.y * s, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawSentries(ctx, t) {
    const s = this.tileSize;
    for (const sen of this.engine.sentries) {
      const cx = this.boardX + sen.x * s;
      const cy = this.boardY + sen.y * s;
      const isAlert = sen.state === 'alert';
      const isSusp = sen.state === 'suspicious';
      const pulse = 0.7 + 0.3 * Math.sin(t * (isAlert ? 9 : 3));

      ctx.save();
      ctx.strokeStyle = isAlert
        ? `rgba(255, 85, 85, ${0.35 * pulse})`
        : isSusp
        ? `rgba(255, 195, 70, ${0.28 * pulse})`
        : 'rgba(242, 207, 126, 0.14)';
      ctx.lineWidth = isAlert ? 1.8 : 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, sen.hearRadius * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(cx, cy);
      ctx.rotate(sen.facingAngle);
      const r = Math.max(9, s * 0.2);
      ctx.fillStyle = isAlert ? '#5c2020' : isSusp ? '#4f3f1b' : '#2f3a36';
      ctx.strokeStyle = isAlert ? '#ff7d7d' : '#d4a84b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Acoustic horn
      ctx.fillStyle = '#d4a84b';
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.45);
      ctx.lineTo(r * 1.25, -r * 0.8);
      ctx.lineTo(r * 1.25, r * 0.8);
      ctx.lineTo(r * 0.4, r * 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isAlert ? '#ff4747' : isSusp ? '#ffcf52' : '#58e8c0';
      ctx.beginPath();
      ctx.arc(r * 0.25, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (isAlert || isSusp) {
        ctx.save();
        ctx.fillStyle = isAlert ? '#ff5c5c' : '#ffd257';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isAlert ? '!' : '?', cx, cy - s * 0.3);
        ctx.restore();
      }
    }
  }

  drawPlayer(ctx, t) {
    const p = this.engine.player;
    const s = this.tileSize;
    const px = this.boardX + p.x * s;
    const py = this.boardY + p.y * s;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(t * 2) * 0.6;
    const hurtFlash = this.engine.playerHurtCooldown > 0 && Math.floor(t * 10) % 2 === 0;

    ctx.save();
    if (hurtFlash) ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(px, py + s * 0.2, s * 0.17, s * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(px, py - bob);
    ctx.fillStyle = '#246b53';
    ctx.strokeStyle = '#d4a84b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.04, s * 0.15, s * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head & hat
    ctx.fillStyle = '#f2d3b3';
    ctx.beginPath();
    ctx.arc(0, -s * 0.09, s * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7d5a2b';
    ctx.strokeStyle = '#f2cf7e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.14, s * 0.16, s * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawMotes(ctx, w, h, t) {
    ctx.save();
    for (const m of this.motes) {
      m.x = (m.x + m.vx + 1) % 1;
      m.y = (m.y + m.vy + 1) % 1;
      const alpha = 0.2 + 0.2 * Math.sin(t * 2 + m.phase);
      ctx.fillStyle = `rgba(255, 232, 160, ${alpha})`;
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

HC.ConservatoryRenderer = ConservatoryRenderer;
})();
