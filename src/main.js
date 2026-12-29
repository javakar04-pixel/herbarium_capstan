import {
  MAX_CYCLES,
  TARGET_PRESTIGE,
  PLANTS,
  TOOLS,
  PRISM_POSITIONS,
} from './data.js';
import { GameEngine } from './engine.js';
import { ConservatoryRenderer } from './renderer.js';
import { audio } from './audio.js';

const engine = new GameEngine();
const canvas = document.getElementById('game-canvas');
const renderer = new ConservatoryRenderer(canvas, engine);

let activeSelection = { type: 'tool', id: 'inspect' };
let selectedCapstan = null;
let toastTimer = null;

// DOM refs
const elPrestigeVal = document.getElementById('prestige-val');
const elPrestigeBar = document.getElementById('prestige-bar');
const elCycleVal = document.getElementById('cycle-val');
const elWeatherIcon = document.getElementById('weather-icon');
const elWeatherVal = document.getElementById('weather-val');
const elWeatherNext = document.getElementById('weather-next');
const elApVal = document.getElementById('ap-val');
const elDewVal = document.getElementById('dew-val');
const elBrassVal = document.getElementById('brass-val');
const elIntegrityVal = document.getElementById('integrity-val');

const elPrismWestLabel = document.getElementById('prism-west-label');
const elPrismEastLabel = document.getElementById('prism-east-label');
const elToast = document.getElementById('toast-banner');
const elLog = document.getElementById('event-log');

const elInspTitle = document.getElementById('insp-title');
const elInspCoords = document.getElementById('insp-coords');
const elInspDesc = document.getElementById('insp-desc');
const elInspClimate = document.getElementById('insp-climate');
const elChipLight = document.getElementById('chip-light');
const elChipWater = document.getElementById('chip-water');
const elChipWarmth = document.getElementById('chip-warmth');
const elChipBlight = document.getElementById('chip-blight');

const elSpecBox = document.getElementById('insp-specimen');
const elSpecName = document.getElementById('spec-name');
const elSpecStage = document.getElementById('spec-stage');
const elSpecBar = document.getElementById('spec-growth-bar');
const elSpecStatus = document.getElementById('spec-status');
const btnHarvest = document.getElementById('btn-harvest');
const btnUproot = document.getElementById('btn-uproot');

const elCapBox = document.getElementById('insp-capstan');
const btnCapCCW = document.getElementById('btn-cap-ccw');
const btnCapCW = document.getElementById('btn-cap-cw');

const modalOverlay = document.getElementById('modal-overlay');
const modalBody = document.getElementById('modal-body');
const startScreen = document.getElementById('start-screen');
const btnAudio = document.getElementById('btn-audio');
const startSoundLabel = document.getElementById('start-sound-label');

function syncAudioUI() {
  const on = audio.enabled;
  btnAudio.textContent = on ? '🔊' : '🔇';
  startSoundLabel.textContent = on ? '🔊 Sound: On' : '🔇 Sound: Off';
}

let selectedLevel = 1;
let level2Unlocked = false;
let level1Completed = false;
let level2Completed = false;
try {
  level2Unlocked = localStorage.getItem('herbarium_capstan_l2_unlocked') === '1';
  level1Completed = localStorage.getItem('herbarium_capstan_l1_done') === '1';
  level2Completed = localStorage.getItem('herbarium_capstan_l2_done') === '1';
} catch {
  level2Unlocked = false;
}

function markLevelCompleted(level) {
  if (level === 1) {
    level1Completed = true;
    level2Unlocked = true;
  } else if (level === 2) {
    level2Completed = true;
  }
  try {
    if (level === 1) {
      localStorage.setItem('herbarium_capstan_l1_done', '1');
      localStorage.setItem('herbarium_capstan_l2_unlocked', '1');
    } else if (level === 2) {
      localStorage.setItem('herbarium_capstan_l2_done', '1');
    }
  } catch {
    // ignore storage errors
  }
  syncLevelButtons();
}

function syncLevelButtons() {
  const b1 = document.getElementById('btn-lvl-1');
  const b2 = document.getElementById('btn-lvl-2');
  b1.classList.toggle('active', selectedLevel === 1);
  b2.classList.toggle('active', selectedLevel === 2);
  b2.classList.toggle('locked', !level2Unlocked);
  b2.textContent = level2Unlocked
    ? 'Level 2: Spore Drift Conservatory'
    : '🔒 Level 2: Spore Drift Conservatory';
}

