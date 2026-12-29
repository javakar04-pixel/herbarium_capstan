(() => {
const HC = (globalThis.HC = globalThis.HC || {});
const { DIRS, GameEngine, ConservatoryRenderer, audio } = HC;

const engine = new GameEngine();
const canvas = document.getElementById('game-canvas');
const renderer = new ConservatoryRenderer(canvas, engine);

let selectedLevel = 1;
let level1Done = false;
let level2Done = false;
let level2Unlocked = false;
let endModalShown = false;
let toastTimer = null;

try {
  level2Unlocked = localStorage.getItem('hc_l2_unlocked') === '1';
  level1Done = localStorage.getItem('hc_l1_done') === '1';
  level2Done = localStorage.getItem('hc_l2_done') === '1';
} catch {
  // ignore storage errors
}

const mainMenu = document.getElementById('main-menu');
const modalOverlay = document.getElementById('modal-overlay');
const modalBody = document.getElementById('modal-body');
const elToast = document.getElementById('toast-banner');

function showToast(msg) {
  elToast.textContent = msg;
  elToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.add('hidden'), 2400);
}

function syncAudioUI() {
  const on = audio.enabled;
  document.getElementById('btn-audio').textContent = on ? '🔊' : '🔇';
  document.getElementById('menu-sound-label').textContent = on ? '🔊 Sound: On' : '🔇 Sound: Off';
}

function syncLevelPills() {
  const b1 = document.getElementById('btn-lvl-1');
  const b2 = document.getElementById('btn-lvl-2');
  b1.classList.toggle('active', selectedLevel === 1);
  b2.classList.toggle('active', selectedLevel === 2);
  b2.classList.toggle('locked', !level2Unlocked);
  b2.textContent = level2Unlocked
    ? 'Level 2: Spore Drift Conservatory'
    : '🔒 Level 2: Spore Drift Conservatory';
}

function startLevel(levelId) {
  selectedLevel = levelId;
  endModalShown = false;
  engine.loadLevel(levelId);
  renderer.resize();
  mainMenu.classList.add('hidden');
  modalOverlay.classList.add('hidden');
  syncLevelPills();
  updateHUD();
}

function updateHUD() {
  document.getElementById('hud-level').textContent = engine.level.subtitle;
  const docked = engine.barges.filter((b) => b.docked).length;
  document.getElementById('hud-barges').textContent = `${docked} / ${engine.barges.length}`;

  const cur = engine.getCurrent();
  document.getElementById('hud-current').textContent = `${cur.icon} ${cur.name}`;
  document.getElementById('hud-current-timer').textContent = `Shift in ${Math.ceil(engine.currentTimer)}s`;

  const elSen = document.getElementById('hud-sentry');
  const hasAlert = engine.sentries.some((s) => s.state === 'alert');
  const hasSusp = engine.sentries.some((s) => s.state === 'suspicious');
  elSen.className = hasAlert ? 'status-alert' : hasSusp ? 'status-warn' : 'status-calm';
  elSen.textContent = hasAlert ? '🚨 Alert!' : hasSusp ? '? Investigating' : '✦ Calm';

  const maxSpore = engine.sporeZones.length
    ? Math.floor(Math.max(...engine.sporeZones.map((z) => z.contamination)))
    : 0;
  document.getElementById('hud-spores').textContent = `${maxSpore}%`;
  document.getElementById('hud-integrity').textContent = `${engine.integrity} / ${engine.maxIntegrity}`;

  // Objectives
  const objList = document.getElementById('hud-objectives');
  objList.innerHTML = '';
  engine.level.objectives.forEach((text, i) => {
    const li = document.createElement('li');
    const done = engine.status === 'victory' || (i === 0 && docked >= 1 && engine.barges.length > 1);
    if (done) li.className = 'done';
    li.textContent = text;
    objList.appendChild(li);
  });

  // Capstan status
  const nearCap = engine.getNearestCapstan();
  const capStatus = document.getElementById('cap-status');
  if (nearCap) {
    const dir = DIRS[nearCap.pullDirIndex];
    const barge = nearCap.connectedBargeId
      ? engine.barges.find((b) => b.id === nearCap.connectedBargeId)
      : null;
    capStatus.textContent = barge
      ? `${nearCap.name}: Rope linked to ${barge.name}. Pull Dir: ${dir.label}`
      : `${nearCap.name}: Ready (Reach ${nearCap.reach} tiles). Pull Dir: ${dir.label}`;
  } else {
    capStatus.textContent = 'Walk near a Pressed-Flora Capstan to connect rope & pull.';
  }

  // Logs
  const logEl = document.getElementById('event-log');
  logEl.innerHTML = '';
  for (const entry of engine.logs.slice(0, 14)) {
    const li = document.createElement('li');
    li.className = entry.tone || 'info';
    li.textContent = `[${entry.time}s] ${entry.text}`;
    logEl.appendChild(li);
  }

  if ((engine.status === 'victory' || engine.status === 'defeat') && !endModalShown) {
    endModalShown = true;
    showEndModal();
  }
}

function showHowToPlay() {
  modalBody.innerHTML = `
    <h2>📖 How to Play — Herbarium Capstan</h2>
    <p>Transport heavy barges through the conservatory water canals to their <strong>⚓ Destination Docks</strong>.</p>
    <ul>
      <li><strong>Move:</strong> Walk across wooden walkways and bridges with <strong>WASD</strong> or <strong>Arrow Keys</strong>. You cannot step into water canals or walls.</li>
      <li><strong>Capstan Controls:</strong> Stand near a Pressed-Flora Capstan:
        <br>• Press <strong>E</strong> to <strong>Connect Rope</strong> to a nearby barge within reach, then press <strong>E</strong> again to <strong>Pull</strong> it 1 canal tile.
        <br>• Press <strong>R</strong> to cycle the <strong>Pull Direction</strong> (↑ → ↓ ←).
        <br>• Press <strong>X</strong> to <strong>Disconnect</strong> the rope.</li>
      <li><strong>Water Currents:</strong> Currents periodically shift direction and drift undocked barges. Strong currents block opposing pulls—wait for the shift!</li>
      <li><strong>Sound-Sensitive Sentries:</strong> Capstan pulls and loud errors (out-of-reach / blocked pulls) emit sound ripples. Alerted sentries rush to investigate and catch you!</li>
      <li><strong>Spore-Drift Hazards:</strong> Green spore zones gradually contaminate walkways; at 70%+, contaminated paths become blocked.</li>
    </ul>
    <div class="modal-actions">
      <button id="btn-modal-ok" class="primary-btn">Got It</button>
    </div>
  `;
  modalOverlay.classList.remove('hidden');
  document.getElementById('btn-modal-ok').addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
  });
}

