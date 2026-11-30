(() => {
  'use strict';

  // Background snow canvas
  const snowCanvas = document.getElementById('snowBg');
  const snowCtx = snowCanvas.getContext('2d');
  const bgFlakes = [];

  function resizeSnow() {
    snowCanvas.width = window.innerWidth;
    snowCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeSnow);
  resizeSnow();

  for (let i = 0; i < 85; i++) {
    bgFlakes.push({
      x: Math.random() * snowCanvas.width,
      y: Math.random() * snowCanvas.height,
      r: 1.2 + Math.random() * 2.8,
      vy: 0.4 + Math.random() * 1.1,
      vx: -0.35 + Math.random() * 0.7,
      alpha: 0.35 + Math.random() * 0.55,
    });
  }

  function renderBgSnow() {
    snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
    for (const f of bgFlakes) {
      f.x += f.vx;
      f.y += f.vy;
      if (f.y > snowCanvas.height + 6) {
        f.y = -6;
        f.x = Math.random() * snowCanvas.width;
      }
      if (f.x < -6) f.x = snowCanvas.width + 6;
      if (f.x > snowCanvas.width + 6) f.x = -6;
      snowCtx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fill();
    }
    requestAnimationFrame(renderBgSnow);
  }
  requestAnimationFrame(renderBgSnow);

  // Main game canvas & UI elements
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  const stageVal = document.getElementById('stageVal');
  const scoreVal = document.getElementById('scoreVal');
  const highScoreVal = document.getElementById('highScoreVal');
  const livesVal = document.getElementById('livesVal');
  const activeBuffsEl = document.getElementById('activeBuffs');

  const overlay = document.getElementById('overlay');
  const overlayEmoji = document.getElementById('overlayEmoji');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayDesc = document.getElementById('overlayDesc');
  const startBtn = document.getElementById('startBtn');
  const soundBtn = document.getElementById('soundBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');

  const HIGH_SCORE_KEY = 'xmas_brick_breaker_highscore_v1';
  let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);
  highScoreVal.textContent = highScore.toLocaleString();

  // Web Audio API synthesizer for festive sound effects
  let soundEnabled = true;
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playTone(freq, duration = 0.08, type = 'sine', volume = 0.12, slideTo = null) {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playJingle(notes) {
    if (!soundEnabled) return;
    notes.forEach(([freq, delay, dur]) => {
      setTimeout(() => playTone(freq, dur || 0.12, 'triangle', 0.12), delay);
    });
  }

  // Stage definitions (11 cols x 7 rows)
  // 0 = empty
  // 1 = Red Gift (1 HP)
  // 2 = Green Gift (1 HP)
  // 3 = Blue Ice Gift (2 HP)
  // 4 = Gold Star Brick (3 HP, high score + guaranteed item)
  // 5 = Candy/Steel Indestructible (optional, none or sparse)
  const STAGES = [
    {
      name: '크리스마스 트리',
      grid: [
        [0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 2, 1, 2, 0, 0, 0, 0],
        [0, 0, 0, 2, 3, 2, 3, 2, 0, 0, 0],
        [0, 0, 2, 1, 2, 4, 2, 1, 2, 0, 0],
        [0, 2, 3, 2, 1, 2, 1, 2, 3, 2, 0],
        [2, 1, 2, 3, 2, 1, 2, 3, 2, 1, 2],
        [0, 0, 0, 0, 3, 3, 3, 0, 0, 0, 0],
      ],
    },
    {
      name: '산타의 선물 상자',
      grid: [
        [0, 0, 4, 1, 0, 0, 0, 1, 4, 0, 0],
        [0, 1, 1, 1, 1, 4, 1, 1, 1, 1, 0],
        [2, 2, 2, 2, 2, 4, 2, 2, 2, 2, 2],
        [2, 3, 1, 3, 2, 4, 2, 3, 1, 3, 2],
        [2, 2, 4, 4, 4, 4, 4, 4, 4, 2, 2],
        [1, 3, 2, 1, 2, 4, 2, 1, 2, 3, 1],
        [1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1],
      ],
    },
    {
      name: '겨울 눈사람',
      grid: [
        [0, 0, 0, 1, 1, 4, 1, 1, 0, 0, 0],
        [0, 0, 0, 3, 3, 3, 3, 3, 0, 0, 0],
        [0, 0, 3, 1, 3, 4, 3, 1, 3, 0, 0],
        [0, 0, 0, 2, 1, 2, 1, 2, 0, 0, 0],
        [0, 0, 3, 3, 4, 3, 4, 3, 3, 0, 0],
        [0, 3, 2, 3, 1, 3, 1, 3, 2, 3, 0],
        [0, 0, 3, 3, 3, 4, 3, 3, 3, 0, 0],
      ],
    },
    {
      name: '산타 마을 별빛 축제',
      grid: [
        [4, 0, 2, 1, 3, 4, 3, 1, 2, 0, 4],
        [1, 3, 0, 2, 4, 1, 4, 2, 0, 3, 1],
        [2, 1, 3, 0, 3, 2, 3, 0, 3, 1, 2],
        [3, 2, 1, 4, 0, 4, 0, 4, 1, 2, 3],
        [2, 3, 2, 1, 3, 2, 3, 1, 2, 3, 2],
        [1, 1, 4, 2, 1, 4, 1, 2, 4, 1, 1],
        [5, 0, 3, 3, 2, 1, 2, 3, 3, 0, 5],
      ],
    },
  ];

  // Item catalog
  const ITEM_TYPES = [
    { id: 'wide', label: '썰매 확장', icon: '🎁', color: '#38bdf8', weight: 22, debuff: false },
    { id: 'multi', label: '멀티볼 x3', icon: '❄️', color: '#a855f7', weight: 18, debuff: false },
    { id: 'fire', label: '불꽃 관통볼', icon: '🔥', color: '#fb923c', weight: 15, debuff: false },
    { id: 'laser', label: '눈덩이 대포', icon: '🔫', color: '#facc15', weight: 16, debuff: false },
    { id: 'slow', label: '슬로우', icon: '🐢', color: '#34d399', weight: 12, debuff: false },
    { id: 'life', label: '하트 +1', icon: '❤️', color: '#fb7185', weight: 8, debuff: false },
    { id: 'coal', label: '석탄(축소)', icon: '🪨', color: '#64748b', weight: 9, debuff: true },
  ];

  function pickRandomItem() {
    const total = ITEM_TYPES.reduce((s, t) => s + t.weight, 0);
    let r = Math.random() * total;
    for (const t of ITEM_TYPES) {
      r -= t.weight;
      if (r <= 0) return t;
    }
    return ITEM_TYPES[0];
  }

  // Game state
  const state = {
    mode: 'title', // 'title' | 'playing' | 'paused' | 'stageClear' | 'gameOver' | 'victory'
    stageIndex: 0,
    score: 0,
    lives: 3,
    combo: 0,
    paddle: {
      w: 118,
      baseW: 118,
      h: 18,
      x: W / 2 - 59,
      y: H - 42,
      speed: 8.5,
    },
    balls: [],
    bricks: [],
    items: [],
    lasers: [],
    particles: [],
    floatingTexts: [],
    buffs: {
      wide: 0,
      fire: 0,
      laser: 0,
      slow: 0,
      shrink: 0,
    },
    laserCooldown: 0,
    keys: { left: false, right: false },
    snowDecor: Array.from({ length: 36 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1 + Math.random() * 2,
      vy: 0.35 + Math.random() * 0.75,
    })),
  };

  function createBall(attached = false, x = null, y = null, vx = null, vy = null) {
    const speed = 5.4 + state.stageIndex * 0.35;
    const angle = -Math.PI / 2 + (Math.random() * 0.6 - 0.3);
    return {
      x: x !== null ? x : state.paddle.x + state.paddle.w / 2,
      y: y !== null ? y : state.paddle.y - 10,
      r: 9,
      vx: vx !== null ? vx : Math.cos(angle) * speed,
      vy: vy !== null ? vy : Math.sin(angle) * speed,
      speed,
      attached,
      trail: [],
    };
  }

  function buildBricks(stageIdx) {
    const def = STAGES[stageIdx % STAGES.length];
    const cols = 11;
    const padX = 28;
    const gap = 6;
    const brickW = (W - padX * 2 - gap * (cols - 1)) / cols;
    const brickH = 26;
    const startY = 58;
    const bricks = [];

    def.grid.forEach((row, r) => {
      row.forEach((type, c) => {
        if (type === 0) return;
        const hp = type === 5 ? 999 : type === 4 ? 3 : type === 3 ? 2 : 1;
        bricks.push({
          x: padX + c * (brickW + gap),
          y: startY + r * (brickH + gap),
          w: brickW,
          h: brickH,
          type,
          hp,
          maxHp: hp,
          indestructible: type === 5,
          hitFlash: 0,
        });
      });
    });
    return bricks;
  }

  function resetBuffs() {
    state.buffs.wide = 0;
    state.buffs.fire = 0;
    state.buffs.laser = 0;
    state.buffs.slow = 0;
    state.buffs.shrink = 0;
    state.paddle.w = state.paddle.baseW;
    state.lasers = [];
  }

  function loadStage(idx) {
    state.stageIndex = idx;
    state.bricks = buildBricks(idx);
    state.items = [];
    state.lasers = [];
    state.particles = [];
    state.combo = 0;
    resetBuffs();
    state.paddle.x = W / 2 - state.paddle.w / 2;
    state.balls = [createBall(true)];
    updateHUD();
  }

  function startNewGame() {
    state.score = 0;
    state.lives = 3;
    loadStage(0);
    state.mode = 'playing';
    hideOverlay();
    playJingle([
      [523.25, 0, 0.1],
      [659.25, 90, 0.1],
      [783.99, 180, 0.15],
    ]);
    updateHUD();
  }

  function updateHUD() {
    stageVal.textContent = `${state.stageIndex + 1} / ${STAGES.length}`;
    scoreVal.textContent = state.score.toLocaleString();
    if (state.score > highScore) {
      highScore = state.score;
      localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
    }
    highScoreVal.textContent = highScore.toLocaleString();
    livesVal.textContent = state.lives > 0 ? '❤️'.repeat(state.lives) : '💔';

    const pills = [];
    const secs = (ms) => `${Math.ceil(ms / 1000)}s`;
    if (state.buffs.wide > 0) pills.push(`<span class="buff-pill">🎁 썰매 확장 ${secs(state.buffs.wide)}</span>`);
    if (state.buffs.fire > 0) pills.push(`<span class="buff-pill">🔥 불꽃 관통 ${secs(state.buffs.fire)}</span>`);
    if (state.buffs.laser > 0) pills.push(`<span class="buff-pill">🔫 눈덩이 대포 ${secs(state.buffs.laser)}</span>`);
    if (state.buffs.slow > 0) pills.push(`<span class="buff-pill">🐢 슬로우 ${secs(state.buffs.slow)}</span>`);
    if (state.buffs.shrink > 0) pills.push(`<span class="buff-pill debuff">🪨 썰매 축소 ${secs(state.buffs.shrink)}</span>`);
    activeBuffsEl.innerHTML = pills.join('');
  }

  function showOverlay(emoji, title, desc, btnText) {
    overlayEmoji.textContent = emoji;
    overlayTitle.textContent = title;
    overlayDesc.innerHTML = desc;
    startBtn.textContent = btnText;
    overlay.classList.add('visible');
  }

  function hideOverlay() {
    overlay.classList.remove('visible');
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.2 + Math.random() * 3.8;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2 + Math.random() * 3.5,
        color,
        life: 1,
      });
    }
  }

  function spawnFloatingText(x, y, text, color = '#ffe58f') {
    state.floatingTexts.push({ x, y, text, color, life: 1 });
  }

  function launchAttachedBalls() {
    let launched = false;
    for (const b of state.balls) {
      if (b.attached) {
        b.attached = false;
        launched = true;
      }
    }
    if (launched) {
      playTone(620, 0.08, 'triangle', 0.11, 880);
    }
  }

  function applyItem(item) {
    spawnFloatingText(state.paddle.x + state.paddle.w / 2, state.paddle.y - 14, `${item.icon} ${item.label}`, item.color);

    if (item.debuff) {
      playTone(220, 0.2, 'sawtooth', 0.09, 130);
    } else {
      playJingle([
        [659.25, 0, 0.08],
        [880, 70, 0.12],
      ]);
    }

    switch (item.id) {
      case 'wide': {
        state.buffs.shrink = 0;
        state.buffs.wide = 11000;
        state.paddle.w = 178;
        state.paddle.x = Math.min(state.paddle.x, W - state.paddle.w);
        break;
      }
      case 'coal': {
        state.buffs.wide = 0;
        state.buffs.shrink = 8000;
        state.paddle.w = 78;
        break;
      }
      case 'multi': {
        const source = state.balls[0];
        if (source) {
          source.attached = false;
          const baseSpeed = Math.hypot(source.vx, source.vy) || source.speed;
          [-0.42, 0.42].forEach((offset) => {
            if (state.balls.length >= 9) return;
            const ang = Math.atan2(source.vy, source.vx) + offset;
            state.balls.push(
              createBall(false, source.x, source.y, Math.cos(ang) * baseSpeed, Math.sin(ang) * baseSpeed)
            );
          });
        }
        break;
      }
      case 'fire': {
        state.buffs.fire = 8000;
        break;
      }
      case 'laser': {
        state.buffs.laser = 10000;
        break;
      }
      case 'slow': {
        state.buffs.slow = 9000;
        break;
      }
      case 'life': {
        state.lives = Math.min(5, state.lives + 1);
        break;
      }
    }
    state.score += item.debuff ? 0 : 50;
    updateHUD();
  }

  function damageBrick(brick, isFireball = false) {
    if (brick.indestructible) {
      playTone(300, 0.05, 'square', 0.05);
      brick.hitFlash = 1;
      return;
    }

    brick.hp -= isFireball ? brick.hp : 1;
    brick.hitFlash = 1;

    const brickColors = {
      1: '#ef4444',
      2: '#22c55e',
      3: '#38bdf8',
      4: '#facc15',
    };
    const pColor = brickColors[brick.type] || '#ffffff';

    if (brick.hp <= 0) {
      state.combo += 1;
      const basePts = brick.type === 4 ? 200 : brick.type === 3 ? 120 : 80;
      const pts = basePts + Math.min(state.combo - 1, 10) * 15;
      state.score += pts;

      spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, pColor, 14);
      playTone(520 + Math.min(state.combo * 35, 360), 0.09, 'triangle', 0.11);

      // Gold star bricks always drop an item; regular bricks have 28% drop chance
      const dropChance = brick.type === 4 ? 1 : 0.28;
      if (Math.random() < dropChance) {
        const picked = pickRandomItem();
        state.items.push({
          ...picked,
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2,
          r: 15,
          vy: 2.3 + Math.random() * 0.8,
        });
      }
    } else {
      spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, '#e0f2fe', 6);
      playTone(400, 0.06, 'sine', 0.09);
    }
  }

  function checkStageClear() {
    const remaining = state.bricks.some((b) => !b.indestructible && b.hp > 0);
    if (remaining) return;

    state.score += 500 + state.lives * 100;
    updateHUD();
    playJingle([
      [523.25, 0, 0.12],
      [659.25, 110, 0.12],
      [783.99, 220, 0.12],
      [1046.5, 330, 0.25],
    ]);

    if (state.stageIndex + 1 < STAGES.length) {
      state.mode = 'stageClear';
      const nextName = STAGES[state.stageIndex + 1].name;
      showOverlay(
        '🌟🎄✨',
        `스테이지 ${state.stageIndex + 1} 클리어!`,
        `축하합니다! 보너스 점수를 획득했습니다.<br/>다음 스테이지: <strong>${nextName}</strong>`,
        '다음 스테이지로 🎁'
      );
    } else {
      state.mode = 'victory';
      showOverlay(
        '🎅🏆🎄',
        '메리 크리스마스! 모든 스테이지 완료!',
        `최종 점수: <strong>${state.score.toLocaleString()}점</strong><br/>산타의 선물을 모두 지켜냈습니다!`,
        '다시 플레이하기 🎄'
      );
    }
  }

  // Input handlers
  function movePaddleToCanvasX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const x = (clientX - rect.left) * scaleX - state.paddle.w / 2;
    state.paddle.x = Math.max(0, Math.min(W - state.paddle.w, x));
  }

  canvas.addEventListener('mousemove', (e) => {
    if (state.mode !== 'playing') return;
    movePaddleToCanvasX(e.clientX);
  });

  canvas.addEventListener('mousedown', () => {
    if (state.mode === 'playing') {
      ensureAudio();
      launchAttachedBalls();
    }
  });

  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (state.mode !== 'playing') return;
      e.preventDefault();
      if (e.touches[0]) movePaddleToCanvasX(e.touches[0].clientX);
    },
    { passive: false }
  );

  canvas.addEventListener('touchstart', (e) => {
    if (state.mode === 'playing') {
      ensureAudio();
      if (e.touches[0]) movePaddleToCanvasX(e.touches[0].clientX);
      launchAttachedBalls();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = true;
    if (e.key === ' ') {
      e.preventDefault();
      if (state.mode === 'playing') {
        launchAttachedBalls();
      } else if (overlay.classList.contains('visible')) {
        startBtn.click();
      }
    }
    if (e.key === 'p' || e.key === 'P') {
      togglePause();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = false;
  });

  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      pauseBtn.textContent = '▶️ 계속하기';
      showOverlay('❄️⏸️❄️', '잠시 쉬어가는 중', '따뜻한 코코아 한 잔 어때요?', '계속하기 ▶️');
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      pauseBtn.textContent = '⏸️ 일시정지';
      hideOverlay();
    }
  }

  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? '🔊 소리 ON' : '🔇 소리 OFF';
  });

  pauseBtn.addEventListener('click', togglePause);

  restartBtn.addEventListener('click', () => {
    pauseBtn.textContent = '⏸️ 일시정지';
    startNewGame();
  });

  startBtn.addEventListener('click', () => {
    ensureAudio();
    if (state.mode === 'title' || state.mode === 'gameOver' || state.mode === 'victory') {
      startNewGame();
    } else if (state.mode === 'stageClear') {
      loadStage(state.stageIndex + 1);
      state.mode = 'playing';
      hideOverlay();
    } else if (state.mode === 'paused') {
      togglePause();
    }
  });

  // Update loop
  let lastTime = performance.now();

  function update(dtMs) {
    // Snow inside canvas
    for (const s of state.snowDecor) {
      s.y += s.vy;
      if (s.y > H + 4) {
        s.y = -4;
        s.x = Math.random() * W;
      }
    }

    if (state.mode !== 'playing') return;

    // Keyboard paddle movement
    if (state.keys.left) state.paddle.x -= state.paddle.speed;
    if (state.keys.right) state.paddle.x += state.paddle.speed;
    state.paddle.x = Math.max(0, Math.min(W - state.paddle.w, state.paddle.x));

    // Update buff timers
    let buffChanged = false;
    for (const key of Object.keys(state.buffs)) {
      if (state.buffs[key] > 0) {
        state.buffs[key] = Math.max(0, state.buffs[key] - dtMs);
        if (state.buffs[key] === 0) {
          buffChanged = true;
          if (key === 'wide' || key === 'shrink') {
            state.paddle.w = state.paddle.baseW;
            state.paddle.x = Math.min(state.paddle.x, W - state.paddle.w);
          }
        }
      }
    }
    if (buffChanged || Object.values(state.buffs).some((v) => v > 0)) {
      updateHUD();
    }

    // Laser cannon auto-fire while active
    if (state.buffs.laser > 0) {
      state.laserCooldown -= dtMs;
      if (state.laserCooldown <= 0) {
        state.laserCooldown = 360;
        state.lasers.push(
          { x: state.paddle.x + 12, y: state.paddle.y - 8, vy: -9.5 },
          { x: state.paddle.x + state.paddle.w - 12, y: state.paddle.y - 8, vy: -9.5 }
        );
        playTone(860, 0.04, 'sine', 0.04, 520);
      }
    }

    // Move lasers
    for (let i = state.lasers.length - 1; i >= 0; i--) {
      const l = state.lasers[i];
      l.y += l.vy;
      if (l.y < -12) {
        state.lasers.splice(i, 1);
        continue;
      }
      for (const b of state.bricks) {
        if (b.hp <= 0) continue;
        if (l.x >= b.x && l.x <= b.x + b.w && l.y >= b.y && l.y <= b.y + b.h) {
          damageBrick(b, false);
          state.lasers.splice(i, 1);
          checkStageClear();
          if (state.mode !== 'playing') return;
          break;
        }
      }
    }

    // Move balls
    const speedFactor = state.buffs.slow > 0 ? 0.68 : 1;
    const isFire = state.buffs.fire > 0;

    for (let i = state.balls.length - 1; i >= 0; i--) {
      const ball = state.balls[i];
      if (ball.attached) {
        ball.x = state.paddle.x + state.paddle.w / 2;
        ball.y = state.paddle.y - ball.r - 1;
        continue;
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 7) ball.trail.shift();

      ball.x += ball.vx * speedFactor;
      ball.y += ball.vy * speedFactor;

      // Wall bounce
      if (ball.x - ball.r < 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx);
        playTone(320, 0.04, 'sine', 0.06);
      } else if (ball.x + ball.r > W) {
        ball.x = W - ball.r;
        ball.vx = -Math.abs(ball.vx);
        playTone(320, 0.04, 'sine', 0.06);
      }
      if (ball.y - ball.r < 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy);
        playTone(360, 0.04, 'sine', 0.06);
      }

      // Paddle bounce
      if (
        ball.vy > 0 &&
        ball.x + ball.r >= state.paddle.x &&
        ball.x - ball.r <= state.paddle.x + state.paddle.w &&
        ball.y + ball.r >= state.paddle.y &&
        ball.y - ball.r <= state.paddle.y + state.paddle.h
      ) {
        const hitPos = (ball.x - (state.paddle.x + state.paddle.w / 2)) / (state.paddle.w / 2);
        const clamped = Math.max(-0.92, Math.min(0.92, hitPos));
        const bounceAngle = clamped * (Math.PI / 3); // up to 60 deg
        const spd = Math.hypot(ball.vx, ball.vy);
        ball.vx = Math.sin(bounceAngle) * spd;
        ball.vy = -Math.cos(bounceAngle) * spd;
        ball.y = state.paddle.y - ball.r - 1;
        state.combo = 0;
        spawnParticles(ball.x, state.paddle.y, '#ffd166', 5);
        playTone(460, 0.06, 'triangle', 0.1);
      }

      // Brick collisions
      for (const b of state.bricks) {
        if (b.hp <= 0) continue;
        const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
        const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        if (dx * dx + dy * dy <= ball.r * ball.r) {
          damageBrick(b, isFire);
          if (!isFire || b.indestructible) {
            const overlapLeft = ball.x + ball.r - b.x;
            const overlapRight = b.x + b.w - (ball.x - ball.r);
            const overlapTop = ball.y + ball.r - b.y;
            const overlapBottom = b.y + b.h - (ball.y - ball.r);
            const minOverlapX = Math.min(overlapLeft, overlapRight);
            const minOverlapY = Math.min(overlapTop, overlapBottom);
            if (minOverlapX < minOverlapY) {
              ball.vx = -ball.vx;
            } else {
              ball.vy = -ball.vy;
            }
          }
          checkStageClear();
          if (state.mode !== 'playing') return;
          if (!isFire) break;
        }
      }

      // Missed ball
      if (ball.y - ball.r > H + 12) {
        state.balls.splice(i, 1);
      }
    }

    if (state.balls.length === 0) {
      state.lives -= 1;
      state.combo = 0;
      resetBuffs();
      updateHUD();
      if (state.lives <= 0) {
        state.mode = 'gameOver';
        playJingle([
          [392, 0, 0.14],
          [349.23, 140, 0.14],
          [329.63, 280, 0.14],
          [261.63, 420, 0.3],
        ]);
        showOverlay(
          '⛄💔',
          '게임 오버',
          `아쉽지만 산타의 공이 모두 사라졌어요!<br/>최종 점수: <strong>${state.score.toLocaleString()}점</strong>`,
          '다시 도전하기 🔄'
        );
      } else {
        playTone(240, 0.22, 'sawtooth', 0.1, 140);
        state.balls = [createBall(true)];
      }
    }

    // Move falling items
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      it.y += it.vy;
      if (
        it.x + it.r >= state.paddle.x &&
        it.x - it.r <= state.paddle.x + state.paddle.w &&
        it.y + it.r >= state.paddle.y &&
        it.y - it.r <= state.paddle.y + state.paddle.h
      ) {
        applyItem(it);
        state.items.splice(i, 1);
        continue;
      }
      if (it.y - it.r > H + 16) {
        state.items.splice(i, 1);
      }
    }

    // Particles & floating text
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.life -= 0.032;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 0.9;
      ft.life -= 0.022;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    for (const b of state.bricks) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - 0.12);
    }
  }

  // Rendering helpers
  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#071a30');
    grad.addColorStop(0.7, '#0f2d4a');
    grad.addColorStop(1, '#163d47');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Moon
    ctx.save();
    ctx.fillStyle = 'rgba(255, 246, 199, 0.16)';
    ctx.beginPath();
    ctx.arc(W - 92, 74, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 248, 214, 0.85)';
    ctx.beginPath();
    ctx.arc(W - 92, 74, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant snowy hills
    ctx.fillStyle = 'rgba(226, 242, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.quadraticCurveTo(180, H - 75, 420, H - 22);
    ctx.quadraticCurveTo(640, H - 80, W, H - 30);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Snowflakes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (const s of state.snowDecor) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawBricks() {
    for (const b of state.bricks) {
      if (b.hp <= 0) continue;

      let fill = '#dc2626';
      let ribbon = '#fde047';
      if (b.type === 2) {
        fill = '#16a34a';
        ribbon = '#f87171';
      } else if (b.type === 3) {
        fill = b.hp === 2 ? '#0284c7' : '#38bdf8';
        ribbon = '#e0f2fe';
      } else if (b.type === 4) {
        fill = '#eab308';
        ribbon = '#fffbeb';
      } else if (b.type === 5) {
        fill = '#475569';
        ribbon = '#cbd5e1';
      }

      ctx.save();
      drawRoundedRect(b.x, b.y, b.w, b.h, 6);
      ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : fill;
      ctx.fill();

      // Gift ribbon cross
      ctx.fillStyle = ribbon;
      ctx.fillRect(b.x + b.w / 2 - 3, b.y, 6, b.h);
      ctx.fillRect(b.x, b.y + b.h / 2 - 2.5, b.w, 5);

      // Snow cap on top
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      drawRoundedRect(b.x + 2, b.y + 1, b.w - 4, 4, 2);
      ctx.fill();

      // Border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      drawRoundedRect(b.x, b.y, b.w, b.h, 6);
      ctx.stroke();

      // HP indicator for multi-hit bricks
      if (!b.indestructible && b.hp > 1) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.beginPath();
        ctx.arc(b.x + b.w - 10, b.y + 10, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.hp), b.x + b.w - 10, b.y + 10.5);
      }
      ctx.restore();
    }
  }

  function drawPaddle() {
    const p = state.paddle;
    ctx.save();

    // Sleigh runners (gold)
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + 6, p.y + p.h + 4);
    ctx.lineTo(p.x + p.w - 6, p.y + p.h + 4);
    ctx.stroke();

    // Sleigh body
    const pGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    pGrad.addColorStop(0, '#ef4444');
    pGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = pGrad;
    drawRoundedRect(p.x, p.y, p.w, p.h, 9);
    ctx.fill();

    // White fur trim on top
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(p.x + 3, p.y + 1, p.w - 6, 5, 3);
    ctx.fill();

    // Laser turrets if active
    if (state.buffs.laser > 0) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(p.x + 9, p.y - 6, 6, 7);
      ctx.fillRect(p.x + p.w - 15, p.y - 6, 6, 7);
    }

    ctx.restore();
  }

  function drawBalls() {
    const isFire = state.buffs.fire > 0;
    for (const ball of state.balls) {
      // Trail
      ball.trail.forEach((t, idx) => {
        const ratio = (idx + 1) / ball.trail.length;
        ctx.fillStyle = isFire
          ? `rgba(251, 146, 60, ${ratio * 0.45})`
          : `rgba(186, 230, 253, ${ratio * 0.35})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, ball.r * ratio * 0.85, 0, Math.PI * 2);
        ctx.fill();
      });

      // Ball body
      ctx.save();
      ctx.shadowBlur = isFire ? 18 : 10;
      ctx.shadowColor = isFire ? '#f97316' : '#bae6fd';
      const grad = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, ball.r);
      if (isFire) {
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.6, '#fb923c');
        grad.addColorStop(1, '#dc2626');
      } else {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.7, '#e0f2fe');
        grad.addColorStop(1, '#7dd3fc');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawItems() {
    for (const it of state.items) {
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = it.color;
      ctx.fillStyle = it.debuff ? '#1e293b' : '#0f172a';
      ctx.strokeStyle = it.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.icon, it.x, it.y + 1);
      ctx.restore();
    }
  }

  function drawLasersAndParticles() {
    // Lasers
    ctx.fillStyle = '#fde047';
    for (const l of state.lasers) {
      ctx.beginPath();
      ctx.arc(l.x, l.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating texts
    for (const ft of state.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 14px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    drawBackground();
    drawBricks();
    drawItems();
    drawPaddle();
    drawBalls();
    drawLasersAndParticles();
  }

  function loop(now) {
    const dtMs = Math.min(34, now - lastTime);
    lastTime = now;
    update(dtMs);
    draw();
    requestAnimationFrame(loop);
  }

  // Initial setup
  loadStage(0);
  requestAnimationFrame(loop);
})();