function restartConservatory(level = selectedLevel) {
  selectedLevel = level;
  syncLevelButtons();
  engine.reset(level);
  selectedCapstan = null;
  renderer.selectedTile = null;
  activeSelection = { type: 'tool', id: 'inspect' };
  syncPaletteActive();
  modalOverlay.classList.add('hidden');
  startScreen.classList.add('hidden');
  updateHUD();
  showToast(`Level ${level}: ${engine.levelName}`);
}

function showToast(msg) {
  elToast.textContent = msg;
  elToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    elToast.classList.add('hidden');
  }, 2400);
}

function buildPalettes() {
  const plantPalette = document.getElementById('plant-palette');
  plantPalette.innerHTML = '';
  for (const plant of Object.values(PLANTS)) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.type = 'plant';
    btn.dataset.id = plant.id;
    btn.title = plant.desc;
    btn.innerHTML = `
      <span class="tool-icon">${plant.icon}</span>
      <span class="tool-meta">
        <strong>${plant.name}</strong>
        <small>${plant.costDew} Dew · ${plant.harvestPrestige}✿</small>
      </span>
    `;
    btn.addEventListener('click', () => {
      activeSelection = { type: 'plant', id: plant.id };
      syncPaletteActive();
    });
    plantPalette.appendChild(btn);
  }

  const toolPalette = document.getElementById('tool-palette');
  toolPalette.innerHTML = '';
  for (const tool of Object.values(TOOLS)) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.type = 'tool';
    btn.dataset.id = tool.id;
    btn.title = tool.desc;
    btn.innerHTML = `
      <span class="tool-icon">${tool.icon}</span>
      <span class="tool-meta">
        <strong>${tool.name}</strong>
        <small>${tool.costText}</small>
      </span>
    `;
    btn.addEventListener('click', () => {
      activeSelection = { type: 'tool', id: tool.id };
      syncPaletteActive();
    });
    toolPalette.appendChild(btn);
  }
  syncPaletteActive();
}

function syncPaletteActive() {
  document.querySelectorAll('.tool-btn').forEach((btn) => {
    const match =
      btn.dataset.type === activeSelection.type && btn.dataset.id === activeSelection.id;
    btn.classList.toggle('active', match);
  });
}

function syncAlertBadge() {
  const elAlert = document.getElementById('hud-alert');
  const sentryAlert = engine.sentries.some((s) => s.state === 'alert');
  const weather = engine.getWeather(0);
  const hasBlight = engine.grid.some((row) => row.some((t) => t.blight));

  elAlert.className = 'hud-alert';
  if (sentryAlert) {
    elAlert.classList.add('danger');
    elAlert.textContent = '🚨 Sentry Alert!';
  } else if (hasBlight || engine.sporeClouds.length > 0) {
    elAlert.classList.add('warn');
    elAlert.textContent =
      engine.sporeClouds.length > 0
        ? `☣ ${engine.sporeClouds.length} Spore Drift`
        : '☣ Blight Active';
  } else if (weather.frost) {
    elAlert.classList.add('warn');
    elAlert.textContent = '❄ Frost Night';
  } else {
    elAlert.classList.add('nominal');
    elAlert.textContent = '✦ Nominal';
  }
}

function updateHUD() {
  const weather = engine.getWeather(0);
  const nextWeather = engine.getWeather(1);

  document.getElementById('level-subtitle').textContent = `Level ${engine.level} · ${engine.levelName}`;
  elPrestigeVal.textContent = engine.endlessMode
    ? `${engine.prestige} (Endless)`
    : `${engine.prestige} / ${engine.targetPrestige}`;
  elPrestigeBar.style.width = `${Math.min(100, (engine.prestige / engine.targetPrestige) * 100)}%`;

  elCycleVal.textContent = engine.endlessMode ? `${engine.cycle}` : `${engine.cycle} / ${MAX_CYCLES}`;
  elWeatherIcon.textContent = weather.icon;
  elWeatherVal.textContent = weather.name;
  elWeatherNext.textContent = `Next: ${nextWeather.name}`;

  elApVal.textContent = `${engine.ap} / ${engine.maxAp}`;
  elDewVal.textContent = `${engine.dew}`;
  elBrassVal.textContent = `${engine.brass}`;
  elIntegrityVal.textContent = `${engine.integrity} / ${engine.maxIntegrity}`;

  const cur = engine.getCurrent(0);
  const nextCur = engine.getCurrent(1);
  document.getElementById('current-val').textContent = `${cur.icon} ${cur.name}`;
  document.getElementById('current-next').textContent = `Next: ${nextCur.icon} ${nextCur.name}`;

  elPrismWestLabel.textContent = PRISM_POSITIONS[engine.prismWest].label;
  elPrismEastLabel.textContent = PRISM_POSITIONS[engine.prismEast].label;

  const mooredCount = engine.barges.filter((b) => b.moored).length;
  document.getElementById('obj-progress').textContent =
    `✿ ${engine.prestige}/${engine.targetPrestige} · ⚓ ${mooredCount}/${engine.barges.length}`;
  syncAlertBadge();

  elLog.innerHTML = '';
  for (const entry of engine.logs.slice(0, 18)) {
    const li = document.createElement('li');
    li.className = entry.tone || 'info';
    li.textContent = `[C${entry.cycle}] ${entry.text}`;
    elLog.appendChild(li);
  }

  updateInspector();

  if (engine.gameOver) {
    showEndModal(engine.gameOver);
  }
}