function showPauseModal() {
  if (engine.status === 'playing') engine.status = 'paused';
  modalBody.innerHTML = `
    <h2>⏸ Conservatory Paused</h2>
    <p>Take a moment to study the water currents and sentry patrol routes.</p>
    <div class="modal-actions">
      <button id="btn-resume" class="primary-btn">▶ Resume</button>
      <button id="btn-pause-restart" class="action-btn">↺ Restart Level</button>
      <button id="btn-pause-menu" class="action-btn">Main Menu</button>
    </div>
  `;
  modalOverlay.classList.remove('hidden');
  document.getElementById('btn-resume').addEventListener('click', () => {
    engine.status = 'playing';
    modalOverlay.classList.add('hidden');
  });
  document.getElementById('btn-pause-restart').addEventListener('click', () => {
    startLevel(engine.levelId);
  });
  document.getElementById('btn-pause-menu').addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
    mainMenu.classList.remove('hidden');
  });
}

function showEndModal() {
  const won = engine.status === 'victory';
  if (won) {
    audio.playVictory();
    if (engine.levelId === 1) {
      level1Done = true;
      level2Unlocked = true;
    } else if (engine.levelId === 2) {
      level2Done = true;
    }
    try {
      if (level1Done) {
        localStorage.setItem('hc_l1_done', '1');
        localStorage.setItem('hc_l2_unlocked', '1');
      }
      if (level2Done) localStorage.setItem('hc_l2_done', '1');
    } catch {
      // ignore
    }
    syncLevelPills();
  } else {
    audio.playFail();
  }

  const allComplete = won && engine.levelId === 2 && level1Done && level2Done;

  if (won && engine.levelId === 1) {
    modalBody.innerHTML = `
      <div class="appreciation-card">
        <div class="appreciation-seal">✿ ⚙ ✿</div>
        <h2>Training Conservatory Complete!</h2>
        <p>You mastered rope connections, capstan pulling, currents, and sentry stealth. <strong>Level 2: Spore Drift Conservatory</strong> is now unlocked!</p>
      </div>
      <div class="modal-actions">
        <button id="btn-next-lvl" class="primary-btn">Proceed to Level 2 →</button>
        <button id="btn-retry-lvl" class="action-btn">Replay Level 1</button>
        <button id="btn-end-menu" class="action-btn">Main Menu</button>
      </div>
    `;
  } else if (allComplete) {
    modalBody.innerHTML = `
      <div class="appreciation-card">
        <div class="appreciation-seal">🏆 ✿ ⚙ ✿ 🏆</div>
        <h2>Grand Conservatory Master — Final Victory!</h2>
        <p>You conquered both the <strong>Training Conservatory</strong> and the <strong>Spore Drift Conservatory</strong> in ${Math.floor(engine.elapsed)}s with ${engine.integrity}/${engine.maxIntegrity} Integrity!</p>
      </div>
      <div class="modal-actions">
        <button id="btn-play-again" class="primary-btn">Play Again (Level 1)</button>
        <button id="btn-end-menu" class="action-btn">Main Menu</button>
      </div>
    `;
  } else if (won) {
    modalBody.innerHTML = `
      <h2>✿ ${engine.level.name} Cleared!</h2>
      <p>All heavy barges safely reached their destination docks in ${Math.floor(engine.elapsed)}s!</p>
      <div class="modal-actions">
        <button id="btn-retry-lvl" class="primary-btn">Replay Level 2</button>
        <button id="btn-end-menu" class="action-btn">Main Menu</button>
      </div>
    `;
  } else {
    modalBody.innerHTML = `
      <h2>❖ Mission Failed</h2>
      <p>${engine.failReason}</p>
      <div class="modal-actions">
        <button id="btn-retry-lvl" class="primary-btn">↺ Retry Level ${engine.levelId}</button>
        <button id="btn-end-menu" class="action-btn">Main Menu</button>
      </div>
    `;
  }

  modalOverlay.classList.remove('hidden');
  const nextBtn = document.getElementById('btn-next-lvl');
  if (nextBtn) nextBtn.addEventListener('click', () => startLevel(2));
  const playAgain = document.getElementById('btn-play-again');
  if (playAgain) playAgain.addEventListener('click', () => startLevel(1));
  const retryBtn = document.getElementById('btn-retry-lvl');
  if (retryBtn) retryBtn.addEventListener('click', () => startLevel(engine.levelId));
  document.getElementById('btn-end-menu').addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
    mainMenu.classList.remove('hidden');
  });
}

