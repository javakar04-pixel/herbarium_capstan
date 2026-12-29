import {
  GRID_COLS,
  GRID_ROWS,
  CAPSTANS,
  PLANTS,
} from './data.js';
import { getPipeConnections } from './engine.js';

export class ConservatoryRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.hoverTile = null;
    this.hoverCapstan = null;
    this.selectedTile = null;

    // Layout metrics updated on resize
    this.tileSize = 72;
    this.boardX = 0;
    this.boardY = 0;
    this.boardW = 0;
    this.boardH = 0;

    // Ambient floating pollen & dew motes
    this.motes = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.012,
      vy: -0.008 - Math.random() * 0.014,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = 48;
    const padTop = 58;
    const padBottom = 26;
    const availW = rect.width - padX * 2;
    const availH = rect.height - padTop - padBottom;
    this.tileSize = Math.max(42, Math.floor(Math.min(availW / GRID_COLS, availH / GRID_ROWS)));
    this.boardW = this.tileSize * GRID_COLS;
    this.boardH = this.tileSize * GRID_ROWS;
    this.boardX = Math.floor((rect.width - this.boardW) / 2);
    this.boardY = Math.floor(padTop + (availH - this.boardH) / 2);
  }

  screenToBoard(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;

    // Check Capstan hubs first (hit radius 20px)
    for (const cap of CAPSTANS) {
      const hx = this.boardX + (cap.cx + 1) * this.tileSize;
      const hy = this.boardY + (cap.cy + 1) * this.tileSize;
      const dist = Math.hypot(mx - hx, my - hy);
      if (dist <= Math.max(18, this.tileSize * 0.28)) {
        return { capstan: cap, tile: null };
      }
    }

    const gx = Math.floor((mx - this.boardX) / this.tileSize);
    const gy = Math.floor((my - this.boardY) / this.tileSize);
    if (gx >= 0 && gx < GRID_COLS && gy >= 0 && gy < GRID_ROWS) {
      return { capstan: null, tile: { x: gx, y: gy } };
    }
    return { capstan: null, tile: null };
  }

  draw(now) {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const t = now * 0.001;
    const weather = this.engine.getWeather(0);

    ctx.clearRect(0, 0, w, h);

    // 1. Conservatory Glasshouse Backdrop & Iron Filigree Arches
    this.drawConservatoryBackdrop(ctx, w, h, weather, t);

    // 2. Outer Stone & Iron Frame around the 8x6 Conservatory Floor
    this.drawConservatoryFrame(ctx);

    // 3. Capstan Turntable Underlays
    this.drawTurntableRings(ctx);

    // 4. Planter Beds, Pipes, Plants, Blight (with active Capstan spin animation!)
    this.drawBoardTiles(ctx, t, weather);
    this.drawSporeDriftZones(ctx, t);

    // 5. Golden Sunbeams from Roof Prisms (translucent overlay)
    this.drawSunbeams(ctx, weather, t);

    // 6. Capstan Brass Hubs & Interactive Floor Switches
    this.drawCapstanSwitches(ctx, t);
    this.drawCapstanHubs(ctx, t);

    // 7. Persistent Rope Connections & Heavy Botanical Barges
    this.drawRatchetCables(ctx, t);
    this.drawBarges(ctx, t);

    // 8. Sound Ripples, Acoustic Sentries, Spore-Drift Clouds, Player & [E] Prompt
    this.drawSoundRipples(ctx);
    this.drawSentries(ctx, t);
    this.drawSporeClouds(ctx, t);
    this.drawPlayer(ctx, t);
    this.drawInteractPrompt(ctx, t);

    // 9. Ambient Floating Pollen & Dew Motes
    this.drawMotes(ctx, w, h, weather, t);
  }

  drawConservatoryBackdrop(ctx, w, h, weather, t) {
    // Glasshouse skylight gradient
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.15, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    if (weather.frost) {
      bgGrad.addColorStop(0, '#162d3a');
      bgGrad.addColorStop(0.55, '#0d1f26');
      bgGrad.addColorStop(1, '#071114');
    } else if (weather.id === 'dusk') {
      bgGrad.addColorStop(0, '#2c2f24');
      bgGrad.addColorStop(0.55, '#132721');
      bgGrad.addColorStop(1, '#081411');
    } else {
      bgGrad.addColorStop(0, '#1c4438');
      bgGrad.addColorStop(0.55, '#0f2720');
      bgGrad.addColorStop(1, '#081411');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Arched Victorian glasshouse ribs behind the board
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 195, 175, 0.08)';
    ctx.lineWidth = 2;
    const archCount = 5;
    for (let i = 0; i <= archCount; i++) {
      const rx = (w / archCount) * i;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.quadraticCurveTo(w * 0.5, h * 0.18, rx, h);
      ctx.stroke();
    }
    // Horizontal glass mullions
    for (let y = 40; y < h; y += 72) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawConservatoryFrame(ctx) {
    const pad = 12;
    const fx = this.boardX - pad;
    const fy = this.boardY - pad;
    const fw = this.boardW + pad * 2;
    const fh = this.boardH + pad * 2;

    ctx.save();
    ctx.fillStyle = 'rgba(9, 20, 17, 0.9)';
    ctx.strokeStyle = '#7d5f24';
    ctx.lineWidth = 3;
    this.roundRect(ctx, fx, fy, fw, fh, 14);
    ctx.fill();
    ctx.stroke();

    // Inner brass trim
    ctx.strokeStyle = 'rgba(242, 207, 126, 0.25)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, fx + 5, fy + 5, fw - 10, fh - 10, 10);
    ctx.stroke();
    ctx.restore();
  }

  drawTurntableRings(ctx) {
    for (const cap of CAPSTANS) {
      const cx = this.boardX + (cap.cx + 1) * this.tileSize;
      const cy = this.boardY + (cap.cy + 1) * this.tileSize;
      const isHovered = this.hoverCapstan && this.hoverCapstan.id === cap.id;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, this.tileSize * 0.96, 0, Math.PI * 2);
      ctx.strokeStyle = isHovered ? 'rgba(242, 207, 126, 0.7)' : 'rgba(212, 168, 75, 0.24)';
      ctx.lineWidth = isHovered ? 2.5 : 1.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawBoardTiles(ctx, t, weather) {
    const anim = this.engine.spinAnim;
    let animCap = null;
    let animAngle = 0;
    const animSet = new Set();

    if (anim) {
      const elapsed = performance.now() - anim.startTime;
      if (elapsed < anim.duration) {
        const p = elapsed / anim.duration;
        const ease = 1 - Math.pow(1 - p, 3);
        animCap = CAPSTANS.find((c) => c.id === anim.capstanId);
        // Rotate from -90 deg (where they came from) to 0 deg
        animAngle = (ease - 1) * (Math.PI / 2) * anim.dir;
        if (animCap) {
          animSet.add(`${animCap.cx},${animCap.cy}`);
          animSet.add(`${animCap.cx + 1},${animCap.cy}`);
          animSet.add(`${animCap.cx},${animCap.cy + 1}`);
          animSet.add(`${animCap.cx + 1},${animCap.cy + 1}`);
        }
      } else {
        this.engine.spinAnim = null;
      }
    }

    // Draw non-animating tiles first
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (animSet.has(`${x},${y}`)) continue;
        const px = this.boardX + x * this.tileSize;
        const py = this.boardY + y * this.tileSize;
        this.drawSingleTile(ctx, this.engine.grid[y][x], px, py, t, weather);
      }
    }

    // Draw animating 2x2 capstan group rotated around its hub
    if (animCap) {
      const hubX = this.boardX + (animCap.cx + 1) * this.tileSize;
      const hubY = this.boardY + (animCap.cy + 1) * this.tileSize;
      ctx.save();
      ctx.translate(hubX, hubY);
      ctx.rotate(animAngle);
      ctx.translate(-hubX, -hubY);
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = 0; dx <= 1; dx++) {
          const tx = animCap.cx + dx;
          const ty = animCap.cy + dy;
          const px = this.boardX + tx * this.tileSize;
          const py = this.boardY + ty * this.tileSize;
          this.drawSingleTile(ctx, this.engine.grid[ty][tx], px, py, t, weather);
        }
      }
      ctx.restore();
    }
  }

  drawSingleTile(ctx, tile, px, py, t, weather) {
    const s = this.tileSize;
    const pad = 3;
    const bx = px + pad;
    const by = py + pad;
    const bs = s - pad * 2;

    const isHovered = this.hoverTile && this.hoverTile.x === tile.x && this.hoverTile.y === tile.y;
    const isSelected = this.selectedTile && this.selectedTile.x === tile.x && this.selectedTile.y === tile.y;

    ctx.save();

    // Planter bed soil / stone base
    if (tile.isCistern) {
      ctx.fillStyle = '#183a44';
    } else if (tile.moist) {
      ctx.fillStyle = '#1c3228';
    } else {
      ctx.fillStyle = '#293026';
    }
    this.roundRect(ctx, bx, by, bs, bs, 8);
    ctx.fill();

    // Warmth subtle ember tint
    if (tile.warm && !tile.isCistern) {
      ctx.fillStyle = 'rgba(232, 122, 74, 0.14)';
      this.roundRect(ctx, bx, by, bs, bs, 8);
      ctx.fill();
    }

    // Frost overlay
    if (tile.frosted) {
      ctx.fillStyle = 'rgba(135, 215, 245, 0.18)';
      this.roundRect(ctx, bx, by, bs, bs, 8);
      ctx.fill();
    }

    // Shifting Water Current Canal
    if (tile.current) {
      this.drawWaterCurrent(ctx, bx, by, bs, tile.current, t);
    }

    // Border highlight
    ctx.lineWidth = isSelected ? 2.5 : isHovered ? 2 : 1;
    ctx.strokeStyle = isSelected
      ? '#f2cf7e'
      : isHovered
      ? 'rgba(242, 207, 126, 0.7)'
      : tile.frosted
      ? 'rgba(145, 220, 250, 0.5)'
      : 'rgba(95, 130, 112, 0.38)';
    this.roundRect(ctx, bx, by, bs, bs, 8);
    ctx.stroke();

    // Cistern Fountain
    if (tile.isCistern) {
      this.drawCistern(ctx, px + s / 2, py + s / 2, s * 0.36, t);
    }

    // Brass Mooring Plinth
    if (tile.isMooring) {
      this.drawMooringPlinth(ctx, bx, by, bs, t);
    }

    // Brass Aqueduct Pipe
    if (tile.pipe) {
      this.drawPipe(ctx, px, py, s, tile.pipe, tile.pipeWet, t);
    }

    // Steam Lantern
    if (tile.lantern) {
      this.drawLantern(ctx, px + s / 2, py + s / 2, s, t);
    }

    // Pressed Flora Ratchet Capstan
    if (tile.floraCapstan) {
      this.drawFloraCapstan(ctx, px + s / 2, py + s / 2, s, tile.floraCapstan);
    }

    // Botanical Specimen
    if (tile.plant) {
      this.drawPlant(ctx, tile, px + s / 2, py + s / 2, s, t);
    }

    // Blight & Blight Warning
    if (tile.blight) {
      this.drawBlight(ctx, px + s / 2, py + s / 2, s, t, false);
    } else if (tile.blightWarning) {
      this.drawBlight(ctx, px + s / 2, py + s / 2, s, t, true);
    }

    // Microclimate corner indicators
    if (!tile.isCistern) {
      ctx.font = `${Math.max(10, Math.floor(s * 0.16))}px sans-serif`;
      if (tile.moist) {
        ctx.fillStyle = '#58c7e8';
        ctx.fillText('💧', bx + 4, by + bs - 5);
      }
      if (tile.warm) {
        ctx.fillStyle = '#ff9966';
        ctx.fillText('🔥', bx + bs - 16, by + bs - 5);
      }
    }

    ctx.restore();
  }

  drawWaterCurrent(ctx, bx, by, bs, current, t) {
    const cx = bx + bs / 2;
    const cy = by + bs / 2;
    const angle = Math.atan2(current.dy, current.dx);
    const flow = (t * (this.engine.level === 2 ? 2.5 : 1.4)) % 1;

    ctx.save();
    ctx.fillStyle = 'rgba(54, 175, 212, 0.14)';
    this.roundRect(ctx, bx + 2, by + 2, bs - 4, bs - 4, 6);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Clip to bed interior so animated chevrons glide cleanly
    ctx.beginPath();
    ctx.rect(-bs * 0.42, -bs * 0.36, bs * 0.84, bs * 0.72);
    ctx.clip();

    ctx.strokeStyle = 'rgba(110, 226, 250, 0.38)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const ox = ((i + flow) * bs * 0.45) - bs * 0.15;
      ctx.beginPath();
      ctx.moveTo(ox - 5, -6);
      ctx.lineTo(ox + 2, 0);
      ctx.lineTo(ox - 5, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCistern(ctx, cx, cy, r, t) {
    ctx.save();
    ctx.fillStyle = '#47686e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2fa4c7';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Animated water ripple
    const ripple = (t * 0.9) % 1;
    ctx.strokeStyle = `rgba(195, 245, 255, ${1 - ripple})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.2 + ripple * 0.55), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawPipe(ctx, px, py, s, pipe, isWet, t) {
    const cx = px + s / 2;
    const cy = py + s / 2;
    const conns = getPipeConnections(pipe);
    const offsets = [
      [0, -s / 2],
      [s / 2, 0],
      [0, s / 2],
      [-s / 2, 0],
    ];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer brass pipe casing
    ctx.strokeStyle = '#9e762c';
    ctx.lineWidth = Math.max(8, s * 0.16);
    ctx.beginPath();
    for (const d of conns) {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + offsets[d][0], cy + offsets[d][1]);
    }
    ctx.stroke();

    // Inner water or dry hollow
    ctx.strokeStyle = isWet ? '#4ad4f5' : '#1b2823';
    ctx.lineWidth = Math.max(4, s * 0.08);
    ctx.beginPath();
    for (const d of conns) {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + offsets[d][0], cy + offsets[d][1]);
    }
    ctx.stroke();

    if (isWet) {
      ctx.strokeStyle = `rgba(210, 250, 255, ${0.45 + 0.35 * Math.sin(t * 4)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Center brass flange
    ctx.fillStyle = '#d4a84b';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(5, s * 0.1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawLantern(ctx, cx, cy, s, t) {
    const pulse = 0.85 + 0.15 * Math.sin(t * 3.5);
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 0.45);
    glow.addColorStop(0, `rgba(255, 175, 90, ${0.45 * pulse})`);
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c88d32';
    ctx.strokeStyle = '#f2cf7e';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, cx - s * 0.14, cy - s * 0.18, s * 0.28, s * 0.36, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd573';
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.08 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPlant(ctx, tile, cx, cy, s, t) {
    const p = tile.plant;
    const def = PLANTS[p.id];
    const stageRatio = 0.55 + (p.growth / def.maxGrowth) * 0.45;
    const sway = Math.sin(t * 2 + tile.x * 0.9 + tile.y * 0.6) * 2.5;
    const ready = p.growth >= def.maxGrowth;

    ctx.save();

    // Bloom Ready Halo
    if (ready) {
      const halo = 0.55 + 0.35 * Math.sin(t * 3);
      ctx.strokeStyle = `rgba(242, 207, 126, ${halo})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(cx + sway * 0.4, cy);
    ctx.scale(stageRatio, stageRatio);

    if (p.id === 'sun_orchid') {
      // Leaves
      ctx.fillStyle = '#2d8a62';
      ctx.beginPath();
      ctx.ellipse(-9, 10, 10, 4, -0.4, 0, Math.PI * 2);
      ctx.ellipse(9, 10, 10, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Petals
      ctx.fillStyle = def.color;
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5 + sway * 0.01;
        ctx.beginPath();
        ctx.ellipse(Math.cos(ang) * 9, Math.sin(ang) * 9 - 4, 7, 4.5, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.id === 'moon_fern') {
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 3;
      for (const dir of [-1, 0, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.quadraticCurveTo(dir * 14, -2, dir * 10 + sway * 0.5, -14);
        ctx.stroke();
      }
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(sway * 0.3, -12, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.id === 'cinder_lotus') {
      ctx.fillStyle = '#266d55';
      ctx.beginPath();
      ctx.ellipse(0, 8, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.color;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 4, -2, 5, 11, i * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(0, -4, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.id === 'clock_pitcher') {
      // Brass rimmed pitcher body
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.ellipse(0, 2, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -9, 9, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Tiny gear detail
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(0, 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.id === 'crystal_moss') {
      ctx.fillStyle = def.color;
      for (const [ox, oy, r] of [[-7, 5, 7], [6, 6, 6], [0, -1, 8]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(-2, -3, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Growth pips & Health warning
    const pipY = py + s * 0.36;
    for (let i = 0; i < def.maxGrowth; i++) {
      ctx.fillStyle = i < p.growth ? '#f2cf7e' : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(cx - ((def.maxGrowth - 1) * 5) + i * 10, pipY, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.health < p.maxHealth) {
      ctx.fillStyle = '#ff6b6b';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('!', cx + s * 0.25, py - s * 0.22);
    }
  }

  drawBlight(ctx, cx, cy, s, t, isWarning) {
    const pulse = 0.7 + 0.3 * Math.sin(t * 4);
    ctx.save();
    ctx.fillStyle = isWarning
      ? `rgba(210, 95, 165, ${0.22 * pulse})`
      : `rgba(185, 55, 130, ${0.38 * pulse})`;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isWarning ? '#e895c8' : '#ff6ec7';
    for (let i = 0; i < (isWarning ? 3 : 5); i++) {
      const a = t * 1.2 + (i * Math.PI * 2) / (isWarning ? 3 : 5);
      const r = s * 0.18;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, isWarning ? 2.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSunbeams(ctx, weather, t) {
    if (weather.sunStrength <= 0) return;

    const alpha = weather.sunStrength === 2 ? 0.18 : 0.11;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (let x = 0; x < GRID_COLS; x++) {
      const tile = this.engine.grid[0][x];
      if (!tile.sunlit) continue;
      const bx = this.boardX + x * this.tileSize;
      const grad = ctx.createLinearGradient(bx, 0, bx + this.tileSize, this.boardY + this.boardH);
      grad.addColorStop(0, `rgba(255, 228, 130, ${alpha * 1.3})`);
      grad.addColorStop(0.6, `rgba(255, 215, 110, ${alpha})`);
      grad.addColorStop(1, 'rgba(255, 215, 110, 0.03)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx + 4, 0);
      ctx.lineTo(bx + this.tileSize - 4, 0);
      ctx.lineTo(bx + this.tileSize, this.boardY + this.boardH);
      ctx.lineTo(bx, this.boardY + this.boardH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawCapstanSwitches(ctx, t) {
    const s = this.tileSize;
    const nearest = this.engine.getNearestInteractable();

    for (const sw of this.engine.switches) {
      const cap = CAPSTANS.find((c) => c.id === sw.capstanId);
      const sx = this.boardX + (sw.x + 0.5) * s;
      const sy = this.boardY + (sw.y + 0.5) * s;
      const isNear = nearest && nearest.kind === 'switch' && nearest.item.id === sw.id;

      ctx.save();

      // Linkage wire to its linked Capstan Hub
      if (cap) {
        const hx = this.boardX + (cap.cx + 1) * s;
        const hy = this.boardY + (cap.cy + 1) * s;
        ctx.strokeStyle = isNear ? 'rgba(255, 226, 138, 0.55)' : 'rgba(212, 168, 75, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Switch brass floor pedestal (offset slightly to lower-left of bed)
      const px = sx - s * 0.24;
      const py = sy + s * 0.2;
      ctx.fillStyle = '#2b2414';
      ctx.strokeStyle = isNear ? '#ffe28a' : '#b98932';
      ctx.lineWidth = isNear ? 2 : 1.4;
      this.roundRect(ctx, px - 10, py - 7, 20, 14, 4);
      ctx.fill();
      ctx.stroke();

      // Lever arm
      const tilt = sw.flipped ? 0.5 : -0.5;
      ctx.strokeStyle = '#f2cf7e';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.sin(tilt) * 11, py - Math.cos(tilt) * 11);
      ctx.stroke();

      // Glowing lever knob
      ctx.fillStyle = isNear ? '#58e8c0' : sw.flipped ? '#f6c959' : '#44b586';
      ctx.beginPath();
      ctx.arc(px + Math.sin(tilt) * 11, py - Math.cos(tilt) * 11, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  drawInteractPrompt(ctx, t) {
    const nearest = this.engine.getNearestInteractable();
    if (!nearest) return;
    const s = this.tileSize;
    const tx = nearest.kind === 'switch' ? nearest.item.x : nearest.x;
    const ty = nearest.kind === 'switch' ? nearest.item.y : nearest.y;
    const cx = this.boardX + (tx + 0.5) * s;
    const cy = this.boardY + (ty + 0.14) * s + Math.sin(t * 5) * 2;

    ctx.save();
    ctx.fillStyle = 'rgba(14, 34, 29, 0.94)';
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, cx - 14, cy - 11, 28, 20, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe28a';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', cx, cy);
    ctx.restore();
  }

  drawCapstanHubs(ctx, t) {
    for (const cap of CAPSTANS) {
      const hx = this.boardX + (cap.cx + 1) * this.tileSize;
      const hy = this.boardY + (cap.cy + 1) * this.tileSize;
      const isHovered = this.hoverCapstan && this.hoverCapstan.id === cap.id;
      const r = Math.max(13, this.tileSize * 0.2);

      let extraAngle = 0;
      if (this.engine.spinAnim && this.engine.spinAnim.capstanId === cap.id) {
        const elapsed = performance.now() - this.engine.spinAnim.startTime;
        const p = Math.min(1, elapsed / this.engine.spinAnim.duration);
        extraAngle = p * (Math.PI / 2) * this.engine.spinAnim.dir;
      }

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(extraAngle);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 2, r + 2, 0, Math.PI * 2);
      ctx.fill();

      // Capstan spokes
      ctx.strokeStyle = isHovered ? '#ffe28a' : '#d4a84b';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
        ctx.stroke();
      }

      // Brass drum
      const grad = ctx.createRadialGradient(-3, -3, 2, 0, 0, r);
      grad.addColorStop(0, '#ffe394');
      grad.addColorStop(0.65, '#c29238');
      grad.addColorStop(1, '#6b4c16');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isHovered ? '#fff2be' : '#3a290b';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Center jewel
      ctx.fillStyle = isHovered ? '#58e8c0' : '#2a6b58';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  drawFloraCapstan(ctx, cx, cy, s, fc) {
    const r = Math.max(13, s * 0.34);
    ctx.save();
    ctx.translate(cx, cy);

    // Cast-iron baseplate
    ctx.fillStyle = '#1b2622';
    ctx.strokeStyle = '#7d5f24';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, -r * 1.05, -r * 1.05, r * 2.1, r * 2.1, 6);
    ctx.fill();
    ctx.stroke();

    // Rotating 8-tooth ratchet wheel
    ctx.save();
    ctx.rotate(fc.angle);
    ctx.fillStyle = '#b98932';
    ctx.strokeStyle = '#f2cf7e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i * Math.PI * 2) / teeth;
      const a1 = a0 + (Math.PI * 2) / (teeth * 2.2);
      const rOuter = r * 0.98;
      const rInner = r * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
      else ctx.lineTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
      ctx.lineTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);
      ctx.lineTo(Math.cos(a1) * rInner, Math.sin(a1) * rInner);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Glass-sealed Pressed Flora Medallion in center
    ctx.fillStyle = '#16382d';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Pressed fern & golden petal inside glass
    ctx.save();
    ctx.rotate(fc.angle * 0.25);
    ctx.strokeStyle = '#7ce6b8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.34);
    ctx.quadraticCurveTo(-r * 0.14, 0, 0, -r * 0.34);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.1);
      ctx.lineTo(side * r * 0.22, -r * 0.02);
      ctx.moveTo(0, -r * 0.08);
      ctx.lineTo(side * r * 0.18, -r * 0.2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd56b';
    ctx.beginPath();
    ctx.arc(0, -r * 0.32, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glass specular rim
    ctx.strokeStyle = 'rgba(205, 248, 235, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    // Spring-loaded brass locking pawl on upper-right
    const kick = fc.cableTimer > 0.55 ? -0.25 : 0;
    ctx.save();
    ctx.translate(r * 0.92, -r * 0.72);
    ctx.rotate(kick);
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-r * 0.36, r * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#d4a84b';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  drawRatchetCables(ctx, t = 0) {
    const s = this.tileSize;
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const fc = this.engine.grid[y][x].floraCapstan;
        if (!fc) continue;
        const bargeId = fc.cableTimer > 0 && fc.cableBargeId ? fc.cableBargeId : fc.linkedBargeId;
        if (!bargeId) continue;
        const barge = this.engine.barges.find((b) => b.id === bargeId);
        if (!barge) continue;

        const sx = this.boardX + (x + 0.5) * s;
        const sy = this.boardY + (y + 0.5) * s;
        const tx = this.boardX + (barge.drawX + 0.5) * s;
        const ty = this.boardY + (barge.drawY + 0.5) * s;
        const dist = Math.hypot(tx - sx, ty - sy);
        const isTaut = fc.cableTimer > 0 || barge.moored;

        // Catenary sag when slack; straightens when cranking or moored
        const sag = isTaut ? 0 : Math.min(26, dist * 0.14) + Math.sin(t * 1.8 + x) * 1.5;
        const mx = (sx + tx) / 2;
        const my = (sy + ty) / 2 + sag;

        ctx.save();
        ctx.lineCap = 'round';

        // Rope shadow
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 2);
        ctx.quadraticCurveTo(mx, my + 3, tx, ty + 2);
        ctx.stroke();

        // Main hemp/brass-braided rope
        ctx.strokeStyle = isTaut ? '#f2cf7e' : '#b89456';
        ctx.lineWidth = isTaut ? 3 : 2.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.stroke();

        // Twisted braid texture
        ctx.strokeStyle = isTaut ? 'rgba(255, 245, 200, 0.7)' : 'rgba(72, 50, 22, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Barge bow cleat knot
        ctx.fillStyle = '#d4a84b';
        ctx.beginPath();
        ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }
  }

  drawMooringPlinth(ctx, bx, by, bs, t) {
    const pulse = 0.6 + 0.3 * Math.sin(t * 2.5);
    ctx.save();
    ctx.strokeStyle = `rgba(242, 207, 126, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    this.roundRect(ctx, bx + 5, by + 5, bs - 10, bs - 10, 6);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(242, 207, 126, ${0.45 * pulse})`;
    ctx.font = `${Math.max(13, Math.floor(bs * 0.28))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚓', bx + bs / 2, by + bs / 2);
    ctx.restore();
  }

  drawBarges(ctx, t) {
    const s = this.tileSize;
    for (const b of this.engine.barges) {
      const px = this.boardX + b.drawX * s;
      const py = this.boardY + b.drawY * s;
      const pad = Math.max(6, s * 0.11);
      const bw = s - pad * 2;
      const bh = s - pad * 2;
      const bx = px + pad;
      const by = py + pad;

      ctx.save();

      // Heavy shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      this.roundRect(ctx, bx + 2, by + 4, bw, bh, 7);
      ctx.fill();

      // Iron & brass hull
      const hullGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
      hullGrad.addColorStop(0, b.moored ? '#5c4b22' : '#3a4642');
      hullGrad.addColorStop(1, b.moored ? '#332810' : '#1e2623');
      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = b.moored ? '#ffe28a' : '#d4a84b';
      ctx.lineWidth = b.moored ? 2.5 : 2;
      this.roundRect(ctx, bx, by, bw, bh, 7);
      ctx.fill();
      ctx.stroke();

      // Wooden deck planks & brass corner rivets
      ctx.strokeStyle = 'rgba(212, 168, 75, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 5, by + bh * 0.35);
      ctx.lineTo(bx + bw - 5, by + bh * 0.35);
      ctx.moveTo(bx + 5, by + bh * 0.65);
      ctx.lineTo(bx + bw - 5, by + bh * 0.65);
      ctx.stroke();

      // Cargo crate / urn in center
      ctx.fillStyle =
        b.id === 'barge_west' ? '#9e7030' : b.id === 'barge_center' ? '#a34a42' : '#3c8570';
      ctx.strokeStyle = '#f2cf7e';
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, bx + bw * 0.22, by + bh * 0.22, bw * 0.56, bh * 0.56, 4);
      ctx.fill();
      ctx.stroke();

      // Moored emblem
      if (b.moored) {
        ctx.fillStyle = '#ffe28a';
        ctx.font = `bold ${Math.max(10, Math.floor(s * 0.2))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✿', bx + bw / 2, by + bh / 2);
      }

      ctx.restore();
    }
  }

  drawPlayer(ctx, t) {
    const p = this.engine.player;
    if (!p) return;
    const s = this.tileSize;
    const px = this.boardX + p.x * s;
    const py = this.boardY + p.y * s;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.5 : Math.sin(t * 2.2) * 0.8;
    const stride = p.moving ? Math.sin(p.walkPhase) * 3.5 : 0;

    ctx.save();

    // Subtle highlight on current bed under player
    const gx = Math.floor(p.x);
    const gy = Math.floor(p.y);
    if (gx >= 0 && gx < GRID_COLS && gy >= 0 && gy < GRID_ROWS) {
      ctx.strokeStyle = 'rgba(242, 207, 126, 0.38)';
      ctx.lineWidth = 1.5;
      this.roundRect(
        ctx,
        this.boardX + gx * s + 5,
        this.boardY + gy * s + 5,
        s - 10,
        s - 10,
        6
      );
      ctx.stroke();
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(px, py + s * 0.19, s * 0.17, s * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(px, py - bob);

    // Boots
    ctx.fillStyle = '#3b2616';
    ctx.beginPath();
    ctx.arc(-4 + stride * 0.5, s * 0.14, 3.5, 0, Math.PI * 2);
    ctx.arc(4 - stride * 0.5, s * 0.14, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Emerald Botanist Coat
    ctx.fillStyle = '#246b53';
    ctx.strokeStyle = '#d4a84b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.03, s * 0.15, s * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Brass Pocket Lantern (held on facing side)
    const lx = p.facing === 'left' ? -s * 0.16 : p.facing === 'right' ? s * 0.16 : s * 0.13;
    const ly = p.facing === 'up' ? -s * 0.04 : s * 0.05;
    const lanternGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, s * 0.22);
    lanternGlow.addColorStop(0, 'rgba(255, 220, 120, 0.55)');
    lanternGlow.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = lanternGlow;
    ctx.beginPath();
    ctx.arc(lx, ly, s * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f2d3b3';
    ctx.beginPath();
    ctx.arc(0, -s * 0.09, s * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Botanist Wide-Brim Hat & Brass Goggle Band
    ctx.fillStyle = '#7d5a2b';
    ctx.strokeStyle = '#f2cf7e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.13, s * 0.16, s * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5c411d';
    ctx.beginPath();
    ctx.arc(0, -s * 0.15, s * 0.085, Math.PI, 0);
    ctx.fill();

    // Facing eyes (unless facing up)
    if (p.facing !== 'up') {
      const ex = p.facing === 'left' ? -2.5 : p.facing === 'right' ? 2.5 : 0;
      ctx.fillStyle = '#1b2823';
      ctx.beginPath();
      ctx.arc(-2.6 + ex, -s * 0.085, 1.3, 0, Math.PI * 2);
      ctx.arc(2.6 + ex, -s * 0.085, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawSoundRipples(ctx) {
    const s = this.tileSize;
    for (const r of this.engine.soundRipples) {
      const p = Math.min(1, r.age / r.duration);
      const radius = p * r.maxRadius * s;
      const alpha = (1 - p) * 0.55;
      const cx = this.boardX + r.x * s;
      const cy = this.boardY + r.y * s;

      ctx.save();
      ctx.strokeStyle = `rgba(255, 210, 110, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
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
      const pulse = 0.7 + 0.3 * Math.sin(t * (isAlert ? 9 : 3));

      ctx.save();

      // Acoustic hearing radius ring
      ctx.strokeStyle = isAlert
        ? `rgba(245, 95, 95, ${0.32 * pulse})`
        : 'rgba(242, 207, 126, 0.14)';
      ctx.lineWidth = isAlert ? 1.8 : 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, sen.hearRadius * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.16, s * 0.18, s * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy);
      ctx.rotate(sen.facingAngle);

      // Clockwork brass chassis
      const r = Math.max(10, s * 0.18);
      ctx.fillStyle = isAlert ? '#5a2323' : '#333b37';
      ctx.strokeStyle = isAlert ? '#ff8282' : '#d4a84b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Acoustic Ear-Horn / Listening Dish facing forward
      ctx.fillStyle = '#d4a84b';
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.45);
      ctx.lineTo(r * 1.25, -r * 0.8);
      ctx.lineTo(r * 1.25, r * 0.8);
      ctx.lineTo(r * 0.4, r * 0.45);
      ctx.closePath();
      ctx.fill();

      // Glowing acoustic sensor lens
      ctx.fillStyle = isAlert ? '#ff4f4f' : '#f6c959';
      ctx.beginPath();
      ctx.arc(r * 0.3, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Alert "!" badge above sentry
      if (isAlert) {
        ctx.save();
        ctx.fillStyle = '#ff5a5a';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', cx, cy - s * 0.28);
        ctx.restore();
      }
    }
  }

  drawSporeDriftZones(ctx, t) {
    if (!this.engine.sporeZones.length) return;
    const s = this.tileSize;
    const pulse = 0.55 + 0.25 * Math.sin(t * 2);

    ctx.save();
    for (const z of this.engine.sporeZones) {
      const zx = this.boardX + z.minX * s + 2;
      const zy = this.boardY + z.minY * s + 2;
      const zw = (z.maxX - z.minX + 1) * s - 4;
      const zh = (z.maxY - z.minY + 1) * s - 4;

      ctx.fillStyle = 'rgba(175, 45, 130, 0.08)';
      this.roundRect(ctx, zx, zy, zw, zh, 10);
      ctx.fill();

      ctx.strokeStyle = `rgba(210, 95, 175, ${0.42 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      this.roundRect(ctx, zx, zy, zw, zh, 10);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(240, 150, 210, ${0.65 * pulse})`;
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('☣ SPORE DRIFT', zx + 8, zy + 12);
    }
    ctx.restore();
  }

  drawSporeClouds(ctx, t) {
    if (!this.engine.sporeClouds.length) return;
    const s = this.tileSize;

    for (const c of this.engine.sporeClouds) {
      const cx = this.boardX + c.x * s;
      const cy = this.boardY + c.y * s;
      const r = s * 0.56;

      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      grad.addColorStop(0, 'rgba(225, 85, 175, 0.45)');
      grad.addColorStop(0.65, 'rgba(175, 50, 135, 0.22)');
      grad.addColorStop(1, 'rgba(140, 35, 105, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Swirling spore motes inside cloud
      ctx.fillStyle = '#ff92d8';
      for (let i = 0; i < 6; i++) {
        const a = t * 2.2 + (i * Math.PI * 2) / 6;
        const dist = r * (0.28 + 0.25 * Math.sin(t * 3 + i));
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawMotes(ctx, w, h, weather, t) {
    ctx.save();
    for (const m of this.motes) {
      m.x = (m.x + m.vx + 1) % 1;
      m.y = (m.y + m.vy + 1) % 1;
      const mx = m.x * w;
      const my = m.y * h;
      const alpha = 0.25 + 0.25 * Math.sin(t * 2 + m.phase);
      ctx.fillStyle = weather.frost
        ? `rgba(180, 235, 255, ${alpha})`
        : `rgba(255, 230, 150, ${alpha})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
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