function updateInspector() {
  if (selectedCapstan) {
    elInspTitle.textContent = selectedCapstan.name;
    elInspCoords.textContent = '2×2 Hub';
    elInspDesc.textContent = 'Spinning this brass capstan rotates its 4 surrounding beds and aqueducts by 90°.';
    elInspClimate.classList.add('hidden');
    elSpecBox.classList.add('hidden');
    elCapBox.classList.remove('hidden');
    return;
  }

  elCapBox.classList.add('hidden');
  const target = renderer.selectedTile || renderer.hoverTile;
  if (!target) {
    elInspTitle.textContent = 'Conservatory Bed';
    elInspCoords.textContent = '(--, --)';
    elInspDesc.textContent = 'Hover or click any planter bed, brass capstan, or aqueduct to inspect its microclimate.';
    elInspClimate.classList.add('hidden');
    elSpecBox.classList.add('hidden');
    return;
  }

  const tile = engine.getTile(target.x, target.y);
  if (!tile) return;

  elInspCoords.textContent = `(${tile.x + 1}, ${tile.y + 1})`;
  if (tile.isCistern) {
    elInspTitle.textContent = 'Stone Cistern';
    elInspDesc.textContent = 'Continuously supplies water to adjacent beds and connected Brass Aqueducts.';
    elInspClimate.classList.add('hidden');
    elSpecBox.classList.add('hidden');
    return;
  }

  const barge = engine.getBargeAt(tile.x, tile.y);
  if (barge) {
    elInspTitle.textContent = barge.name;
    elInspDesc.textContent = barge.moored
      ? `Moored on a Brass Plinth (${barge.cargo}). Permanently anchored for the Exhibition.`
      : `Heavy conservatory barge (${barge.cargo}). Push with WASD/Arrows or reel in with a Pressed Flora Ratchet!`;
    elInspClimate.classList.remove('hidden');
  } else if (tile.floraCapstan) {
    elInspTitle.textContent = 'Pressed Flora Ratchet';
    elInspDesc.textContent = `Ratchet notches wound: ${tile.floraCapstan.notches}. Click this machine to crank the pawl and reel an aligned Heavy Barge 1 tile closer (1 Turn).`;
    elInspClimate.classList.remove('hidden');
  } else {
    elInspTitle.textContent = tile.lantern
      ? 'Steam Lantern Bed'
      : tile.isMooring
      ? 'Brass Mooring Plinth'
      : 'Conservatory Bed';
    elInspDesc.textContent = tile.pipe
      ? `Equipped with a Brass ${tile.pipe.kind === 'straight' ? 'Aqueduct' : 'Elbow'} (${tile.pipeWet ? 'Flowing' : 'Dry'}).`
      : tile.isMooring
      ? 'Push a Heavy Barge onto this ⚓ plinth for +15 Prestige & +2 Brass.'
      : 'Stone planter bed. Plant specimens or route brass aqueducts across it.';
  }

  elInspClimate.classList.remove('hidden');
  elChipLight.textContent = tile.sunlit
    ? tile.sunStrength >= 2
      ? '☀ High Sun'
      : '🌤 Sunbeam'
    : '🌙 Shaded';
  elChipWater.textContent = tile.current
    ? `🌊 ${tile.current.icon} ${tile.current.name}`
    : tile.moist
    ? '💧 Moist'
    : '🏜 Dry';
  elChipWarmth.textContent = tile.frosted ? '❄ Frosted' : tile.warm ? '🔥 Warm' : '🌡 Mild';
  const sporeZone = engine.getSporeZoneAt(tile.x, tile.y);
  elChipBlight.textContent = tile.blight
    ? '☣ Blighted'
    : tile.blightWarning
    ? '⚠ Spores'
    : sporeZone
    ? '☣ Drift Zone'
    : '✦ Clear';

  if (tile.plant) {
    const p = tile.plant;
    const def = PLANTS[p.id];
    const ready = p.growth >= def.maxGrowth;
    elSpecBox.classList.remove('hidden');
    elSpecName.textContent = `${def.icon} ${def.name}`;
    elSpecStage.textContent = ready ? 'Full Bloom' : `Stage ${p.growth}/${def.maxGrowth}`;
    elSpecBar.style.width = `${(p.growth / def.maxGrowth) * 100}%`;

    const issues = [];
    if (def.needsSun && !tile.sunlit) issues.push('Needs Sunbeam');
    if (def.needsShade && tile.sunlit) issues.push('Needs Shade');
    if (def.needsWater && !tile.moist) issues.push('Needs Moisture');
    if (tile.frosted) issues.push('Chilled by Frost');
    if (tile.blight) issues.push('Damaged by Blight');

    elSpecStatus.textContent = ready
      ? `Ready to harvest for +${def.harvestPrestige} Prestige!`
      : issues.length
      ? `Stalled: ${issues.join(', ')}.`
      : 'Thriving — will grow on Cycle advance.';

    btnHarvest.classList.toggle('hidden', !ready);
  } else {
    elSpecBox.classList.add('hidden');
  }
}