// Capstan action helper
function handleCapstanE() {
  const res = engine.interactNearestCapstan();
  if (res.ok) {
    if (res.action === 'connect') audio.playConnect();
    else if (res.moored) {
      audio.playBargeMoor();
      showToast(`${res.barge.name} Docked!`);
    } else {
      audio.playRatchet();
    }
  } else {
    if (res.loud) audio.playSentryAlert();
    else audio.playError();
    showToast(res.reason);
  }
  updateHUD();
}

function handleCapstanR() {
  const res = engine.cycleCapstanDir();
  if (res.ok) {
    audio.playConnect();
    showToast(`Pull Direction: ${res.dir.label}`);
  } else {
    audio.playError();
    showToast(res.reason);
  }
  updateHUD();
}

function handleCapstanX() {
  const res = engine.disconnectNearestCapstan();
  if (res.ok) {
    audio.playDisconnect();
    showToast('Rope disconnected.');
  } else {
    audio.playError();
    showToast(res.reason);
  }
  updateHUD();
}

// Button listeners
document.getElementById('btn-lvl-1').addEventListener('click', () => {
  selectedLevel = 1;
  syncLevelPills();
});

document.getElementById('btn-lvl-2').addEventListener('click', () => {
  if (!level2Unlocked) {
    audio.playError();
    showToast('Complete Level 1 to unlock Level 2!');
    return;
  }
  selectedLevel = 2;
  syncLevelPills();
});

