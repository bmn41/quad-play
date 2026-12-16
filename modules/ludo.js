/* =========================================================
   MODUL GAME 3: LUDO 3D REALISTIS & ANTI-LAG MABAR
   - Bidak Kerucut Plastik 3D Glossy (Hidup, Depth-Sorted, Idle Bounce)
   - Dadu Kubus 3D 6-Sisi Fisik + Pantulan & Efek Suara Dadu Realistis
   - Gerakan Bidak Parabola Squash & Stretch + Animasi Terpental ke Base
   - Anti-Lag Mabar: turnSeq Idempotent, Sync Animasi Tamu & Auto-Recovery
   - Dual Board: Klasik 4 Warna (2–4 org) & Pizza 6 Sudut (5–6 org)
   ========================================================= */
const LudoGame = {
  title: 'LUDO ARENA 3D',
  boardType: 'classic4',
  numArms: 4,
  trackLen: 52,
  homeEntryStep: 50,
  finishStep: 56,
  safeGlobals: [],
  players: [],
  turn: 0,
  turnSeq: 1,
  dice: 6,
  rolling: false,
  animating: false,
  awaitingMove: false,
  over: false,
  online: false,
  _waitingNet: false,
  _rollTimer: null,
  _aiTimer: null,
  _netUnlockTimer: null,
  _raf: null,
  _idleRaf: null,
  _boardCache: null,
  _boardCacheType: '',
  _animState: null,
  _flyBacks: [],
  _fx: [],
  _diceRot: { x: -16, y: 20, z: 0 },
  _lastRoll: null,
  _lastRollId: 0,
  _lastMove: null,
  _lastMoveId: 0,
  _audioCtx: null,

  // Palet 4 Warna Klasik (glossy cerah seperti bidak plastik 3D)
  PAL_4: [
    { name: 'Merah',  hex: '#ef4444', hi: '#ff9a9a', light: '#f87171', mid: '#dc2626', dark: '#7f1d1d', rim: '#fecaca', angle: Math.PI },
    { name: 'Biru',   hex: '#0ea5e9', hi: '#9be7ff', light: '#38bdf8', mid: '#0284c7', dark: '#07486e', rim: '#bae6fd', angle: -Math.PI / 2 },
    { name: 'Kuning', hex: '#facc15', hi: '#fff7ad', light: '#fde047', mid: '#ca8a04', dark: '#713f12', rim: '#fef9c3', angle: 0 },
    { name: 'Hijau',  hex: '#22c55e', hi: '#9cf7bc', light: '#4ade80', mid: '#16a34a', dark: '#14532d', rim: '#bbf7d0', angle: Math.PI / 2 }
  ],

  // Palet 6 Warna Pizza
  PAL_6: [
    { name: 'Merah',  hex: '#ef4444', hi: '#ff9a9a', light: '#f87171', mid: '#dc2626', dark: '#7f1d1d', rim: '#fecaca', angle: Math.PI / 6 },
    { name: 'Biru',   hex: '#0ea5e9', hi: '#9be7ff', light: '#38bdf8', mid: '#0284c7', dark: '#07486e', rim: '#bae6fd', angle: Math.PI / 2 },
    { name: 'Indigo', hex: '#6366f1', hi: '#c7d2fe', light: '#818cf8', mid: '#4f46e5', dark: '#2e2a72', rim: '#e0e7ff', angle: (5 * Math.PI) / 6 },
    { name: 'Zaitun', hex: '#eab308', hi: '#fef08a', light: '#facc15', mid: '#a16207', dark: '#543406', rim: '#fef9c3', angle: (7 * Math.PI) / 6 },
    { name: 'Ungu',   hex: '#a855f7', hi: '#e9d5ff', light: '#c084fc', mid: '#9333ea', dark: '#4c1d95', rim: '#f3e8ff', angle: (3 * Math.PI) / 2 },
    { name: 'Hijau',  hex: '#22c55e', hi: '#9cf7bc', light: '#4ade80', mid: '#16a34a', dark: '#14532d', rim: '#bbf7d0', angle: (11 * Math.PI) / 6 }
  ],

  SEAT_MAP: {
    2: [0, 2],
    3: [0, 1, 2],
    4: [0, 1, 2, 3],
    5: [0, 1, 2, 3, 4],
    6: [0, 1, 2, 3, 4, 5]
  },

  destroy() {
    clearTimeout(this._rollTimer);
    clearTimeout(this._aiTimer);
    clearTimeout(this._netUnlockTimer);
    cancelAnimationFrame(this._raf);
    cancelAnimationFrame(this._idleRaf);
    this.rolling = false;
    this.animating = false;
    this._waitingNet = false;
    this._animState = null;
    this._flyBacks = [];
    this._fx = [];
  },

  /* --- EFEK SUARA REALISTIS (KOCOK DADU KAYU & LANGKAH BIDAK PLASTIK) --- */
  playDiceAudio() {
    try {
      const ctx = this._audioCtx || (this._audioCtx = new (window.AudioContext || window.webkitAudioContext)());
      if (ctx.state === 'suspended') ctx.resume();
      const delays = [0, 70, 135, 205, 285, 375, 480, 610];
      delays.forEach((ms, i) => {
        setTimeout(() => {
          const now = ctx.currentTime;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          const isFinal = i === delays.length - 1;
          o.type = isFinal ? 'triangle' : 'square';
          const f = isFinal ? 190 : (240 + Math.random() * 260);
          o.frequency.setValueAtTime(f, now);
          o.frequency.exponentialRampToValueAtTime(isFinal ? 85 : f * 0.55, now + (isFinal ? 0.09 : 0.045));
          g.gain.setValueAtTime(isFinal ? 0.16 : 0.065, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + (isFinal ? 0.095 : 0.05));
          o.connect(g); g.connect(ctx.destination);
          o.start(now); o.stop(now + (isFinal ? 0.1 : 0.055));
        }, ms);
      });
    } catch (_) { SFX.dice(); }
  },

  playPawnTap(pitch = 1) {
    try {
      const ctx = this._audioCtx || (this._audioCtx = new (window.AudioContext || window.webkitAudioContext)());
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(320 * pitch, now);
      o.frequency.exponentialRampToValueAtTime(140 * pitch, now + 0.065);
      g.gain.setValueAtTime(0.13, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.075);
    } catch (_) { SFX.move(); }
  },

  injectDiceStyles() {
    const old = document.getElementById('ludo3dStyle');
    if (old) old.remove();
    const st = document.createElement('style');
    st.id = 'ludo3dStyle';
    st.textContent = `
      .ludo-dice-bar{display:flex;align-items:center;justify-content:center;gap:14px;padding:4px 2px}
      .ldice-stage{width:64px;height:64px;perspective:420px;position:relative;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer}
      .ldice-shadow{position:absolute;bottom:2px;width:44px;height:12px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.62),rgba(0,0,0,0) 72%);transition:transform .2s,opacity .2s;pointer-events:none}
      .ldice-stage.bouncing .ldice-shadow{animation:ludoShadowBounce .78s ease-out}
      .ldice-bounce{width:50px;height:50px;transform-style:preserve-3d;position:relative}
      .ldice-stage.bouncing .ldice-bounce{animation:ludoDiceBounce .78s cubic-bezier(.22,.9,.34,1)}
      .ldice-cube3d{width:50px;height:50px;position:relative;transform-style:preserve-3d;transition:transform .78s cubic-bezier(.16,.84,.28,1)}
      .ldice-face{position:absolute;inset:0;border-radius:10px;background:radial-gradient(circle at 30% 25%,#ffffff 0%,#f1f5f9 65%,#cbd5e1 100%);border:2px solid #cbd5e1;box-shadow:inset 0 2px 5px rgba(255,255,255,.95),inset 0 -3px 6px rgba(15,23,42,.22);display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:6px;gap:2px;backface-visibility:hidden}
      .ldice-face.f1{transform:rotateY(0deg) translateZ(25px)}
      .ldice-face.f2{transform:rotateY(90deg) translateZ(25px)}
      .ldice-face.f3{transform:rotateX(-90deg) translateZ(25px)}
      .ldice-face.f4{transform:rotateX(90deg) translateZ(25px)}
      .ldice-face.f5{transform:rotateY(-90deg) translateZ(25px)}
      .ldice-face.f6{transform:rotateY(180deg) translateZ(25px)}
      .ldice-pip{width:9px;height:9px;border-radius:50%;margin:auto;opacity:0;background:radial-gradient(circle at 35% 35%,#334155,#020617);box-shadow:inset 0 2px 2px rgba(0,0,0,.65),0 1px 0 rgba(255,255,255,.75)}
      .ldice-pip.on{opacity:1}
      .ldice-pip.red{background:radial-gradient(circle at 35% 35%,#ff5a5a,#991b1b);width:10.5px;height:10.5px}
      @keyframes ludoDiceBounce{
        0%{transform:translateY(0) scale(1)}
        22%{transform:translateY(-22px) scale(1.12)}
        48%{transform:translateY(3px) scale(.95)}
        68%{transform:translateY(-10px) scale(1.04)}
        86%{transform:translateY(1px) scale(.98)}
        100%{transform:translateY(0) scale(1)}
      }
      @keyframes ludoShadowBounce{
        0%{transform:scale(1);opacity:.85}
        22%{transform:scale(.58);opacity:.38}
        48%{transform:scale(1.08);opacity:.9}
        68%{transform:scale(.76);opacity:.55}
        100%{transform:scale(1);opacity:.85}
      }
      .ludo-turn-hint{font-size:.72rem;color:#cbd5e1;line-height:1.3}
    `;
    document.head.appendChild(st);
  },

  buildDice3DHtml() {
    const pipsMap = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8]
    };
    let faces = '';
    for (let f = 1; f <= 6; f++) {
      const on = pipsMap[f];
      const isRed = f === 1 || f === 6;
      let dots = '';
      for (let i = 0; i < 9; i++) {
        dots += `<span class="ldice-pip ${on.includes(i) ? 'on' : ''} ${isRed ? 'red' : ''}"></span>`;
      }
      faces += `<div class="ldice-face f${f}">${dots}</div>`;
    }
    return `
      <div id="ludoDiceStage" class="ldice-stage" onclick="LudoGame.roll()" title="Klik untuk kocok dadu 3D">
        <div class="ldice-shadow"></div>
        <div class="ldice-bounce">
          <div id="ludoDiceCube" class="ldice-cube3d">${faces}</div>
        </div>
      </div>`;
  },

  spinDice3D(val, animate = true) {
    const faceTarget = {
      1: { x: 0,   y: 0   },
      2: { x: 0,   y: -90 },
      3: { x: 90,  y: 0   },
      4: { x: -90, y: 0   },
      5: { x: 0,   y: 90  },
      6: { x: 0,   y: 180 }
    }[val] || { x: 0, y: 180 };

    const stage = document.getElementById('ludoDiceStage');
    const cube = document.getElementById('ludoDiceCube');
    if (!cube) return;

    if (!animate) {
      this._diceRot = { x: faceTarget.x - 14, y: faceTarget.y + 18, z: 0 };
      cube.style.transition = 'none';
      cube.style.transform = `rotateX(${this._diceRot.x}deg) rotateY(${this._diceRot.y}deg)`;
      return;
    }

    // Tambahkan 2–3 putaran penuh acak sehingga dadu berguling realistis lalu berhenti tepat di angka val
    const curXBase = Math.round(this._diceRot.x / 360) * 360;
    const curYBase = Math.round(this._diceRot.y / 360) * 360;
    const spinsX = (2 + Math.floor(Math.random() * 2)) * 360;
    const spinsY = (2 + Math.floor(Math.random() * 2)) * 360;
    const tiltX = -10 + Math.round((Math.random() - 0.5) * 10);
    const tiltY = 12 + Math.round((Math.random() - 0.5) * 10);

    this._diceRot = {
      x: curXBase + spinsX + faceTarget.x + tiltX,
      y: curYBase + spinsY + faceTarget.y + tiltY,
      z: 0
    };

    if (stage) {
      stage.classList.remove('bouncing');
      void stage.offsetWidth;
      stage.classList.add('bouncing');
    }
    cube.style.transition = 'transform .78s cubic-bezier(.16,.84,.28,1)';
    cube.style.transform = `rotateX(${this._diceRot.x}deg) rotateY(${this._diceRot.y}deg)`;
  },

  configureBoard(playerCount) {
    const isPizza = playerCount >= 5;
    this.boardType = isPizza ? 'pizza6' : 'classic4';
    this.numArms = isPizza ? 6 : 4;
    this.trackLen = this.numArms * 13;
    this.homeEntryStep = this.trackLen - 2;
    this.finishStep = this.trackLen + 4;
    this.safeGlobals = [];
    for (let a = 0; a < this.numArms; a++) {
      this.safeGlobals.push((a * 13 + 8) % this.trackLen);
      this.safeGlobals.push((a * 13 + 3) % this.trackLen);
    }
  },

  palette() {
    return this.boardType === 'pizza6' ? this.PAL_6 : this.PAL_4;
  },

  init(opts = {}) {
    this.destroy();
    this.injectDiceStyles();
    this.online = !!opts.online;
    const n = Math.min(6, Math.max(2, opts.maxPlayers || 4));
    this.configureBoard(n);

    const pal = this.palette();
    const seats = this.SEAT_MAP[n];
    this.players = seats.map((sector, i) => ({
      sector,
      color: pal[sector].hex,
      name: this.online ? (State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`)) : (i === 0 ? (State.user?.nickname || 'Kamu') : `AI ${i}`),
      isAI: !this.online && i > 0,
      tokens: [-1, -1, -1, -1]
    }));
    this.turn = State.roundNumber > 1 ? (State.lastWinnerIdx % n) : 0;
    this.turnSeq = 1;
    this.dice = 6;
    this.rolling = false;
    this.animating = false;
    this.awaitingMove = false;
    this.over = false;
    this._waitingNet = false;
    this._lastRoll = null;
    this._lastRollId = 0;
    this._lastMove = null;
    this._lastMoveId = 0;

    const titleEl = document.getElementById('arenaTitle');
    if (titleEl) titleEl.textContent = this.boardType === 'pizza6' ? 'LUDO PIZZA (5–6)' : 'LUDO KLASIK 3D';

    document.getElementById('gameWorkspace').innerHTML = `
      <div class="board-stage"><canvas id="ludoCanvas" class="board3d" width="760" height="760"></canvas></div>
      <div class="side-panel">
        <div class="ludo-dice-bar">
          ${this.buildDice3DHtml()}
          <div style="display:flex;flex-direction:column;gap:5px;flex:1">
            <button id="ludoRollBtn" class="btn3d gold" onclick="LudoGame.roll()">🎲 Kocok Dadu</button>
            <div id="ludoHintTxt" class="ludo-turn-hint">Dadu 6 keluar base &amp; bonus jalan! Bintang ☆ = aman.</div>
          </div>
        </div>
        <div id="ludoRoster"></div>
      </div>`;

    document.getElementById('ludoCanvas').addEventListener('pointerdown', e => this.onClick(e));
    this.buildBoardCache(760);
    this.spinDice3D(6, false);
    this.draw();
    this.updateHud();

    if (!this.online && this.players[this.turn]?.isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.execRoll(); }, 1050);
    }
  },

  /* =========================================================
     GEOMETRI UNIFIED: CLASSIC 4-ARM (15x15) & PIZZA 6-ARM
     ========================================================= */
  rRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  },

  drawStar(ctx, cx, cy, outerR, innerR, fill, stroke, lw = 1.5) {
    ctx.save();
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? outerR : innerR;
      const a = (k * Math.PI) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.restore();
  },

  armCellXY(arm, col, row, W) {
    const pal = this.palette();
    const ang = pal[arm].angle;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const vx = -uy, vy = ux;

    if (this.boardType === 'classic4') {
      const pad = Math.round(W * 0.038);
      const cell = (W - pad * 2) / 15;
      const cx = W / 2, cy = W / 2;
      const du = (7 - row) * cell;
      const dv = col * cell;
      return [cx + ux * du + vx * dv, cy + uy * du + vy * dv];
    } else {
      const cx = W / 2, cy = W / 2;
      const cw = W * 0.0465;
      const ch = W * 0.0505;
      const rInner = 1.5 * cw * Math.sqrt(3);
      const du = rInner + (5.5 - row) * ch;
      const dv = col * cw;
      return [cx + ux * du + vx * dv, cy + uy * du + vy * dv];
    }
  },

  globalTrackXY(gIdx, W) {
    const g = ((gIdx % this.trackLen) + this.trackLen) % this.trackLen;
    const arm = Math.floor(g / 13);
    const loc = g % 13;
    if (loc <= 5) return this.armCellXY(arm, -1, 5 - loc, W);
    if (loc === 6) return this.armCellXY(arm, 0, 0, W);
    return this.armCellXY(arm, 1, loc - 7, W);
  },

  yardSlotXY(sector, ti, W) {
    const slotOffsets = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const [ox, oy] = slotOffsets[ti % 4];

    if (this.boardType === 'classic4') {
      const pad = Math.round(W * 0.038);
      const cell = (W - pad * 2) / 15;
      const origins = [
        [pad, pad],
        [pad + 9 * cell, pad],
        [pad + 9 * cell, pad + 9 * cell],
        [pad, pad + 9 * cell]
      ];
      const [bx, by] = origins[sector];
      const ycx = bx + 3 * cell, ycy = by + 3 * cell;
      const sp = cell * 1.12;
      return [ycx + ox * sp, ycy + oy * sp];
    } else {
      const cx = W / 2, cy = W / 2;
      const cw = W * 0.0465;
      const ch = W * 0.0505;
      const rHex = 3 * cw;
      const Ltri = 6 * ch;
      const yardAng = this.PAL_6[sector].angle + Math.PI / 6;
      const distCenter = rHex + Ltri / Math.sqrt(3);
      const ycx = cx + Math.cos(yardAng) * distCenter;
      const ycy = cy + Math.sin(yardAng) * distCenter;
      const ux = Math.cos(yardAng), uy = Math.sin(yardAng);
      const vx = -uy, vy = ux;
      const sp = cw * 0.58;
      return [ycx + ux * (oy * sp) + vx * (ox * sp), ycy + uy * (oy * sp) + vy * (ox * sp)];
    }
  },

  finishSlotXY(sector, ti, W) {
    const pal = this.palette();
    const ang = pal[sector].angle;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const vx = -uy, vy = ux;
    const spread = (ti - 1.5) * 10;
    if (this.boardType === 'classic4') {
      const pad = Math.round(W * 0.038);
      const cell = (W - pad * 2) / 15;
      const d = cell * 0.94;
      return [W / 2 + ux * d + vx * spread, W / 2 + uy * d + vy * spread];
    } else {
      const cw = W * 0.0465;
      const d = cw * 2.02;
      return [W / 2 + ux * d + vx * spread, W / 2 + uy * d + vy * spread];
    }
  },

  stepXY(sector, step, ti, W) {
    if (step === -1) return this.yardSlotXY(sector, ti, W);
    if (step >= this.finishStep) return this.finishSlotXY(sector, ti, W);
    if (step > this.homeEntryStep) {
      const k = step - this.homeEntryStep;
      return this.armCellXY(sector, 0, k, W);
    }
    const gIdx = (sector * 13 + 8 + step) % this.trackLen;
    return this.globalTrackXY(gIdx, W);
  },

  /* =========================================================
     RENDER PAPAN CACHE 3D (CLASSIC 4-PLAYER & PIZZA 6-PLAYER)
     ========================================================= */
  buildBoardCache(W) {
    const off = document.createElement('canvas');
    off.width = W; off.height = W;
    const ctx = off.getContext('2d');
    if (this.boardType === 'classic4') this.drawClassic4Board(ctx, W);
    else this.drawPizza6Board(ctx, W);
    this._boardCache = off;
    this._boardCacheType = this.boardType;
  },

  drawClassic4Board(ctx, W) {
    const pad = Math.round(W * 0.038);
    const inner = W - pad * 2;
    const cell = inner / 15;

    const goldGrad = ctx.createLinearGradient(0, 0, W, W);
    goldGrad.addColorStop(0, '#fef08a');
    goldGrad.addColorStop(0.28, '#d97706');
    goldGrad.addColorStop(0.55, '#fde047');
    goldGrad.addColorStop(0.82, '#b45309');
    goldGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, 0, W, W);

    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, W - 8, W - 8);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pad - 2, pad - 2, inner + 4, inner + 4);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pad, pad, inner, inner);

    for (let a = 0; a < 4; a++) {
      const pal = this.PAL_4[a];
      for (let r = 0; r < 6; r++) {
        for (let c = -1; c <= 1; c++) {
          const [cx, cy] = this.armCellXY(a, c, r, W);
          const x = cx - cell / 2, y = cy - cell / 2;
          const isHome = (c === 0 && r >= 1);
          const isStart = (c === 1 && r === 1);
          const isStar = (c === -1 && r === 2);

          if (isHome || isStart) {
            const cg = ctx.createLinearGradient(x, y, x, y + cell);
            cg.addColorStop(0, pal.hex);
            cg.addColorStop(1, pal.mid);
            ctx.fillStyle = cg;
          } else {
            ctx.fillStyle = '#ffffff';
          }
          ctx.fillRect(x, y, cell, cell);
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x, y, cell, cell);

          if (isStart) {
            ctx.beginPath(); ctx.arc(cx, cy, cell * 0.37, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff'; ctx.fill();
            this.drawStar(ctx, cx, cy, cell * 0.28, cell * 0.13, pal.mid, null);
          } else if (isStar) {
            ctx.beginPath(); ctx.arc(cx, cy, cell * 0.37, 0, Math.PI * 2);
            ctx.fillStyle = pal.mid; ctx.fill();
            this.drawStar(ctx, cx, cy, cell * 0.27, cell * 0.13, '#ffffff', null);
          } else if (c === 0 && r === 0) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(pal.angle + Math.PI);
            ctx.fillStyle = pal.mid;
            ctx.beginPath();
            ctx.moveTo(cell * 0.22, 0);
            ctx.lineTo(-cell * 0.16, -cell * 0.18);
            ctx.lineTo(-cell * 0.16, cell * 0.18);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    const yardOrigins = [
      [pad, pad],
      [pad + 9 * cell, pad],
      [pad + 9 * cell, pad + 9 * cell],
      [pad, pad + 9 * cell]
    ];
    for (let s = 0; s < 4; s++) {
      const pal = this.PAL_4[s];
      const [bx, by] = yardOrigins[s];
      const ySize = 6 * cell;

      const bg = ctx.createLinearGradient(bx, by, bx + ySize, by + ySize);
      bg.addColorStop(0, pal.hex);
      bg.addColorStop(1, pal.mid);
      ctx.fillStyle = bg;
      ctx.fillRect(bx, by, ySize, ySize);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, ySize, ySize);

      const m1 = cell * 0.52;
      this.rRect(ctx, bx + m1, by + m1, ySize - m1 * 2, ySize - m1 * 2, cell * 1.05);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      const m2 = cell * 0.72;
      this.rRect(ctx, bx + m2, by + m2, ySize - m2 * 2, ySize - m2 * 2, cell * 0.88);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      for (let ti = 0; ti < 4; ti++) {
        const [sx, sy] = this.yardSlotXY(s, ti, W);
        ctx.beginPath(); ctx.arc(sx, sy, cell * 0.56, 0, Math.PI * 2);
        const sg = ctx.createRadialGradient(sx - 4, sy - 4, 2, sx, sy, cell * 0.56);
        sg.addColorStop(0, pal.rim);
        sg.addColorStop(1, pal.mid);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.22)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    const tx = pad + 6 * cell, ty = pad + 6 * cell, ts = 3 * cell;
    const cx = W / 2, cy = W / 2;
    const tris = [
      { pal: this.PAL_4[0], pts: [[tx, ty], [tx, ty + ts], [cx, cy]] },
      { pal: this.PAL_4[1], pts: [[tx, ty], [tx + ts, ty], [cx, cy]] },
      { pal: this.PAL_4[2], pts: [[tx + ts, ty], [tx + ts, ty + ts], [cx, cy]] },
      { pal: this.PAL_4[3], pts: [[tx, ty + ts], [tx + ts, ty + ts], [cx, cy]] }
    ];
    for (const t of tris) {
      ctx.beginPath();
      ctx.moveTo(t.pts[0][0], t.pts[0][1]);
      ctx.lineTo(t.pts[1][0], t.pts[1][1]);
      ctx.lineTo(t.pts[2][0], t.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = t.pal.hex;
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.strokeRect(tx, ty, ts, ts);
  },

  drawPizza6Board(ctx, W) {
    const cx = W / 2, cy = W / 2;
    const cw = W * 0.0465;
    const ch = W * 0.0505;
    const rInner = 1.5 * cw * Math.sqrt(3);
    const rHex = 3 * cw;
    const rOuter = rInner + 6 * ch;
    const rMid = cw * 1.48;
    const Ltri = 6 * ch;

    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, W * 0.56);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#090f24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, W);

    ctx.save();
    ctx.beginPath();
    for (let a = 0; a < 6; a++) {
      const ang = this.PAL_6[a].angle;
      const ux = Math.cos(ang), uy = Math.sin(ang);
      const vx = -uy, vy = ux;
      const pL = [cx + ux * rOuter - vx * (1.5 * cw), cy + uy * rOuter - vy * (1.5 * cw)];
      const pR = [cx + ux * rOuter + vx * (1.5 * cw), cy + uy * rOuter + vy * (1.5 * cw)];
      if (a === 0) ctx.moveTo(pL[0], pL[1] + 6);
      else ctx.lineTo(pL[0], pL[1] + 6);
      ctx.lineTo(pR[0], pR[1] + 6);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();
    ctx.restore();

    for (let s = 0; s < 6; s++) {
      const pal = this.PAL_6[s];
      const angA = pal.angle;
      const angB = this.PAL_6[(s + 1) % 6].angle;
      const yardAng = angA + Math.PI / 6;

      const uAx = Math.cos(angA), uAy = Math.sin(angA), vAx = -uAy, vAy = uAx;
      const uBx = Math.cos(angB), uBy = Math.sin(angB), vBx = -uBy, vBy = uBx;

      const v0 = [cx + Math.cos(yardAng) * rHex, cy + Math.sin(yardAng) * rHex];
      const v1 = [cx + uAx * rOuter + vAx * (1.5 * cw), cy + uAy * rOuter + vAy * (1.5 * cw)];
      const v2 = [cx + uBx * rOuter - vBx * (1.5 * cw), cy + uBy * rOuter - vBy * (1.5 * cw)];

      const midOutX = (v1[0] + v2[0]) / 2, midOutY = (v1[1] + v2[1]) / 2;
      ctx.save();
      ctx.translate(midOutX, midOutY);
      ctx.rotate(yardAng + Math.PI / 2);
      this.rRect(ctx, -Ltri * 0.34, -22, Ltri * 0.68, 28, 9);
      ctx.fillStyle = pal.mid;
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(v0[0], v0[1]);
      ctx.lineTo(v1[0], v1[1]);
      ctx.lineTo(v2[0], v2[1]);
      ctx.closePath();
      const yg = ctx.createRadialGradient(v0[0], v0[1], 10, midOutX, midOutY, Ltri);
      yg.addColorStop(0, pal.hex);
      yg.addColorStop(1, pal.mid);
      ctx.fillStyle = yg;
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();

      const distC = rHex + Ltri / Math.sqrt(3);
      const ycx = cx + Math.cos(yardAng) * distC;
      const ycy = cy + Math.sin(yardAng) * distC;
      const circleR = cw * 1.56;
      ctx.beginPath();
      ctx.arc(ycx, ycy, circleR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();

      for (let ti = 0; ti < 4; ti++) {
        const [sx, sy] = this.yardSlotXY(s, ti, W);
        ctx.beginPath();
        ctx.arc(sx, sy, cw * 0.43, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.28)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    for (let a = 0; a < 6; a++) {
      const pal = this.PAL_6[a];
      const ang = pal.angle;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);

      for (let r = 0; r < 6; r++) {
        for (let c = -1; c <= 1; c++) {
          const x = rInner + (5 - r) * ch;
          const y = (c - 0.5) * cw;
          const isHome = (c === 0 && r >= 1);
          const isStart = (c === 1 && r === 1);
          const isStar = (c === -1 && r === 2);

          ctx.fillStyle = (isHome || isStart) ? pal.hex : '#ffffff';
          ctx.fillRect(x, y, ch, cw);
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, ch, cw);

          const cellCx = x + ch / 2, cellCy = y + cw / 2;
          if (isStar) {
            this.drawStar(ctx, cellCx, cellCy, cw * 0.34, cw * 0.16, '#ffffff', '#1e293b', 1.5);
          } else if (c === 0 && r === 0) {
            ctx.strokeStyle = pal.mid;
            ctx.fillStyle = pal.mid;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cellCx + ch * 0.24, cellCy);
            ctx.lineTo(cellCx - ch * 0.14, cellCy);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cellCx - ch * 0.24, cellCy);
            ctx.lineTo(cellCx - ch * 0.04, cellCy - cw * 0.2);
            ctx.lineTo(cellCx - ch * 0.04, cellCy + cw * 0.2);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    for (let a = 0; a < 6; a++) {
      const pal = this.PAL_6[a];
      const angL = pal.angle - Math.PI / 6;
      const angR = pal.angle + Math.PI / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angL) * rHex, cy + Math.sin(angL) * rHex);
      ctx.lineTo(cx + Math.cos(angR) * rHex, cy + Math.sin(angR) * rHex);
      ctx.lineTo(cx + Math.cos(angR) * rMid, cy + Math.sin(angR) * rMid);
      ctx.lineTo(cx + Math.cos(angL) * rMid, cy + Math.sin(angL) * rMid);
      ctx.closePath();
      ctx.fillStyle = pal.hex;
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    ctx.beginPath();
    for (let a = 0; a < 6; a++) {
      const ang = this.PAL_6[a].angle - Math.PI / 6;
      const px = cx + Math.cos(ang) * rMid, py = cy + Math.sin(ang) * rMid;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const hg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rMid);
    hg.addColorStop(0, '#3b0764');
    hg.addColorStop(1, '#1e0633');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const ds = rMid * 0.92;
    this.rRect(ctx, cx - ds / 2, cy - ds / 2, ds, ds, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    for (const dx of [-ds * 0.25, 0, ds * 0.25]) {
      for (const dy of [-ds * 0.22, ds * 0.22]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, ds * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },

  drawPlayerLabels(ctx, W) {
    const pal = this.palette();
    if (this.boardType === 'classic4') {
      const pad = Math.round(W * 0.038);
      const cell = (W - pad * 2) / 15;
      const origins = [
        [pad, pad],
        [pad + 9 * cell, pad],
        [pad + 9 * cell, pad + 9 * cell],
        [pad, pad + 9 * cell]
      ];
      this.players.forEach((p, idx) => {
        const [bx, by] = origins[p.sector];
        const cx = bx + 3 * cell;
        const y = p.sector < 2 ? (by + cell * 0.27) : (by + 6 * cell - cell * 0.27);
        const isTurn = idx === this.turn && !this.over;
        ctx.save();
        ctx.font = '800 13px "Plus Jakarta Sans",sans-serif';
        const txt = (isTurn ? '▶ ' : '') + p.name.slice(0, 12);
        const tw = Math.min(cell * 4.8, ctx.measureText(txt).width + 16);
        this.rRect(ctx, cx - tw / 2, y - 10, tw, 20, 10);
        ctx.fillStyle = isTurn ? '#0f172a' : 'rgba(15,23,42,0.72)';
        ctx.fill();
        if (isTurn) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.8; ctx.stroke(); }
        ctx.fillStyle = isTurn ? '#fde047' : '#ffffff';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, cx, y + 0.5);
        ctx.restore();
      });
    } else {
      const cx = W / 2, cy = W / 2;
      const cw = W * 0.0465, ch = W * 0.0505;
      const rInner = 1.5 * cw * Math.sqrt(3);
      const rOuter = rInner + 6 * ch;
      this.players.forEach((p, idx) => {
        const angA = pal[p.sector].angle;
        const angB = pal[(p.sector + 1) % 6].angle;
        const yardAng = angA + Math.PI / 6;
        const uAx = Math.cos(angA), uAy = Math.sin(angA), vAx = -uAy, vAy = uAx;
        const uBx = Math.cos(angB), uBy = Math.sin(angB), vBx = -uBy, vBy = uBx;
        const v1 = [cx + uAx * rOuter + vAx * (1.5 * cw), cy + uAy * rOuter + vAy * (1.5 * cw)];
        const v2 = [cx + uBx * rOuter - vBx * (1.5 * cw), cy + uBy * rOuter - vBy * (1.5 * cw)];
        const mx = (v1[0] + v2[0]) / 2, my = (v1[1] + v2[1]) / 2;
        const isTurn = idx === this.turn && !this.over;

        ctx.save();
        ctx.translate(mx, my);
        let rot = yardAng + Math.PI / 2;
        const norm = ((rot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const flipText = norm > Math.PI * 0.55 && norm < Math.PI * 1.45;
        ctx.rotate(rot);
        if (flipText) { ctx.translate(0, -10); ctx.rotate(Math.PI); }
        else ctx.translate(0, -10);
        ctx.font = '800 12px "Plus Jakarta Sans",sans-serif';
        ctx.fillStyle = isTurn ? '#fde047' : '#ffffff';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText((isTurn ? '▶ ' : '') + p.name.slice(0, 11), 0, 0);
        ctx.restore();
      });
    }
  },

  /* =========================================================
     BIDAK KERUCUT PLASTIK 3D REALISTIS (SEPERTI CONTOH)
     ========================================================= */
  drawConePawn3D(ctx, x, y, pal, R, opts = {}) {
    const lift = opts.lift || 0;
    const sx = opts.scaleX || 1;
    const sy = opts.scaleY || 1;
    const tilt = opts.tilt || 0;
    const hi = !!opts.hi;
    const pulse = opts.pulse || 0;
    const H = R * 2.48; // proporsi kerucut tumpul klasik yang hidup

    ctx.save();
    ctx.translate(x, y);

    // 1. Cincin Sorotan Emas Berdenyut untuk bidak yang bisa dijalankan
    if (hi) {
      const ringR = R * (1.28 + pulse * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 2, ringR, ringR * 0.58, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(253,224,71,${0.25 + pulse * 0.18})`;
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

    // 2. Bayangan Jatuh Miring (tetap di papan saat bidak melompat!)
    const shScale = Math.max(0.55, 1 - lift * 0.012);
    const shAlpha = Math.max(0.14, 0.42 - lift * 0.006);
    ctx.save();
    ctx.translate(-R * 0.42 - lift * 0.25, R * 0.22 + lift * 0.05);
    ctx.rotate(-0.18);
    const sg = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.45 * shScale);
    sg.addColorStop(0, `rgba(0,0,0,${shAlpha})`);
    sg.addColorStop(0.6, `rgba(0,0,0,${shAlpha * 0.48})`);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.38 * shScale, R * 0.56 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Bayangan Kontak Gelap Tepat di Bawah Alas Bidak
    ctx.beginPath();
    ctx.ellipse(0, 2.5, R * 1.04 * shScale, R * 0.44 * shScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.18, 0.58 - lift * 0.012)})`;
    ctx.fill();

    // 4. Transformasi Badan Bidak (Melompat + Squash & Stretch + Kemiringan Gerak)
    ctx.translate(0, -lift);
    if (tilt) ctx.rotate(tilt);
    ctx.scale(sx, sy);

    // Alas Tebal Bibir Bawah (plastik melingkar)
    const rimG = ctx.createLinearGradient(-R, 0, R, 0);
    rimG.addColorStop(0.00, pal.dark);
    rimG.addColorStop(0.28, pal.light);
    rimG.addColorStop(0.55, pal.hex);
    rimG.addColorStop(0.88, pal.dark);
    rimG.addColorStop(1.00, pal.mid);
    ctx.fillStyle = rimG;
    ctx.beginPath();
    ctx.ellipse(0, 0, R, R * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Badan Kerucut Melengkung Cekung Halus (Concave Flared Cone) + Puncak Tumpul Membulat
    const topR = R * 0.34;
    const bodyG = ctx.createLinearGradient(-R * 1.05, -H * 0.35, R * 0.95, 0);
    bodyG.addColorStop(0.00, pal.dark);
    bodyG.addColorStop(0.16, pal.mid);
    bodyG.addColorStop(0.38, pal.hi);     // kilau cahaya utama di sisi kiri-tengah
    bodyG.addColorStop(0.62, pal.hex);    // warna plastik cerah murni
    bodyG.addColorStop(0.86, pal.mid);
    bodyG.addColorStop(0.96, pal.dark);
    bodyG.addColorStop(1.00, pal.light);  // pantulan tepi kanan (rim light)

    ctx.beginPath();
    ctx.moveTo(-R, -1.2);
    // Sisi kiri: melengkung cekung elegan ke atas
    ctx.bezierCurveTo(-R * 0.92, -H * 0.28, -R * 0.52, -H * 0.58, -topR, -H + topR * 0.95);
    // Puncak atas tumpul membulat mulus
    ctx.bezierCurveTo(-topR * 0.85, -H - topR * 0.25, topR * 0.85, -H - topR * 0.25, topR, -H + topR * 0.95);
    // Sisi kanan: melengkung melebar ke dasar
    ctx.bezierCurveTo(R * 0.52, -H * 0.58, R * 0.92, -H * 0.28, R, -1.2);
    // Lengkungan alas depan 3D
    ctx.ellipse(0, -1.2, R, R * 0.4, 0, 0, Math.PI, false);
    ctx.closePath();

    ctx.fillStyle = bodyG;
    ctx.fill();

    // Outline tipis tegas agar warna bidak tetap kontras di atas petak warna sama
    ctx.strokeStyle = hi ? '#fef08a' : 'rgba(15,23,42,0.58)';
    ctx.lineWidth = hi ? 2.4 : 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 5. Pita Kilau Plastik Mengilap (Glossy Specular Ribbon di sisi kiri badan)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-R * 0.52, -R * 0.1);
    ctx.bezierCurveTo(-R * 0.45, -H * 0.34, -R * 0.28, -H * 0.62, -topR * 0.45, -H + topR * 1.1);
    ctx.lineTo(-topR * 0.05, -H + topR * 1.15);
    ctx.bezierCurveTo(-R * 0.14, -H * 0.58, -R * 0.18, -H * 0.30, -R * 0.18, -R * 0.05);
    ctx.closePath();
    const glossG = ctx.createLinearGradient(0, -H, 0, 0);
    glossG.addColorStop(0, 'rgba(255,255,255,0.72)');
    glossG.addColorStop(0.55, 'rgba(255,255,255,0.28)');
    glossG.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = glossG;
    ctx.fill();

    // Titik kilau bulat tajam di puncak kepala bidak (persis plastik glossy)
    ctx.beginPath();
    ctx.ellipse(-topR * 0.28, -H + topR * 0.52, topR * 0.32, topR * 0.2, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fill();

    // Kilau lengkung tipis di bibir dasar depan
    ctx.beginPath();
    ctx.ellipse(0, -1, R * 0.88, R * 0.32, 0, 0.25, Math.PI - 0.25);
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  },

  /* =========================================================
     LOGIKA PERMAINAN, DADU 3D, ANIMASI & ANTI-LAG MABAR
     ========================================================= */
  validTokens(p, d) {
    return p.tokens.map((st, i) => {
      if (st === -1) return d === 6 ? i : -1;
      if (st + d <= this.finishStep) return i;
      return -1;
    }).filter(i => i >= 0);
  },

  setWaitNetLock(ms = 4200) {
    this._waitingNet = true;
    this.updateHud();
    clearTimeout(this._netUnlockTimer);
    this._netUnlockTimer = setTimeout(() => {
      if (this._waitingNet) {
        this._waitingNet = false;
        this.updateHud();
        if (State.roomCode) Net.forceResync(true);
      }
    }, ms);
  },

  roll() {
    if (this.rolling || this.animating || this.awaitingMove || this.over || this._waitingNet) return;
    if (!this.online && this.players[this.turn].isAI) return;
    if (this.online && this.turn !== State.seatIndex) return UI.toast('Tunggu giliranmu!');
    if (this.online && State.roomPlayers.length < 2) return UI.toast('⏳ Menunggu teman masuk Room...');
    if (this.online && !State.isHost) {
      this.setWaitNetLock(4500);
      Net.broadcast({ type: 'ACTION', payload: { act: 'ROLL', seat: State.seatIndex, turnSeq: this.turnSeq } });
      return;
    }
    this.execRoll();
  },

  handleRemoteAction(p) {
    if (!p || this.over || this.rolling || this.animating) return;
    // Validasi kursi & nomor urutan (anti-dobel saat jaringan lambat mengirim ulang aksi)
    if (typeof p.seat === 'number' && p.seat !== this.turn) return;
    if (typeof p.turnSeq === 'number' && p.turnSeq !== this.turnSeq) return;
    if (p.act === 'ROLL' && !this.awaitingMove) this.execRoll();
    else if (p.act === 'MOVE' && typeof p.ti === 'number' && this.awaitingMove) {
      const valids = this.validTokens(this.players[this.turn], this.dice);
      if (valids.includes(p.ti)) this.execMove(p.ti);
    }
  },

  execRoll() {
    if (this.rolling || this.animating || this.awaitingMove || this.over) return;
    this.rolling = true;
    this.turnSeq++;
    const val = 1 + Math.floor(Math.random() * 6);
    this.dice = val;
    this._lastRollId++;
    this._lastRoll = { id: this._lastRollId, pi: this.turn, val };

    // Segera kirim info kocokan ke teman di Room supaya dadu 3D ikut berguling bersamaan!
    this.syncIfHost();
    this.playDiceAudio();
    this.spinDice3D(val, true);
    this.updateHud();

    clearTimeout(this._rollTimer);
    this._rollTimer = setTimeout(() => {
      this.rolling = false;
      if (this.over) return;
      const p = this.players[this.turn];
      const valids = this.validTokens(p, this.dice);
      if (!valids.length) {
        UI.toast(`${p.name} dapat ${this.dice} — belum ada bidak bisa jalan.`);
        this.nextTurn(false);
        return;
      }
      this.awaitingMove = true;
      this.startIdleLoop();
      this.draw();
      this.updateHud();
      this.syncIfHost();

      if (!this.online && p.isAI) {
        this._aiTimer = setTimeout(() => { if (!this.over) this.aiChoose(valids); }, 680);
      } else if (valids.length === 1) {
        this._aiTimer = setTimeout(() => { if (!this.over && this.awaitingMove) this.execMove(valids[0]); }, 480);
      }
    }, 820);
  },

  startIdleLoop() {
    cancelAnimationFrame(this._idleRaf);
    const tick = () => {
      if (!this.awaitingMove || this.animating || this.over) return;
      this.draw();
      this._idleRaf = requestAnimationFrame(tick);
    };
    this._idleRaf = requestAnimationFrame(tick);
  },

  computeRenderedPositions(W) {
    const buckets = {};
    const items = [];
    this.players.forEach((p, pi) => {
      p.tokens.forEach((st, ti) => {
        if (this._animState && this._animState.pi === pi && this._animState.ti === ti) {
          const a = this._animState;
          items.push({
            pi, ti, x: a.xy[0], y: a.xy[1], count: 1, key: null,
            lift: a.lift, scaleX: a.scaleX, scaleY: a.scaleY, tilt: a.tilt, moving: true
          });
          return;
        }
        const fb = this._flyBacks.find(f => f.pi === pi && f.ti === ti);
        if (fb) {
          items.push({
            pi, ti, x: fb.xy[0], y: fb.xy[1], count: 1, key: null,
            lift: fb.lift, scaleX: fb.scaleX, scaleY: fb.scaleY, tilt: fb.tilt, moving: true
          });
          return;
        }
        const xy = this.stepXY(p.sector, st, ti, W);
        const key = (st >= 0 && st < this.finishStep) ? `${Math.round(xy[0] / 4)}_${Math.round(xy[1] / 4)}` : null;
        const item = { pi, ti, x: xy[0], y: xy[1], count: 1, key, lift: 0, scaleX: 1, scaleY: 1, tilt: 0, moving: false };
        items.push(item);
        if (key) (buckets[key] = buckets[key] || []).push(item);
      });
    });
    Object.values(buckets).forEach(grp => {
      if (grp.length <= 1) return;
      const spread = grp.length === 2 ? 9.5 : 11;
      grp.forEach((it, idx) => {
        const a = (idx / grp.length) * Math.PI * 2;
        it.x += Math.cos(a) * spread;
        it.y += Math.sin(a) * (spread * 0.72);
        it.count = grp.length;
      });
    });
    return items;
  },

  onClick(e) {
    if (!this.awaitingMove || this.animating || this.over || this._waitingNet) return;
    if (!this.online && this.players[this.turn].isAI) return;
    if (this.online && this.turn !== State.seatIndex) return;
    const cv = document.getElementById('ludoCanvas'), rect = cv.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (cv.width / rect.width);
    const y = (e.clientY - rect.top) * (cv.height / rect.height);
    const p = this.players[this.turn];
    const valids = this.validTokens(p, this.dice);
    const rendered = this.computeRenderedPositions(cv.width);

    // Hit-test mencakup alas hingga puncak kerucut bidak
    let bestTi = -1, bestDist = 42;
    for (const ti of valids) {
      const it = rendered.find(r => r.pi === this.turn && r.ti === ti);
      if (!it) continue;
      const dBase = Math.hypot(x - it.x, y - it.y);
      const dBody = Math.hypot(x - it.x, y - (it.y - 16));
      const d = Math.min(dBase, dBody);
      if (d <= bestDist) { bestDist = d; bestTi = ti; }
    }
    if (bestTi >= 0) {
      if (this.online && !State.isHost) {
        this.setWaitNetLock(4500);
        Net.broadcast({ type: 'ACTION', payload: { act: 'MOVE', seat: State.seatIndex, ti: bestTi, turnSeq: this.turnSeq } });
      } else {
        this.execMove(bestTi);
      }
    }
  },

  aiChoose(valids) {
    const p = this.players[this.turn];
    if (State.aiLevel === 'mudah') {
      this.execMove(valids[Math.floor(Math.random() * valids.length)]);
      return;
    }
    let bestTi = valids[0], bestScore = -999;
    for (const ti of valids) {
      const st = p.tokens[ti], nxt = st === -1 ? 0 : st + this.dice;
      let sc = nxt === this.finishStep ? 140 : (st === -1 ? 68 : nxt);
      if (nxt <= this.homeEntryStep) {
        const gIdx = (p.sector * 13 + 8 + nxt) % this.trackLen;
        if (this.safeGlobals.includes(gIdx)) sc += 32;
        this.players.forEach((op, oi) => {
          if (oi === this.turn) return;
          op.tokens.forEach(ost => {
            if (ost >= 0 && ost <= this.homeEntryStep) {
              const og = (op.sector * 13 + 8 + ost) % this.trackLen;
              if (og === gIdx && !this.safeGlobals.includes(gIdx)) sc += 105;
            }
          });
        });
      }
      if (sc > bestScore) { bestScore = sc; bestTi = ti; }
    }
    this.execMove(bestTi);
  },

  spawnRipple(x, y, color, maxR = 32, dur = 360) {
    this._fx.push({ x, y, color, maxR, start: performance.now(), dur });
  },

  animateToken(pi, ti, fromStep, toStep, eatenList, onDone) {
    cancelAnimationFrame(this._raf);
    cancelAnimationFrame(this._idleRaf);
    const W = 760;
    const p = this.players[pi];
    const pts = [];
    if (fromStep === -1) {
      pts.push(this.stepXY(p.sector, -1, ti, W));
      pts.push(this.stepXY(p.sector, 0, ti, W));
    } else {
      for (let s = fromStep; s <= toStep; s++) pts.push(this.stepXY(p.sector, s, ti, W));
    }
    if (pts.length < 2) { onDone(); return; }

    this.animating = true;
    const isExitBase = fromStep === -1;
    const stepMs = isExitBase ? 380 : 195;
    let seg = 0, t0 = performance.now();
    let flyStarted = false;

    const run = (now) => {
      // Update animasi bidak musuh yang terpental pulang ke base
      if (this._flyBacks.length) {
        const stillFlying = [];
        for (const fb of this._flyBacks) {
          const ft = Math.min(1, (now - fb.start) / fb.dur);
          const ease = ft < 0.5 ? 2 * ft * ft : 1 - Math.pow(-2 * ft + 2, 2) / 2;
          fb.xy = [
            fb.from[0] + (fb.to[0] - fb.from[0]) * ease,
            fb.from[1] + (fb.to[1] - fb.from[1]) * ease
          ];
          fb.lift = Math.sin(ft * Math.PI) * 56;
          fb.tilt = (1 - ft) * Math.sin(ft * Math.PI * 3) * 0.35;
          fb.scaleX = 1 - Math.sin(ft * Math.PI) * 0.1;
          fb.scaleY = 1 + Math.sin(ft * Math.PI) * 0.12;
          if (ft < 1) stillFlying.push(fb);
          else this.spawnRipple(fb.to[0], fb.to[1], '#fb7185', 28, 340);
        }
        this._flyBacks = stillFlying;
      }

      if (seg < pts.length - 1) {
        const p0 = pts[seg], p1 = pts[seg + 1];
        const t = Math.min(1, (now - t0) / stepMs);
        // Kurva gerak halus + parabola lompatan tinggi & squash-stretch saat mendarat
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const dx = p1[0] - p0[0];
        const hopPeak = isExitBase ? 40 : 22;
        const lift = Math.sin(t * Math.PI) * hopPeak;

        let scaleX = 1, scaleY = 1;
        if (t < 0.18) {
          const k = t / 0.18;
          scaleX = 1 - 0.08 * k; scaleY = 1 + 0.12 * k;
        } else if (t > 0.82) {
          const k = (t - 0.82) / 0.18;
          scaleX = 1 + 0.16 * Math.sin(k * Math.PI);
          scaleY = 1 - 0.14 * Math.sin(k * Math.PI);
        } else {
          scaleX = 0.94; scaleY = 1.08;
        }
        const tilt = Math.max(-0.22, Math.min(0.22, dx * 0.0045)) * Math.sin(t * Math.PI);

        this._animState = {
          pi, ti,
          xy: [p0[0] + (p1[0] - p0[0]) * ease, p0[1] + (p1[1] - p0[1]) * ease],
          lift, scaleX, scaleY, tilt
        };

        if (t >= 1) {
          this.spawnRipple(p1[0], p1[1], p.color, isExitBase ? 36 : 24, 300);
          this.playPawnTap(0.92 + seg * 0.06);
          seg++; t0 = now;
        }
      } else {
        this._animState = null;
        if (!flyStarted && Array.isArray(eatenList) && eatenList.length) {
          flyStarted = true;
          const hitXY = pts[pts.length - 1];
          this.spawnRipple(hitXY[0], hitXY[1], '#f43f5e', 48, 480);
          SFX.capture();
          for (const e of eatenList) {
            const ep = this.players[e.pi];
            if (!ep) continue;
            this._flyBacks.push({
              pi: e.pi, ti: e.ti,
              from: hitXY.slice(),
              to: this.yardSlotXY(ep.sector, e.ti, W),
              xy: hitXY.slice(),
              lift: 0, scaleX: 1, scaleY: 1, tilt: 0,
              start: now, dur: 520
            });
          }
        }
      }

      this._fx = this._fx.filter(f => (now - f.start) < f.dur);
      this.draw();

      if (seg < pts.length - 1 || this._flyBacks.length > 0 || this._fx.length > 0) {
        this._raf = requestAnimationFrame(run);
      } else {
        this._animState = null;
        this.animating = false;
        this.draw();
        onDone();
      }
    };
    this._raf = requestAnimationFrame(run);
  },

  execMove(ti) {
    const pi = this.turn;
    const p = this.players[pi];
    const fromSt = p.tokens[ti];
    const toSt = fromSt === -1 ? 0 : fromSt + this.dice;
    this.awaitingMove = false;
    this.turnSeq++;
    cancelAnimationFrame(this._idleRaf);

    // Hitung lebih dulu bidak lawan yang dimakan (agar animasi terpental sinkron ke Host & Tamu)
    const eaten = [];
    if (toSt >= 0 && toSt <= this.homeEntryStep) {
      const gIdx = (p.sector * 13 + 8 + toSt) % this.trackLen;
      if (!this.safeGlobals.includes(gIdx)) {
        this.players.forEach((op, oi) => {
          if (oi === pi) return;
          op.tokens.forEach((ost, oti) => {
            if (ost >= 0 && ost <= this.homeEntryStep) {
              const og = (op.sector * 13 + 8 + ost) % this.trackLen;
              if (og === gIdx) eaten.push({ pi: oi, ti: oti, fromSt: ost });
            }
          });
        });
      }
    }

    // Catat info gerakan agar Tamu ikut melihat animasi lompat real-time
    this._lastMoveId++;
    this._lastMove = { id: this._lastMoveId, pi, ti, fromSt, toSt, dice: this.dice, eaten };

    this.animateToken(pi, ti, fromSt, toSt, eaten, () => {
      p.tokens[ti] = toSt;
      let bonus = this.dice === 6;
      if (toSt === this.finishStep) {
        UI.toast(`⭐ Bidak ${p.name} masuk FINISH!`);
        bonus = true; SFX.capture();
      }
      if (eaten.length) {
        eaten.forEach(e => {
          if (this.players[e.pi]) this.players[e.pi].tokens[e.ti] = -1;
        });
        bonus = true;
        UI.toast(`💥 ${p.name} memulangkan bidak lawan ke base!`);
      }

      if (p.tokens.every(t => t === this.finishStep)) {
        this.over = true; this.draw(); this.updateHud(); this.syncIfHost();
        const sorted = this.players.map((pl, idx) => ({
          seat: idx,
          name: pl.name,
          fin: pl.tokens.filter(t => t === this.finishStep).length,
          prog: pl.tokens.reduce((s, t) => s + (t < 0 ? 0 : t + 1), 0)
        })).sort((a, b) => (b.fin - a.fin) || (b.prog - a.prog) || (a.seat === pi ? -1 : 1));
        const rankings = sorted.map((x, i) => ({
          seat: x.seat,
          name: x.name,
          rank: i + 1,
          detail: `${x.fin}/4 bidak Finish`
        }));
        App.declareWinner('ludo', pi, `👑 ${p.name} Menang Ludo!`, false, rankings);
        return;
      }
      this.nextTurn(bonus);
    });
  },

  nextTurn(bonus) {
    if (!bonus) this.turn = (this.turn + 1) % this.players.length;
    this.turnSeq++;
    this.draw(); this.updateHud(); this.syncIfHost();
    if (!this.over && !this.online && this.players[this.turn].isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.execRoll(); }, 950);
    }
  },

  updateHud() {
    const cur = this.players[this.turn];
    if (cur) {
      document.getElementById('arenaTurnInfo').innerHTML = `<span style="color:${cur.color}">●</span> Giliran: ${cur.name}`;
    }
    const isMyTurn = !this.over && (this.online ? this.turn === State.seatIndex : !cur?.isAI);
    const btn = document.getElementById('ludoRollBtn');
    const hint = document.getElementById('ludoHintTxt');
    if (btn) {
      btn.disabled = !isMyTurn || this.rolling || this.animating || this.awaitingMove || this._waitingNet;
      btn.textContent = this._waitingNet
        ? '⏳ Mengirim...'
        : (this.rolling ? '🎲 Mengocok...' : (this.awaitingMove && isMyTurn ? '👆 Pilih Bidak' : '🎲 Kocok Dadu'));
    }
    if (hint) {
      if (this._waitingNet) hint.textContent = '📡 Menyinkronkan ke Host (anti-putus aktif)...';
      else if (this.awaitingMove && isMyTurn) hint.textContent = `✨ Dapat ${this.dice}! Ketuk bidak menyala untuk jalan.`;
      else hint.textContent = 'Dadu 6 keluar base & bonus jalan! Bintang ☆ = aman.';
    }
    const roster = document.getElementById('ludoRoster');
    if (roster) {
      roster.innerHTML = this.players.map((p, i) => `
        <div class="list-row" style="border-color:${i===this.turn?p.color:'var(--border)'}">
          <span><b style="color:${p.color}">●</b> ${p.name}</span>
          <strong>${p.tokens.filter(t => t === this.finishStep).length}/4 👑</strong>
        </div>`).join('');
    }
  },

  draw() {
    const cv = document.getElementById('ludoCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    if (!this._boardCache || this._boardCacheType !== this.boardType) {
      this.buildBoardCache(W);
    }
    ctx.drawImage(this._boardCache, 0, 0);
    this.drawPlayerLabels(ctx, W);

    // Efek cincin riak pendaratan & tabrakan di atas papan
    const now = performance.now();
    for (const fx of this._fx) {
      const t = Math.min(1, (now - fx.start) / fx.dur);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y + 2, 8 + t * fx.maxR, (8 + t * fx.maxR) * 0.55, 0, 0, Math.PI * 2);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 4 * (1 - t);
      ctx.stroke();
      ctx.restore();
    }

    const palList = this.palette();
    const activeValids = (this.awaitingMove && !this.animating && !this.over)
      ? this.validTokens(this.players[this.turn], this.dice) : [];
    const items = this.computeRenderedPositions(W);

    // Depth-sorting berdasarkan Y (atas -> bawah), dan bidak bergerak selalu di lapisan paling atas
    items.sort((a, b) => {
      if (a.moving !== b.moving) return a.moving ? 1 : -1;
      const ha = (a.pi === this.turn && activeValids.includes(a.ti)) ? 1 : 0;
      const hb = (b.pi === this.turn && activeValids.includes(b.ti)) ? 1 : 0;
      if (Math.abs(a.y - b.y) > 2) return a.y - b.y;
      return ha - hb;
    });

    const baseRad = this.boardType === 'classic4' ? 14.5 : 12.2;
    const pulse = (Math.sin(now / 170) + 1) * 0.5;

    for (const it of items) {
      const p = this.players[it.pi];
      const pal = palList[p.sector] || palList[0];
      const hi = !it.moving && it.pi === this.turn && activeValids.includes(it.ti);
      const rad = (it.count > 1 ? baseRad * 0.82 : baseRad) * (hi ? 1.07 : 1);
      const idleLift = hi ? pulse * 5.5 : 0;

      this.drawConePawn3D(ctx, it.x, it.y, pal, rad, {
        lift: it.lift + idleLift,
        scaleX: it.scaleX,
        scaleY: it.scaleY,
        tilt: it.tilt,
        hi,
        pulse
      });
    }
  },

  syncNames() {
    if (!this.online) return;
    this.players.forEach((p, i) => {
      p.name = State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`);
    });
    this.updateHud();
    this.draw();
  },

  snapshot() {
    return {
      boardType: this.boardType,
      players: this.players,
      turn: this.turn,
      turnSeq: this.turnSeq,
      dice: this.dice,
      rolling: this.rolling,
      awaitingMove: this.awaitingMove,
      over: this.over,
      lastRoll: this._lastRoll,
      lastMove: this._lastMove
    };
  },

  syncIfHost() {
    if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() });
  },

  applySnapshot(s) {
    if (!s) return;
    // Lepas kunci jaringan begitu update dari Host tiba
    this._waitingNet = false;
    clearTimeout(this._netUnlockTimer);

    if (s.players && s.players.length) {
      const targetType = s.boardType || (s.players.length >= 5 ? 'pizza6' : 'classic4');
      if (targetType !== this.boardType) {
        this.configureBoard(s.players.length);
        const titleEl = document.getElementById('arenaTitle');
        if (titleEl) titleEl.textContent = this.boardType === 'pizza6' ? 'LUDO PIZZA (5–6)' : 'LUDO KLASIK 3D';
      }
    }

    const prevPlayers = this.players;
    const isFreshRoll = s.lastRoll && s.lastRoll.id && s.lastRoll.id !== this._lastRollId;
    const isFreshMove = s.lastMove && s.lastMove.id && s.lastMove.id !== this._lastMoveId;

    this.turn = s.turn;
    this.turnSeq = Number(s.turnSeq || this.turnSeq);
    this.dice = s.dice || 6;
    this.rolling = !!s.rolling;
    this.awaitingMove = !!s.awaitingMove;
    this.over = !!s.over;

    if (isFreshRoll) {
      this._lastRollId = s.lastRoll.id;
      this._lastRoll = s.lastRoll;
      this.playDiceAudio();
      this.spinDice3D(s.lastRoll.val || this.dice, true);
    } else if (!this.rolling) {
      this.spinDice3D(this.dice, false);
    }

    // Jika ada gerakan baru dari Host, putar animasi lompat real-time di layar Tamu juga!
    if (isFreshMove && prevPlayers && prevPlayers.length === s.players.length) {
      this._lastMoveId = s.lastMove.id;
      this._lastMove = s.lastMove;
      const m = s.lastMove;
      // Mulai animasi dari posisi sebelumnya lalu terapkan snapshot final setelah mendarat
      const finalPlayers = s.players;
      this.animateToken(m.pi, m.ti, m.fromSt, m.toSt, m.eaten || [], () => {
        this.players = finalPlayers;
        this.draw();
        this.updateHud();
        if (this.awaitingMove && !this.over) this.startIdleLoop();
      });
      return;
    }

    // Fast-forward bersih jika baru reconnect setelah sinyal putus beberapa giliran
    cancelAnimationFrame(this._raf);
    this._animState = null;
    this._flyBacks = [];
    this.animating = false;
    this.players = s.players;
    this.draw();
    this.updateHud();
    if (this.awaitingMove && !this.over) this.startIdleLoop();
  }
};

window.LudoGame = LudoGame;
if (window.GameModules) GameModules.register('ludo', LudoGame);