// Canvas Events
canvas.addEventListener('mousemove', (e) => {
  const hit = renderer.screenToBoard(e.clientX, e.clientY);
  renderer.hoverCapstan = hit.capstan;
  renderer.hoverTile = hit.tile;
  canvas.style.cursor = hit.capstan ? 'pointer' : hit.tile ? 'crosshair' : 'default';
  if (!renderer.selectedTile && !selectedCapstan) {
    updateInspector();
  }
});

canvas.addEventListener('mouseleave', () => {
  renderer.hoverCapstan = null;
  renderer.hoverTile = null;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const hit = renderer.screenToBoard(e.clientX, e.clientY);
  if (hit.capstan) {
    const res = engine.spinCapstan(hit.capstan.id, -1);
    if (res.ok) audio.playCapstanSpin();
    else {
      audio.playError();
      showToast(res.reason);
    }
    updateHUD();
  }
});

canvas.addEventListener('click', (e) => {
  const hit = renderer.screenToBoard(e.clientX, e.clientY);

  if (hit.capstan) {
    selectedCapstan = hit.capstan;
    renderer.selectedTile = null;
    const res = engine.spinCapstan(hit.capstan.id, 1);
    if (res.ok) {
      audio.playCapstanSpin();
    } else {
      audio.playError();
      showToast(res.reason);
    }
    updateHUD();
    return;
  }

  if (!hit.tile) return;
  selectedCapstan = null;
  renderer.selectedTile = hit.tile;
  const { x, y } = hit.tile;
  const tile = engine.getTile(x, y);

  if (activeSelection.type === 'plant') {
    const res = engine.plantSpecimen(x, y, activeSelection.id);
    if (res.ok) {
      audio.playPlant();
    } else {
      audio.playError();
      showToast(res.reason);
    }
  } else if (activeSelection.id === 'inspect') {
    if (tile.floraCapstan) {
      const res = engine.crankFloraCapstan(x, y);
      if (res.ok) {
        if (res.moored) {
          audio.playBargeMoor();
          showToast('Ratchet Reeled & Moored Barge! +15 Prestige');
        } else {
          audio.playRatchet();
          showToast(`Ratchet cranked! Reeled ${res.barge.name}.`);
        }
      } else {
        audio.playError();
        showToast(res.reason);
      }
    } else if (tile.plant && tile.plant.growth >= PLANTS[tile.plant.id].maxGrowth) {
      const res = engine.harvestPlant(x, y);
      if (res.ok) {
        audio.playHarvest();
        showToast(`Harvested! +${res.prestige} Prestige`);
      }
    }
  } else {
    const res = engine.placeBrassware(x, y, activeSelection.id);
    if (res.ok) {
      if (res.moored) {
        audio.playBargeMoor();
        showToast('Ratchet Reeled & Moored Barge! +15 Prestige');
      } else if (res.barge) {
        audio.playRatchet();
      } else if (res.dispersedCloud) {
        audio.playHarvest();
        showToast('Dispersed Spore-Drift Cloud! +5 Prestige');
      } else {
        audio.playBrassPlace();
      }
    } else {
      audio.playError();
      showToast(res.reason);
    }
  }

  updateHUD();
});

// Button listeners
document.getElementById('btn-prism-west').addEventListener('click', () => {
  const res = engine.shiftPrism('west');
  if (res.ok) audio.playPrism();
  else {
    audio.playError();
    showToast(res.reason);
  }
  updateHUD();
});

document.getElementById('btn-prism-east').addEventListener('click', () => {
  const res = engine.shiftPrism('east');
  if (res.ok) audio.playPrism();
  else {
    audio.playError();
    showToast(res.reason);
  }
  updateHUD();
});

