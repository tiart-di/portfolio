/* Pluto, a pocket pet.
   Pixel tamagotchi of Diana's dog. Drawn on a 48x32 LCD grid in a canvas.
   Three buttons: Feed / Play / Sleep. Play starts a catch game where the
   side buttons move Pluto between three lanes (arrow keys work too).
   Stats live in localStorage so Pluto remembers you on the next visit;
   every storage call is wrapped, the widget works fine without it. */
// Every [data-pluto] on the page gets its own Pluto (the About board has
// one; pluto-colors.html shows several shell colours side by side).
document.querySelectorAll('[data-pluto]').forEach(function (root) {

  const canvas = root.querySelector('.pluto__screen');
  const ctx = canvas.getContext('2d');
  const statusEl = root.querySelector('.pluto__status');
  const btns = Array.from(root.querySelectorAll('.pluto__btn'));
  const labels = btns.map((b) => b.querySelector('.pluto__btn-label'));

  /* ---------- LCD ---------- */
  const W = 48, H = 32, S = 6, DOT = 5;
  canvas.width = W * S;
  canvas.height = H * S;

  const DAY = {
    bg: '#ECE6D6', ghost: 'rgba(60,40,20,0.05)',
    o: '#4A2616', b: '#C77C45', l: '#E2A56C', d: '#9A5A31',
    r: '#E2445E', R: '#A62C45', k: '#1E1E1E', w: '#FFFFFF',
    p: '#F08AA0', y: '#E2A12E', g: '#B5AC98', h: '#E2445E', c: '#EE9A8A', m: '#4A2616', t: '#C9DC3A',
  };
  const NIGHT = {
    bg: '#2F2B27', ghost: 'rgba(255,240,220,0.035)',
    o: '#1A0F09', b: '#6E4428', l: '#7F5233', d: '#56341E',
    r: '#7A2836', R: '#5A1E2A', k: '#0E0E0E', w: '#B9B2A6',
    p: '#7A4552', y: '#F2D27A', g: '#5A544B', h: '#7A2836', c: '#6E4428', m: '#B9B2A6', t: '#6F7A2C',
  };
  let pal = DAY;
  let px = []; // frame buffer of colour keys

  function clear() { px = new Array(W * H).fill(null); }
  function set(x, y, c) {
    if (x < 0 || y < 0 || x >= W || y >= H || !c) return;
    px[y * W + x] = c;
  }
  function blit(spr, ox, oy, flip) {
    for (let y = 0; y < spr.length; y++) {
      const row = spr[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[flip ? row.length - 1 - x : x];
        if (ch !== '.') set(ox + x, oy + y, ch);
      }
    }
  }
  function present() {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = px[y * W + x];
        ctx.fillStyle = k ? pal[k] : pal.ghost;
        ctx.fillRect(x * S, y * S, DOT, DOT);
      }
    }
  }

  /* ---------- sprites ---------- */
  // Pluto, front view, 22x20: curly topknot, long ears, red bandana.
  // Two frames, only the tail differs (wag). Face is painted per mood.
  const DOG = [
    [
      '.......olollolo.......',
      '.......ollllllo.......',
      '......ollllllllo......',
      '.....obllllllllbo.....',
      '...oobbbbbbbbbbbboo...',
      '..odddbbbbbbbbbbdddo..',
      '.odddobbbbbbbbbbodddo.',
      '.odbdobbbbbbbbbbodbdo.',
      '.odddobbllllllbbodddo.',
      '.odddobbllllllbbodddo.',
      '.oddbobbllllllbbobddo.',
      '.odddobbbllllbbbodddo.',
      '.odbdrrrrrrrrrrrrdbdo.',
      '..odddrrrrrrrrrrdddo..',
      '..oddobbrrrrrrbboddo..',
      '...ooobllrrrrllbooo...',
      '.....obllbRRbllbollo..',
      '.....obllbbbbllbolllo.',
      '.....obbbboobbbboooo..',
      '......oooo..oooo......',
    ],
    [
      '.......olollolo.......',
      '.......ollllllo.......',
      '......ollllllllo......',
      '.....obllllllllbo.....',
      '...oobbbbbbbbbbbboo...',
      '..odddbbbbbbbbbbdddo..',
      '.odddobbbbbbbbbbodddo.',
      '.odbdobbbbbbbbbbodbdo.',
      '.odddobbllllllbbodddo.',
      '.odddobbllllllbbodddo.',
      '.oddbobbllllllbbobddo.',
      '.odddobbbllllbbbodddo.',
      '.odbdrrrrrrrrrrrrdbdo.',
      '..odddrrrrrrrrrrdddo..',
      '..oddobbrrrrrrbboddo..',
      '...ooobllrrrrllbollo..',
      '.....obllbRRbllbooo...',
      '.....obllbbbbllbo.....',
      '.....obbbboobbbbo.....',
      '......oooo..oooo......',
    ],
  ];

  // Face overlays: [x, y, colour] relative to the dog sprite
  const NOSE = [[10, 9, 'k'], [11, 9, 'k'], [6, 9, 'c'], [15, 9, 'c']];
  const EYES = [[7, 6, 'w'], [8, 6, 'k'], [7, 7, 'k'], [8, 7, 'k'], [13, 6, 'w'], [14, 6, 'k'], [13, 7, 'k'], [14, 7, 'k']];
  const TONGUE = [[10, 10, 'k'], [11, 10, 'k'], [10, 11, 'p'], [11, 11, 'p']];
  const FACES = {
    neutral: EYES,
    blink: [[7, 7, 'k'], [8, 7, 'k'], [13, 7, 'k'], [14, 7, 'k']],
    happy: [[6, 7, 'k'], [7, 6, 'k'], [8, 6, 'k'], [9, 7, 'k'], [12, 7, 'k'], [13, 6, 'k'], [14, 6, 'k'], [15, 7, 'k']].concat(TONGUE),
    sad: [[7, 7, 'k'], [8, 7, 'k'], [8, 6, 'k'], [13, 7, 'k'], [14, 7, 'k'], [13, 6, 'k'], [6, 5, 'o'], [7, 5, 'o'], [14, 5, 'o'], [15, 5, 'o']],
    sleep: [[6, 6, 'k'], [7, 7, 'k'], [8, 7, 'k'], [9, 6, 'k'], [12, 6, 'k'], [13, 7, 'k'], [14, 7, 'k'], [15, 6, 'k']],
    chomp: EYES.concat(TONGUE),
  };
  function drawDog(x, y, face, tail) {
    blit(DOG[tail ? 1 : 0], x, y);
    NOSE.forEach(([fx, fy, c]) => set(x + fx, y + fy, c));
    (FACES[face] || FACES.neutral).forEach(([fx, fy, c]) => set(x + fx, y + fy, c));
  }

  // tennis ball for the catch game, two frames so it spins as it falls
  const BALL = [
    ['.ooo.', 'owtto', 'otwto', 'ottwo', '.ooo.'],
    ['.ooo.', 'ottwo', 'otwto', 'owtto', '.ooo.'],
  ];
  // wrap a filled shape in a 1px dark outline
  function outline(spr) {
    const h = spr.length + 2, w = spr[0].length + 2;
    const g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) =>
      (spr[y - 1] && spr[y - 1][x - 1]) || '.'));
    return g.map((row, y) => row.map((c, x) => {
      if (c !== '.') return c;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.');
      return near ? 'o' : '.';
    }).join(''));
  }
  const BIG_BONE = outline(['.ww...ww.', 'wwwwwwwww', '.ww...ww.']);
  const BITES = [BIG_BONE, outline(['.ww...', 'wwwwww', '.ww...']), outline(['.ww', 'www', '.ww'])];
  const HEART = ['h.h', 'hhh', '.h.'];
  const ZED = ['yy', '.y', 'yy'];
  const ZZ = ['yyy', '..y', '.y.', 'y..', 'yyy'];
  const BANG = ['r', 'r', 'r', '.', 'r'];
  const ICONS = {
    full: ['.yyy.', 'rrrrr', '.rrr.'],
    fun: ['hh.hh', 'hhhhh', '.hhh.', '..h..'],
    energy: ['...yy', '..yy.', '.yy..', 'yyyyy', '..yy.', '.yy..', 'yy...'], // zigzag bolt, 7 tall
  };

  // stat strip: icon + four pips per stat
  function drawStats() {
    ['full', 'fun', 'energy'].forEach((k, i) => {
      const ox = 1 + i * 16; // last pip lands on x=46, inside the 48px screen
      const icon = ICONS[k];
      blit(icon, ox, 1 + ((5 - icon.length) >> 1));
      for (let p = 0; p < 4; p++) {
        const x = ox + 7 + p * 2;
        if (p < state[k]) { for (let y = 1; y <= 5; y++) set(x, y, 'm'); }
        else set(x, 5, 'g');
      }
    });
  }

  /* ---------- state ---------- */
  const KEY = 'pluto-tama-v1';
  const MAX = 4;
  const RATE = { full: 50000, fun: 42000, energy: 65000 }; // ms per pip lost, awake
  const SLEEP_GAIN = 5000;
  let state = { full: 2, fun: 2, energy: 3, asleep: false, t: Date.now() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved.full === 'number') {
      state = Object.assign(state, saved);
      // catch up on time away, gently: never drop more than 2 pips per stat
      const away = Math.min(Date.now() - (saved.t || Date.now()), 6 * 3600 * 1000);
      if (state.asleep) {
        state.energy = Math.min(MAX, state.energy + Math.floor(away / SLEEP_GAIN));
      } else {
        ['full', 'fun', 'energy'].forEach((k) => {
          state[k] = Math.max(0, state[k] - Math.min(2, Math.floor(away / RATE[k])));
        });
      }
    }
  } catch (e) { /* storage blocked, start fresh */ }
  const clamp = (v) => Math.max(0, Math.min(MAX, v));
  function save() {
    state.t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  let mode = 'idle'; // idle | eat | game | over
  const acc = { full: 0, fun: 0, energy: 0, sleep: 0 };

  /* ---------- status line ---------- */
  let flash = null, flashUntil = 0;
  function say(msg, ms) { flash = msg; flashUntil = performance.now() + (ms || 2600); renderStatus(); }
  function baseStatus() {
    if (state.asleep) return state.energy >= MAX ? 'Pluto is rested. Wake Pluto up?' : 'Pluto is sleeping';
    if (state.full === 0) return 'Pluto is starving!';
    if (state.energy === 0) return 'Pluto can barely keep eyes open';
    if (state.fun === 0) return 'Pluto is so bored';
    if (state.full <= 1) return 'Pluto is hungry';
    if (state.energy <= 1) return 'Pluto is sleepy';
    if (state.fun <= 1) return 'Pluto wants to play';
    return 'Pluto is happy';
  }
  let lastStatus = '';
  function renderStatus(now) {
    let msg;
    if (mode === 'game') msg = `Caught ${game.score} / Missed ${game.miss} of 3`;
    else if (flash && (now || performance.now()) < flashUntil) msg = flash;
    else msg = baseStatus();
    if (msg !== lastStatus) { statusEl.textContent = msg; lastStatus = msg; }
  }

  function setLabels() {
    const sets = mode === 'game'
      ? ['Left', 'Right', 'Stop']
      : ['Feed', 'Play', state.asleep ? 'Wake' : 'Sleep'];
    labels.forEach((l, i) => { l.textContent = sets[i]; });
    const aria = mode === 'game'
      ? ['Move Pluto left', 'Move Pluto right', 'Stop the game']
      : ['Feed Pluto', 'Play catch with Pluto', state.asleep ? 'Wake Pluto up' : 'Put Pluto to sleep'];
    btns.forEach((b, i) => b.setAttribute('aria-label', aria[i]));
    root.classList.toggle('is-asleep', state.asleep);
    root.classList.toggle('is-game', mode === 'game');
    pal = state.asleep ? NIGHT : DAY;
  }

  /* ---------- idle wander ---------- */
  const DOG_Y = 11;
  const pet = { x: 13, target: 13, pause: 4, bob: 0, face: 'neutral', faceUntil: 0, hearts: [], blinkAt: 0 };
  function moodFace() {
    if (state.asleep) return 'sleep';
    if (state.full === 0 || state.fun === 0 || state.energy === 0) return 'sad';
    return 'neutral';
  }

  /* ---------- feeding ---------- */
  const eat = { step: 0, bx: 0 };
  function startEat() {
    if (state.full >= MAX) {
      say('Pluto is full. Maybe later?');
      pet.face = 'sad'; pet.faceUntil = performance.now() + 900;
      pet.shake = 6;
      return;
    }
    mode = 'eat';
    eat.step = 0;
    // park the bone on whichever side has room
    eat.bx = pet.x <= 13 ? pet.x + 22 : pet.x - 11;
    say('Yum!', 3000);
  }

  /* ---------- catch game ---------- */
  const LANES = [11, 24, 37];
  const game = { lane: 1, score: 0, miss: 0, treat: null, wait: 0, speed: 110, acc: 0 };
  function startGame() {
    if (state.energy === 0) { say('Too tired to play. Bedtime?'); return; }
    mode = 'game';
    Object.assign(game, { lane: 1, score: 0, miss: 0, treat: null, wait: 6, speed: 120, acc: 0 });
    setLabels();
    renderStatus();
  }
  function endGame(early) {
    mode = 'idle';
    const s = game.score;
    if (s > 0) state.fun = clamp(state.fun + Math.max(1, Math.round(s / 3)));
    state.energy = clamp(state.energy - 1);
    acc.fun = 0;
    save();
    setLabels();
    pet.x = LANES[game.lane] - 11; pet.target = pet.x;
    pet.face = s > 0 ? 'happy' : 'sad'; pet.faceUntil = performance.now() + 2200;
    if (early && s === 0) say('Maybe next time');
    else say(s === 1 ? 'Good game! 1 ball caught' : `Good game! ${s} balls caught`, 3400);
  }
  function moveLane(d) {
    game.lane = Math.max(0, Math.min(2, game.lane + d));
  }

  /* ---------- buttons ---------- */
  function press(i) {
    if (mode === 'game') {
      if (i === 0) moveLane(-1);
      else if (i === 1) moveLane(1);
      else endGame(true);
      return;
    }
    if (mode === 'eat') return;
    if (i === 2) {
      state.asleep = !state.asleep;
      acc.sleep = 0;
      save(); setLabels();
      say(state.asleep ? 'Good night, Pluto' : 'Good morning, Pluto!');
      if (!state.asleep) { pet.face = 'happy'; pet.faceUntil = performance.now() + 1500; }
      return;
    }
    if (state.asleep) { say('Shh, Pluto is sleeping'); return; }
    if (i === 0) startEat();
    else startGame();
  }
  btns.forEach((b, i) => b.addEventListener('click', () => press(i)));
  document.addEventListener('keydown', (e) => {
    if (mode !== 'game') return;
    if (e.key === 'ArrowLeft') { moveLane(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { moveLane(1); e.preventDefault(); }
    else if (e.key === 'Escape') endGame(true);
  });

  // petting: tap the screen
  let lastPet = 0;
  canvas.addEventListener('click', () => {
    if (mode !== 'idle' || state.asleep) return;
    const now = performance.now();
    pet.hearts.push({ x: pet.x + 10 + ((Math.random() * 5) | 0) - 2, y: DOG_Y - 1, life: 5 });
    pet.face = 'happy'; pet.faceUntil = now + 1200;
    if (now - lastPet > 4000) {
      lastPet = now;
      if (state.fun < MAX) { state.fun = clamp(state.fun + 1); save(); }
      say('Pluto loves pets');
    }
  });

  /* ---------- loop ---------- */
  const IDLE_TICK = 220;
  let last = performance.now(), tickAcc = 0, tick = 0;

  function decay(dt) {
    if (mode === 'game') return;
    if (state.asleep) {
      acc.sleep += dt;
      if (acc.sleep >= SLEEP_GAIN) {
        acc.sleep = 0;
        if (state.energy < MAX) { state.energy++; save(); }
      }
      return;
    }
    ['full', 'fun', 'energy'].forEach((k) => {
      acc[k] += dt;
      if (acc[k] >= RATE[k]) {
        acc[k] = 0;
        if (state[k] > 0) { state[k]--; save(); }
      }
    });
  }

  function idleTick(now) {
    tick++;
    pet.hearts.forEach((h) => { h.y -= 1; h.life--; });
    pet.hearts = pet.hearts.filter((h) => h.life > 0 && h.y > 6);
    if (state.asleep) { pet.bob = tick % 8 < 4 ? 0 : 1; return; }
    if (pet.shake > 0) { pet.shake--; return; }
    if (pet.pause > 0) { pet.pause--; pet.bob = 0; }
    else if (pet.x !== pet.target) {
      pet.x += pet.x < pet.target ? 1 : -1;
      pet.bob = tick % 2;
    } else {
      pet.pause = 6 + ((Math.random() * 14) | 0);
      pet.target = (Math.random() * 27) | 0;
    }
    if (now > pet.blinkAt) pet.blinkAt = now + 2400 + Math.random() * 2600;
  }

  function eatTick() {
    eat.step++;
    if (eat.step === 14) {
      state.full = clamp(state.full + 1);
      acc.full = 0;
      save();
      mode = 'idle';
      pet.face = 'happy'; pet.faceUntil = performance.now() + 1600;
      pet.hearts.push({ x: pet.x + 10, y: DOG_Y - 1, life: 5 });
    }
  }

  function gameStep() {
    if (!game.treat) {
      if (--game.wait <= 0) {
        game.treat = { lane: (Math.random() * 3) | 0, y: 6 };
      }
      return;
    }
    game.treat.y++;
    const catchY = DOG_Y + 2;
    if (game.treat.y >= catchY) {
      if (game.treat.lane === game.lane) {
        game.score++;
        pet.face = 'chomp'; pet.faceUntil = performance.now() + 260;
        game.speed = Math.max(45, game.speed - 6);
      } else {
        game.miss++;
        pet.face = 'sad'; pet.faceUntil = performance.now() + 420;
      }
      game.treat = null;
      game.wait = 2 + ((Math.random() * 4) | 0);
      if (game.miss >= 3) endGame(false);
    }
  }

  function draw(now) {
    clear();
    drawStats();
    // floor
    for (let x = 0; x < W; x++) if (x % 2 === 0) set(x, 31, 'g');

    if (mode === 'game') {
      const dx = LANES[game.lane] - 11;
      const face = now < pet.faceUntil ? pet.face : 'neutral';
      drawDog(dx, DOG_Y, face, tick % 2);
      if (game.treat) blit(BALL[game.treat.y % 2], LANES[game.treat.lane] - 2, game.treat.y);
      // misses as small crosses, top right under the stats
      for (let m = 0; m < game.miss; m++) {
        const ox = 45 - m * 4;
        set(ox, 8, 'r'); set(ox + 2, 8, 'r'); set(ox + 1, 9, 'r'); set(ox, 10, 'r'); set(ox + 2, 10, 'r');
      }
      return;
    }

    let face = moodFace();
    if (now < pet.faceUntil) face = pet.face;
    else if (face === 'neutral' && now > pet.blinkAt - 160) face = 'blink';
    let x = pet.x;
    if (pet.shake > 0) x += pet.shake % 2 ? 1 : -1;

    if (mode === 'eat') {
      const bite = Math.min(2, Math.floor(eat.step / 4));
      if (eat.step < 12) blit(BITES[bite], eat.bx, DOG_Y + 14);
      face = eat.step % 2 ? 'chomp' : 'neutral';
    }

    drawDog(x, DOG_Y + (state.asleep ? 1 : pet.bob), face, !state.asleep && state.fun >= 2 && tick % 2);

    if (state.asleep) {
      const step = (tick >> 1) % 4;
      const zy = DOG_Y + 4 - step;
      blit(ZZ, x > 20 ? x - 5 : x + 22, zy);
      if (step > 1) blit(ZED, x > 20 ? x - 8 : x + 26, zy - 4);
    } else if (face === 'sad' && mode === 'idle' && now >= pet.faceUntil && tick % 4 < 3) {
      blit(BANG, x > 20 ? x - 2 : x + 23, DOG_Y + 1);
    }
    pet.hearts.forEach((h) => blit(HEART, h.x, h.y));
  }

  /* ---------- idle sway ----------
     Hangs from its ring and swings about a degree each way. Any interaction
     (hover, focus, a game, being dragged on the board) eases the swing to
     zero so the device holds still while someone is using it. */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let hovering = false, focused = false, swayAmp = 0, swayT = 0;
  root.addEventListener('pointerenter', () => { hovering = true; });
  root.addEventListener('pointerleave', () => { hovering = false; });
  root.addEventListener('focusin', () => { focused = true; });
  root.addEventListener('focusout', () => { focused = false; });
  function sway(dt) {
    const dragged = root.closest('.is-dragging');
    const busy = hovering || focused || dragged || mode === 'game' || reduceMotion.matches;
    const target = busy ? 0 : 1.1; // degrees
    swayAmp += (target - swayAmp) * Math.min(1, dt / 450);
    swayT += dt;
    const angle = swayAmp * Math.sin(swayT / 4000 * Math.PI * 2);
    root.style.transform = Math.abs(angle) < 0.01 ? '' : `rotate(${angle.toFixed(3)}deg)`;
  }

  function frame(now) {
    const dt = Math.min(now - last, 1000);
    last = now;
    decay(dt);
    sway(dt);

    if (mode === 'game') {
      game.acc += dt;
      while (game.acc >= game.speed && mode === 'game') {
        game.acc -= game.speed;
        gameStep();
      }
      tickAcc += dt;
      if (tickAcc >= IDLE_TICK) { tickAcc = 0; tick++; }
    } else {
      tickAcc += dt;
      while (tickAcc >= IDLE_TICK) {
        tickAcc -= IDLE_TICK;
        if (mode === 'eat') { tick++; eatTick(); }
        else idleTick(now);
      }
    }
    draw(now);
    present();
    renderStatus(now);
    requestAnimationFrame(frame);
  }

  setLabels();
  if (!state.asleep && state.full <= 1) say('Pluto is hungry. Try Feed', 4000);
  requestAnimationFrame(frame);
  window.addEventListener('pagehide', save);
});