document.getElementById('btn-play').addEventListener('click', () => {
  startLevel(selectedLevel);
  try { audio.playConnect(); } catch {}
});

document.getElementById('btn-howto').addEventListener('click', showHowToPlay);
document.getElementById('btn-help').addEventListener('click', showHowToPlay);

document.getElementById('btn-sound-menu').addEventListener('click', () => {
  audio.toggle();
  syncAudioUI();
});
document.getElementById('btn-audio').addEventListener('click', () => {
  audio.toggle();
  syncAudioUI();
});

document.getElementById('btn-exit').addEventListener('click', () => {
  modalBody.innerHTML = `
    <h2>Thank You for Playing Herbarium Capstan</h2>
    <p>You may close this browser tab or return to the conservatory anytime.</p>
    <div class="modal-actions">
      <button id="btn-back-menu" class="primary-btn">Return to Main Menu</button>
    </div>
  `;
  modalOverlay.classList.remove('hidden');
  document.getElementById('btn-back-menu').addEventListener('click', () => {
    modalOverlay.classList.add('hidden');
  });
});

document.getElementById('btn-pause').addEventListener('click', showPauseModal);
document.getElementById('btn-restart').addEventListener('click', () => startLevel(engine.levelId));
document.getElementById('btn-menu').addEventListener('click', () => {
  engine.status = 'paused';
  mainMenu.classList.remove('hidden');
});

document.getElementById('modal-close').addEventListener('click', () => {
  modalOverlay.classList.add('hidden');
  if (engine.status === 'paused' && mainMenu.classList.contains('hidden')) {
    engine.status = 'playing';
  }
});

document.getElementById('btn-cap-e').addEventListener('click', handleCapstanE);
document.getElementById('btn-cap-r').addEventListener('click', handleCapstanR);
document.getElementById('btn-cap-x').addEventListener('click', handleCapstanX);

// Keyboard controls
const keysDown = new Set();
const MOVE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS']);

window.addEventListener('keydown', (e) => {
  if (MOVE_KEYS.has(e.code)) {
    keysDown.add(e.code);
    if (mainMenu.classList.contains('hidden') && modalOverlay.classList.contains('hidden')) {
      e.preventDefault();
    }
    return;
  }

  if (!mainMenu.classList.contains('hidden') || !modalOverlay.classList.contains('hidden')) {
    if (e.code === 'Escape' && !modalOverlay.classList.contains('hidden')) {
      modalOverlay.classList.add('hidden');
      if (engine.status === 'paused') engine.status = 'playing';
    }
    return;
  }

  if (e.code === 'KeyE') {
    e.preventDefault();
    handleCapstanE();
  } else if (e.code === 'KeyR') {
    e.preventDefault();
    handleCapstanR();
  } else if (e.code === 'KeyX') {
    e.preventDefault();
    handleCapstanX();
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    e.preventDefault();
    showPauseModal();
  }
});

window.addEventListener('keyup', (e) => keysDown.delete(e.code));
window.addEventListener('blur', () => keysDown.clear());
window.addEventListener('resize', () => renderer.resize());

// Init
syncLevelPills();
syncAudioUI();
renderer.resize();
updateHUD();

let lastTime = performance.now();
let hudTick = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (mainMenu.classList.contains('hidden') && modalOverlay.classList.contains('hidden') && engine.status === 'playing') {
    let dx = 0;
    let dy = 0;
    if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) dx -= 1;
    if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) dx += 1;
    if (keysDown.has('ArrowUp') || keysDown.has('KeyW')) dy -= 1;
    if (keysDown.has('ArrowDown') || keysDown.has('KeyS')) dy += 1;
    engine.movePlayer(dx, dy, dt);

    const res = engine.update(dt);
    if (res.event === 'sentry_catch') {
      audio.playSentryAlert();
      showToast('Caught by Sentry! -1 Stealth Integrity');
    }
    hudTick += dt;
    if (hudTick >= 0.25 || res.event) {
      hudTick = 0;
      updateHUD();
    }
  } else {
    // Still animate barges/motes softly in menu background
    engine.update(0);
  }

  renderer.draw(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();