document.getElementById('btn-end-cycle').addEventListener('click', () => {
  engine.advanceCycle();
  audio.playCycleBell();
  updateHUD();
});

btnHarvest.addEventListener('click', () => {
  if (!renderer.selectedTile) return;
  const res = engine.harvestPlant(renderer.selectedTile.x, renderer.selectedTile.y);
  if (res.ok) {
    audio.playHarvest();
    showToast(`Harvested! +${res.prestige} Prestige`);
  } else {
    audio.playError();
    showToast(res.reason);
  }
  updateHUD();
});

btnUproot.addEventListener('click', () => {
  if (!renderer.selectedTile) return;
  engine.uprootPlant(renderer.selectedTile.x, renderer.selectedTile.y);
  updateHUD();
});

btnCapCCW.addEventListener('click', () => {
  if (!selectedCapstan) return;
  const res = engine.spinCapstan(selectedCapstan.id, -1);
  if (res.ok) audio.playCapstanSpin();
  else {
    audio.playError();
    showToast(res.reason);
  }
  updateHUD();
});

btnCapCW.addEventListener('click', () => {
  if (!selectedCapstan) return;
  const res = engine.spinCapstan(selectedCapstan.id, 1);
  if (res.ok) audio.playCapstanSpin();
  else {
    audio.playError();
    showToast(res.reason);
  }
  updateHUD();
});

document.getElementById('btn-menu').addEventListener('click', () => {
  startScreen.classList.remove('hidden');
});

document.getElementById('btn-hud-restart').addEventListener('click', () => {
  audio.playCapstanSpin();
  restartConservatory(engine.level);
});

btnAudio.addEventListener('click', () => {
  audio.toggle();
  syncAudioUI();
});

document.getElementById('btn-lvl-1').addEventListener('click', () => {
  selectedLevel = 1;
  syncLevelButtons();
  engine.reset(1);
  updateHUD();
});

document.getElementById('btn-lvl-2').addEventListener('click', () => {
  if (!level2Unlocked) {
    audio.playError();
    showToast('Complete Level 1: Training Room to unlock Level 2!');
    return;
  }
  selectedLevel = 2;
  syncLevelButtons();
  engine.reset(2);
  updateHUD();
});

document.getElementById('btn-start-play').addEventListener('click', () => {
  audio.playCycleBell();
  if (engine.level !== selectedLevel) {
    engine.reset(selectedLevel);
    updateHUD();
  }
  startScreen.classList.add('hidden');
});

document.getElementById('btn-start-tutorial').addEventListener('click', () => {
  showTutorialModal(0);
});

document.getElementById('btn-start-instructions').addEventListener('click', () => {
  showGuideModal();
});

document.getElementById('btn-start-sound').addEventListener('click', () => {
  audio.toggle();
  syncAudioUI();
  if (audio.enabled) audio.playPrism();
});

document.getElementById('btn-start-restart').addEventListener('click', () => {
  audio.playCapstanSpin();
  restartConservatory();
});

document.getElementById('btn-tutorial').addEventListener('click', () => showTutorialModal(0));
document.getElementById('btn-guide').addEventListener('click', showGuideModal);
document.getElementById('modal-close').addEventListener('click', () => {
  modalOverlay.classList.add('hidden');
});

const keysDown = new Set();
const MOVE_CODES = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'KeyA', 'KeyD', 'KeyW', 'KeyS',
]);

// Keyboard shortcuts & character movement
window.addEventListener('keydown', (e) => {
  if (MOVE_CODES.has(e.code)) {
    keysDown.add(e.code);
    if (modalOverlay.classList.contains('hidden') && startScreen.classList.contains('hidden')) {
      e.preventDefault();
    }
    return;
  }

  if (
    e.code === 'KeyE' &&
    modalOverlay.classList.contains('hidden') &&
    startScreen.classList.contains('hidden')
  ) {
    e.preventDefault();
    const res = engine.activateNearbySwitch();
    if (res.ok) {
      if (res.kind === 'switch') {
        audio.playCapstanSpin();
        showToast(`Flipped ${res.sw.name}!`);
      } else if (res.moored) {
        audio.playBargeMoor();
        showToast('Ratchet Reeled & Moored Barge! +15 Prestige');
      } else {
        audio.playRatchet();
        showToast(`Ratchet cranked! Reeled ${res.barge.name}.`);
      }
      updateHUD();
    } else {
      audio.playError();
      showToast(res.reason);
    }
    return;
  }

  if (
    e.code === 'Space' &&
    modalOverlay.classList.contains('hidden') &&
    startScreen.classList.contains('hidden')
  ) {
    e.preventDefault();
    engine.advanceCycle();
    audio.playCycleBell();
    updateHUD();
  } else if (e.key === 'Escape') {
    if (!modalOverlay.classList.contains('hidden')) {
      modalOverlay.classList.add('hidden');
    } else {
      activeSelection = { type: 'tool', id: 'inspect' };
      syncPaletteActive();
    }
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

window.addEventListener('blur', () => {
  keysDown.clear();
});

const TUTORIAL_STEPS = [
  {
    title: '1. Operating Grand Brass Capstans',
    body: `
      <p>The conservatory floor holds <strong>4 Grand Brass Capstans</strong>, each framing a 2×2 turntable of planter beds, aqueducts, and Heavy Barges.</p>
      <ul>
        <li><strong>Click a Capstan Hub</strong>: Left-click rotates its 4 beds 90° clockwise; right-click rotates counter-clockwise (costs <strong>1 Brass Turn</strong>).</li>
        <li><strong>Floor Switches ([E])</strong>: Walk your Botanist (<strong>WASD / Arrows</strong>) next to any brass floor switch and press <strong>E</strong> to flip it remotely.</li>
      </ul>
      <div class="tutorial-callout">
        <strong>Try in Level 1:</strong> Spin the <strong>West Capstan</strong> clockwise once to swing the Sun-Orchid next to the Cistern &amp; Sunbeam!
      </div>
    `,
  },
  {
    title: '2. Pressed Flora Ratchets &amp; Heavy Barges',
    body: `
      <p><strong>Heavy Barges</strong> are tethered by braided rope to <strong>☸ Pressed Flora Ratchet</strong> winches.</p>
      <ul>
        <li><strong>Align First</strong>: If a barge is off-row, spin a Capstan or push it with <strong>WASD / Arrows</strong> so it lines up N/E/S/W with a Flora Ratchet.</li>
        <li><strong>Crank the Ratchet</strong>: Click the Flora Ratchet (or press <strong>E</strong> nearby) to reel the barge 1 tile closer onto an <strong>⚓ Mooring Plinth</strong> (+15 Prestige, +2 Brass).</li>
        <li><strong>Water Currents</strong>: Pushing <em>with</em> a current surges 2 tiles; pushing upstream requires a Flora Ratchet.</li>
      </ul>
      <div class="tutorial-callout">
        <strong>Avoid Jams:</strong> Never crank a Ratchet with 0 Brass Turns or no aligned barge—the ratchet will slip loudly!
      </div>
    `,
  },
  {
    title: '3. Avoiding Acoustic Walkway Sentries',
    body: `
      <p>In <strong>Level 2</strong>, <strong>Clockwork Acoustic Sentries</strong> patrol the central walkways (Row 3 &amp; Col 3) with visible listening rings.</p>
      <ul>
        <li><strong>Loud Operations</strong>: Spinning Capstans, cranking Flora Ratchets, pushing Heavy Barges, and <em>jammed/incorrect</em> cranks emit golden sound ripples.</li>
        <li><strong>Alert State (!)</strong>: If a sound ripple reaches a sentry's hearing ring, its lens turns <strong>crimson</strong> and it rushes to investigate!</li>
        <li><strong>How to Evade</strong>: Wait for sentries to patrol away before operating noisy machinery, and step off the central walkway when a sentry is alerted.</li>
      </ul>
      <div class="tutorial-callout">
        <strong>Silent Actions:</strong> Walking, planting specimens, harvesting blooms, and shifting Roof Prisms make <strong>zero noise</strong>.
      </div>
    `,
  },
  {
    title: '4. Ready for the Training Room',
    body: `
      <p>Start in <strong>Level 1: Conservatory Training Room</strong> (no sentries or blight) to practice Capstan rotations, barge alignment, and Flora Ratchet winching.</p>
      <p>Once you reach <strong>35 Prestige</strong>, proceed to <strong>Level 2: Royal Botanical Conservatory</strong>!</p>
    `,
  },
];

function showTutorialModal(step = 0) {
  const s = TUTORIAL_STEPS[step];
  const dots = TUTORIAL_STEPS.map(
    (_, i) => `<span class="tutorial-dot ${i <= step ? 'active' : ''}"></span>`
  ).join('');

  modalBody.innerHTML = `
    <div class="tutorial-steps">${dots}</div>
    <h2>🎓 ${s.title}</h2>
    ${s.body}
    <div class="modal-actions">
      ${step > 0 ? '<button id="btn-tut-prev" class="action-btn">← Previous</button>' : ''}
      ${
        step < TUTORIAL_STEPS.length - 1
          ? '<button id="btn-tut-next" class="primary-btn">Next →</button>'
          : '<button id="btn-tut-done" class="primary-btn">Start Level 1 Training →</button>'
      }
    </div>
  `;
  modalOverlay.classList.remove('hidden');

  const prev = document.getElementById('btn-tut-prev');
  if (prev) prev.addEventListener('click', () => showTutorialModal(step - 1));

  const next = document.getElementById('btn-tut-next');
  if (next) next.addEventListener('click', () => showTutorialModal(step + 1));

  const done = document.getElementById('btn-tut-done');
  if (done) {
    done.addEventListener('click', () => {
      modalOverlay.classList.add('hidden');
      startScreen.classList.add('hidden');
      audio.playCycleBell();
    });
  }
}

function showGuideModal() {
  modalBody.innerHTML = `
    <h2>Botanical Field Guide — Herbarium Capstan</h2>
    <p>Cultivate rare specimens inside the Royal Glass Conservatory and reach <strong>100 Prestige</strong> within <strong>12 Cycles</strong>.</p>
    <ul>
      <li><strong>Botanist Movement &amp; [E] Switches:</strong> Walk across the conservatory floor with <strong>Arrow Keys</strong> or <strong>W A S D</strong>. Stand near a brass floor switch or Flora Ratchet and press <strong>E</strong> to activate it!</li>
      <li><strong>Heavy Barges &amp; Flora Ratchets:</strong> Push heavy barges onto <strong>⚓ Brass Mooring Plinths</strong> (+15 Prestige, +2 Brass), or click a <strong>☸ Pressed Flora Ratchet</strong> machine to crank its pawl and reel in any aligned barge!</li>
      <li><strong>Shifting Water Currents:</strong> Currents shift each cycle (→ ↓ ← ↑). Pushing a barge <em>with</em> a current surges it 2 tiles; pushing upstream is blocked without a Flora Ratchet, and unmoored barges drift 1 tile on cycle advance.</li>
      <li><strong>Acoustic Walkway Sentries:</strong> Clockwork sentries patrol the central walkways and investigate nearby mechanical noise (Capstans, Ratchets, Barge rumbles). Avoid being caught while they are alerted!</li>
      <li><strong>Brass Capstans:</strong> Click any of the 4 brass hubs on the floor to rotate its 2×2 platform of planter beds and aqueducts 90° (right-click for counter-clockwise).</li>
      <li><strong>Roof Sun-Prisms:</strong> Shift the West &amp; East Prisms at the top of the glasshouse to steer golden sunbeams. Your <strong>1st prism shift each cycle is free</strong>!</li>
      <li><strong>Aqueducts &amp; Cisterns:</strong> Route brass pipes from the Stone Cisterns to hydrate adjacent beds.</li>
      <li><strong>Frost Night &amp; Blight:</strong> Every 4th cycle brings Frost Night—protect outer beds with <strong>Cinder-Lotus</strong> or <strong>Steam Lanterns</strong>. Clear Blight Spores with <strong>Moon-Ferns</strong>, <strong>Clockwork Pitchers</strong>, or <strong>Steam Purge</strong>.</li>
      <li><strong>Full Bloom:</strong> Click a glowing Full Bloom specimen in Inspect mode (or use the Inspector button) to harvest it for free!</li>
    </ul>
    <div class="modal-actions">
      <button id="btn-modal-ok" class="primary-btn">Return to Conservatory</button>
    </div>
  `;
  modalOverlay.classList.remove('hidden');
  document.getElementById('btn-modal-ok').addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
  });
}

function showEndModal(outcome) {
  const isWin = outcome === 'victory';
  const isTraining = engine.level === 1;
  if (isWin) {
    markLevelCompleted(engine.level);
  }
  const allComplete = isWin && !isTraining && level1Completed && level2Completed;

  if (isWin && isTraining) {
    modalBody.innerHTML = `
      <div class="appreciation-card">
        <div class="appreciation-seal">✿ ⚙ ✿</div>
        <h3>Royal Botanical Society — Certificate of Appreciation</h3>
        <p>With gratitude for your steady hand at the Capstans and mastery of the Training Room, <strong>Level 2: Spore Drift Conservatory</strong> is now <strong>unlocked</strong>!</p>
        <div class="appreciation-stats">
          <span>✿ Prestige: <strong>${engine.prestige}</strong></span>
          <span>◷ Cycles Used: <strong>${engine.cycle}</strong></span>
        </div>
      </div>
      <div class="modal-actions">
        <button id="btn-next-level" class="primary-btn">Move to Level 2 →</button>
        <button id="btn-home-page" class="action-btn">Home Page</button>
        <button id="btn-restart" class="action-btn">Replay Level 1</button>
      </div>
    `;
  } else if (allComplete) {
    modalBody.innerHTML = `
      <div class="appreciation-card">
        <div class="appreciation-seal">🏆 ✿ ⚙ ✿ 🏆</div>
        <h3>Grand Conservatory Master — Final Victory!</h3>
        <p>You have conquered both the <strong>Conservatory Training Room</strong> and the <strong>Spore Drift Conservatory</strong>, mastering every Capstan, Ratchet, Current, and Sentry in the Royal Glasshouse!</p>
        <div class="appreciation-stats">
          <span>✿ Final Prestige: <strong>${engine.prestige}</strong></span>
          <span>◷ Cycles: <strong>${engine.cycle} / ${MAX_CYCLES}</strong></span>
          <span>❖ Integrity: <strong>${engine.integrity} / ${engine.maxIntegrity}</strong></span>
        </div>
      </div>
      <div class="modal-actions">
        <button id="btn-play-again" class="primary-btn">Play Again (Level 1)</button>
        <button id="btn-endless" class="action-btn">Continue Endless Mode</button>
        <button id="btn-home-page" class="action-btn">Home Page</button>
      </div>
    `;
  } else {
    modalBody.innerHTML = `
      <h2>${isWin ? '✿ Spore Drift Conservatory Cleared!' : '❖ Conservatory Compromised'}</h2>
      <p>${
        isWin
          ? `Your glasshouse dazzled the Royal Botanical Society with <strong>${engine.prestige} Prestige</strong> in Cycle ${engine.cycle}!`
          : `The exhibition concluded at Cycle ${engine.cycle} with <strong>${engine.prestige} Prestige</strong> and ${engine.integrity} Glass Integrity.`
      }</p>
      <div class="modal-actions">
        <button id="btn-restart" class="primary-btn">Replay Level ${engine.level}</button>
        <button id="btn-home-page" class="action-btn">Home Page</button>
        ${isWin && !isTraining ? '<button id="btn-endless" class="action-btn">Continue Endless Mode</button>' : ''}
      </div>
    `;
  }
  modalOverlay.classList.remove('hidden');
  const btnNext = document.getElementById('btn-next-level');
  if (btnNext) {
    btnNext.addEventListener('click', () => {
      restartConservatory(2);
    });
  }
  const btnPlayAgain = document.getElementById('btn-play-again');
  if (btnPlayAgain) {
    btnPlayAgain.addEventListener('click', () => {
      restartConservatory(1);
    });
  }
  document.getElementById('btn-home-page').addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
    startScreen.classList.remove('hidden');
    syncLevelButtons();
  });
  const btnRestart = document.getElementById('btn-restart');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      restartConservatory(engine.level);
    });
  }
  const btnEndless = document.getElementById('btn-endless');
  if (btnEndless) {
    btnEndless.addEventListener('click', () => {
      engine.endlessMode = true;
      engine.gameOver = null;
      modalOverlay.classList.add('hidden');
      updateHUD();
    });
  }
}

// Animation & Resize loop
window.addEventListener('resize', () => renderer.resize());
buildPalettes();
renderer.resize();
syncLevelButtons();
syncAudioUI();
updateHUD();

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (modalOverlay.classList.contains('hidden') && startScreen.classList.contains('hidden')) {
    let dx = 0;
    let dy = 0;
    if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) dx -= 1;
    if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) dx += 1;
    if (keysDown.has('ArrowUp') || keysDown.has('KeyW')) dy -= 1;
    if (keysDown.has('ArrowDown') || keysDown.has('KeyS')) dy += 1;
    const moveRes = engine.movePlayer(dx, dy, dt);
    if (moveRes.moored) {
      audio.playBargeMoor();
      showToast('Barge Moored! +15 Prestige & +2 Brass');
      updateHUD();
    } else if (moveRes.pushed) {
      audio.playBargePush();
    } else if (moveRes.blockedReason) {
      showToast(moveRes.blockedReason);
    }

    const sentryRes = engine.updateSentries(dt);
    if (sentryRes.caught) {
      audio.playSentryAlert();
      showToast('Acoustic Sentry intercepted you!');
      updateHUD();
    }
    syncAlertBadge();

    const sporeRes = engine.updateSporeClouds(dt);
    if (sporeRes.contaminated) {
      audio.playError();
      showToast('Spore-Drift Cloud contaminated you!');
      updateHUD();
    }
  } else {
    engine.movePlayer(0, 0, dt);
  }

  engine.updateAnimations(dt);

  renderer.draw(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
