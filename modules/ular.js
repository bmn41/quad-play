/* =========================================================
   MODUL GAME 2: ULAR TANGGA 3D ILLUSTRATED MODERN
   (Papan Catur 3D + Ilustrasi Petak + Tangga Kayu 3D +
    Ular Bermotif 3D + Pion 3D Animasi + Dadu 3D)
   ========================================================= */
const SnakeGame = {
  title: 'ULAR TANGGA 3D',
  players: [], turn: 0, dice: 1, rolling: false, animating: false, over: false, online: false,
  _rollIv: null, _aiTimer: null, _raf: null, _boardCache: null, _visXY: [],
  LADDERS: { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 },
  SNAKES:  { 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 97: 78 },
  PAWNS: [
    { id: 'blue',   light: '#bae6fd', mid: '#0284c7', dark: '#0c4a6e', hex: '#38bdf8' },
    { id: 'red',    light: '#fecdd3', mid: '#dc2626', dark: '#7f1d1d', hex: '#f43f5e' },
    { id: 'green',  light: '#bbf7d0', mid: '#16a34a', dark: '#14532d', hex: '#10b981' },
    { id: 'yellow', light: '#fef08a', mid: '#eab308', dark: '#854d0e', hex: '#fbbf24' }
  ],
  SNAKE_THEMES: [
    { body: '#e11d48', dark: '#881337', belly: '#fda4af', stripe: '#fbbf24', pat: 'band' },
    { body: '#16a34a', dark: '#14532d', belly: '#bbf7d0', stripe: '#fde047', pat: 'dot'  },
    { body: '#0284c7', dark: '#0c4a6e', belly: '#bae6fd', stripe: '#fef08a', pat: 'band' },
    { body: '#d97706', dark: '#78350f', belly: '#fde68a', stripe: '#7c2d12', pat: 'dot'  },
    { body: '#9333ea', dark: '#4c1d95', belly: '#e9d5ff', stripe: '#f472b6', pat: 'band' },
    { body: '#0d9488', dark: '#134e4a', belly: '#99f6e4', stripe: '#facc15', pat: 'dot'  },
    { body: '#ea580c', dark: '#7c2d12', belly: '#fed7aa', stripe: '#fef08a', pat: 'band' },
    { body: '#2563eb', dark: '#1e3a8a', belly: '#bfdbfe', stripe: '#fb7185', pat: 'dot'  }
  ],
  TILE_ART: {
    1: 'flag', 100: 'trophy',
    4: 'sprout', 25: 'flower',
    13: 'book', 46: 'bulb',
    33: 'gift', 49: 'star',
    42: 'balloon', 63: 'rainbow',
    50: 'rocket', 69: 'planet',
    62: 'kite', 81: 'sun',
    74: 'diamond', 92: 'crown',
    27: 'banana', 5: 'mud',
    40: 'cloud', 3: 'drop',
    43: 'cactus', 18: 'swirl',
    54: 'spider', 31: 'leaf',
    66: 'bomb', 45: 'cloud',
    76: 'banana', 58: 'swirl',
    89: 'storm', 53: 'mud',
    97: 'storm', 78: 'drop',
    10: 'apple', 21: 'heart', 37: 'music', 71: 'balloon', 84: 'flower', 95: 'star'
  },

  destroy() {
    clearInterval(this._rollIv);
    clearTimeout(this._aiTimer);
    cancelAnimationFrame(this._raf);
    this.rolling = false;
    this.animating = false;
  },

  injectDiceStyles() {
    if (document.getElementById('ular3dStyle')) return;
    const st = document.createElement('style');
    st.id = 'ular3dStyle';
    st.textContent = `
      .ular-dice-bar{display:flex;align-items:center;justify-content:center;gap:12px;padding:2px 0}
      .dice3d-cube{width:54px;height:54px;border-radius:14px;background:linear-gradient(145deg,#ffffff 0%,#f1f5f9 55%,#cbd5e1 100%);border:2.5px solid #dc2626;box-shadow:0 6px 0 #991b1b,0 10px 20px rgba(0,0,0,.5),inset 0 2px 3px #fff;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:7px;gap:2px;transition:transform .12s;flex-shrink:0}
      .dice3d-cube.tumble{animation:ularDiceTumble .34s linear infinite}
      .dice3d-pip{width:9px;height:9px;border-radius:50%;margin:auto;background:radial-gradient(circle at 30% 30%,#ef4444,#991b1b);box-shadow:inset 0 1px 2px rgba(0,0,0,.45);opacity:0}
      .dice3d-pip.on{opacity:1}
      .dice3d-pip.dark{background:radial-gradient(circle at 30% 30%,#334155,#0f172a)}
      @keyframes ularDiceTumble{0%{transform:rotate(-10deg) scale(1.06)}50%{transform:rotate(12deg) scale(.94)}100%{transform:rotate(-10deg) scale(1.06)}}
    `;
    document.head.appendChild(st);
  },

  diceHtml(val, tumbling = false) {
    const map = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8]
    };
    const on = map[val] || [4];
    const isRedPip = val === 1 || val === 4;
    let pips = '';
    for (let i = 0; i < 9; i++) {
      pips += `<span class="dice3d-pip ${on.includes(i) ? 'on' : ''} ${isRedPip ? '' : 'dark'}"></span>`;
    }
    return `<div class="dice3d-cube ${tumbling ? 'tumble' : ''}" title="Dadu: ${val}">${pips}</div>`;
  },

  init(opts = {}) {
    this.destroy();
    this.injectDiceStyles();
    this.online = !!opts.online;
    const n = opts.maxPlayers || 4;
    this.players = Array.from({ length: n }, (_, i) => ({
      name: this.online ? (State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`)) : (i === 0 ? (State.user?.nickname || 'Kamu') : `AI ${i}`),
      pos: 1,
      color: this.PAWNS[i].hex,
      palIdx: i,
      isAI: !this.online && i > 0,
      reroll: 2
    }));
    this.turn = State.roundNumber > 1 ? (State.lastWinnerIdx % n) : 0;
    this.dice = 1; this.rolling = false; this.animating = false; this.over = false;

    document.getElementById('gameWorkspace').innerHTML = `
      <div class="board-stage"><canvas id="snakeCanvas" class="board3d" width="760" height="760"></canvas></div>
      <div class="side-panel">
        <div class="ular-dice-bar">
          <div id="snakeDiceBox">${this.diceHtml(1, false)}</div>
          <div style="display:flex;flex-direction:column;gap:6px;flex:1">
            <button id="snakeRollBtn" class="btn3d gold" onclick="SnakeGame.roll(false)">🎲 Kocok Dadu</button>
            <button id="snakeRerollBtn" class="btn3d purple sm" onclick="SnakeGame.roll(true)">⚡ Dadu Taktik (<span id="snakeReCnt">2</span>)</button>
          </div>
        </div>
        <div id="snakeRoster"></div>
      </div>`;

    const W = 760;
    this._visXY = this.players.map(p => this.cellXY(p.pos, W));
    this.buildBoardCache(W);
    this.draw();
    this.updateHud();

    if (!this.online && this.players[this.turn]?.isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.execRoll(false); }, 1250);
    }
  },

  boardMetrics(W) {
    const pad = Math.round(W * 0.042); // Bingkai merah 3D luar
    const inner = W - pad * 2;
    const cell = inner / 10;
    return { pad, inner, cell };
  },

  cellXY(num, W) {
    const { pad, cell } = this.boardMetrics(W);
    const n = Math.max(1, Math.min(100, Number(num) || 1));
    const idx = n - 1;
    const row = Math.floor(idx / 10);
    const col = row % 2 === 0 ? (idx % 10) : (9 - (idx % 10));
    return [pad + col * cell + cell / 2, pad + (9 - row) * cell + cell / 2];
  },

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

  /* --- CACHE PAPAN 3D BERGAMBAR (1x RENDER, 60FPS ANIMASI) --- */
  buildBoardCache(W) {
    const off = document.createElement('canvas');
    off.width = W; off.height = W;
    const ctx = off.getContext('2d');
    const { pad, inner, cell } = this.boardMetrics(W);

    // 1. Bingkai Merah 3D Glossy (terinspirasi papan klasik modern)
    const frameGrad = ctx.createLinearGradient(0, 0, W, W);
    frameGrad.addColorStop(0, '#dc2626');
    frameGrad.addColorStop(0.5, '#b91c1c');
    frameGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = frameGrad;
    ctx.fillRect(0, 0, W, W);

    // Bevel kilap bingkai luar
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, W - 6, W - 6);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pad - 6, pad - 6, inner + 12, inner + 12);

    // Latar putih bersih di bawah grid
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(pad - 3, pad - 3, inner + 6, inner + 6);

    // 2. 100 Petak Papan Catur Biru–Putih Gading 3D
    for (let i = 1; i <= 100; i++) {
      const [cx, cy] = this.cellXY(i, W);
      const x = cx - cell / 2, y = cy - cell / 2;
      const idx = i - 1;
      const row = Math.floor(idx / 10);
      const col = row % 2 === 0 ? (idx % 10) : (9 - (idx % 10));
      const isBlue = (row + col) % 2 === 0;

      const g = ctx.createLinearGradient(x, y, x, y + cell);
      if (i === 100) {
        g.addColorStop(0, '#fef08a'); g.addColorStop(0.55, '#f59e0b'); g.addColorStop(1, '#b45309');
      } else if (i === 1) {
        g.addColorStop(0, '#d1fae5'); g.addColorStop(1, '#6ee7b7');
      } else if (isBlue) {
        g.addColorStop(0, '#4f9cf9'); g.addColorStop(1, '#2563eb');
      } else {
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e8eff8');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, cell, cell);

      // Efek 3D bevel halus per petak
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.strokeStyle = isBlue ? 'rgba(15,23,42,0.22)' : 'rgba(30,58,138,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, cell, cell);

      // Ilustrasi cerita pada petak khusus
      const art = this.TILE_ART[i];
      if (art) this.drawTileIllustration(ctx, art, cx, cy + cell * 0.08, cell * 0.34, isBlue);

      // Nomor petak tegas & modern
      ctx.save();
      ctx.font = `900 ${i === 100 ? 15 : 14}px "Plus Jakarta Sans",sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      if (i === 100) {
        ctx.fillStyle = '#451a03';
        ctx.fillText('100', x + 5, y + 4);
      } else if (i === 1) {
        ctx.fillStyle = '#065f46';
        ctx.fillText('1', x + 6, y + 4);
      } else {
        ctx.fillStyle = isBlue ? 'rgba(255,255,255,0.94)' : '#1e3a8a';
        if (isBlue) { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 2; }
        ctx.fillText(String(i), x + 5, y + 4);
      }
      ctx.restore();
    }

    // Garis lipatan halus di tengah papan (nuansa papan 3D fisik)
    const foldGrad = ctx.createLinearGradient(W / 2 - 6, 0, W / 2 + 6, 0);
    foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
    foldGrad.addColorStop(0.5, 'rgba(15,23,42,0.16)');
    foldGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = foldGrad;
    ctx.fillRect(W / 2 - 6, pad, 12, inner);

    // 3. Gambar Semua Tangga Kayu 3D
    Object.entries(this.LADDERS).forEach(([a, b]) => {
      this.draw3DLadder(ctx, +a, +b, W);
    });

    // 4. Gambar Semua Ular 3D Bermotif
    Object.entries(this.SNAKES).forEach(([a, b], idx) => {
      this.draw3DSnake(ctx, +a, +b, W, this.SNAKE_THEMES[idx % this.SNAKE_THEMES.length], idx);
    });

    // 5. Border kilap kaca tipis di tepi papan
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, inner, inner);

    this._boardCache = off;
  },

  /* --- ILUSTRASI VEKTOR CERITA DI PETAK-PETAK PAPAN --- */
  drawTileIllustration(ctx, type, cx, cy, r, isBlue) {
    ctx.save();
    // Latar medali lembut agar ilustrasi jelas di kotak biru maupun putih
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = isBlue ? 'rgba(255,255,255,0.22)' : 'rgba(59,130,246,0.11)';
    ctx.fill();

    if (type === 'trophy') {
      // Piala Emas 3D di Petak 100
      ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.55, cy - r * 0.52); ctx.lineTo(cx + r * 0.55, cy - r * 0.52);
      ctx.quadraticCurveTo(cx + r * 0.45, cy + r * 0.15, cx, cy + r * 0.25);
      ctx.quadraticCurveTo(cx - r * 0.45, cy + r * 0.15, cx - r * 0.55, cy - r * 0.52);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx - r * 0.54, cy - r * 0.24, r * 0.22, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + r * 0.54, cy - r * 0.24, r * 0.22, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
      ctx.fillStyle = '#d97706'; ctx.fillRect(cx - r * 0.14, cy + r * 0.24, r * 0.28, r * 0.34);
      ctx.fillStyle = '#78350f'; ctx.fillRect(cx - r * 0.44, cy + r * 0.54, r * 0.88, r * 0.22);
    } else if (type === 'flag') {
      ctx.strokeStyle = '#065f46'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - r * 0.35, cy + r * 0.65); ctx.lineTo(cx - r * 0.35, cy - r * 0.6); ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(cx - r * 0.35, cy - r * 0.58); ctx.lineTo(cx + r * 0.62, cy - r * 0.28); ctx.lineTo(cx - r * 0.35, cy + r * 0.02); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(cx - r * 0.35, cy - r * 0.64, r * 0.14, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'star' || type === 'crown') {
      ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6;
      if (type === 'crown') {
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.65, cy + r * 0.4); ctx.lineTo(cx - r * 0.55, cy - r * 0.35);
        ctx.lineTo(cx - r * 0.18, cy + r * 0.02); ctx.lineTo(cx, cy - r * 0.52);
        ctx.lineTo(cx + r * 0.18, cy + r * 0.02); ctx.lineTo(cx + r * 0.55, cy - r * 0.35);
        ctx.lineTo(cx + r * 0.65, cy + r * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rad = k % 2 === 0 ? r * 0.72 : r * 0.32;
          const ang = (k * Math.PI) / 5 - Math.PI / 2;
          const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (type === 'gift') {
      ctx.fillStyle = '#f43f5e'; ctx.strokeStyle = '#881337'; ctx.lineWidth = 1.5;
      this.rRect(ctx, cx - r * 0.55, cy - r * 0.25, r * 1.1, r * 0.82, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - r * 0.12, cy - r * 0.25, r * 0.24, r * 0.82);
      ctx.fillRect(cx - r * 0.55, cy + r * 0.05, r * 1.1, r * 0.2);
      ctx.beginPath(); ctx.ellipse(cx - r * 0.22, cy - r * 0.38, r * 0.24, r * 0.15, -0.35, 0, Math.PI * 2);
      ctx.ellipse(cx + r * 0.22, cy - r * 0.38, r * 0.24, r * 0.15, 0.35, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'rocket') {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.78); ctx.quadraticCurveTo(r * 0.42, -r * 0.15, r * 0.26, r * 0.45);
      ctx.lineTo(-r * 0.26, r * 0.45); ctx.quadraticCurveTo(-r * 0.42, -r * 0.15, 0, -r * 0.78); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(-r * 0.26, r * 0.2); ctx.lineTo(-r * 0.56, r * 0.55); ctx.lineTo(-r * 0.24, r * 0.45); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.26, r * 0.2); ctx.lineTo(r * 0.56, r * 0.55); ctx.lineTo(r * 0.24, r * 0.45); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(-r * 0.14, r * 0.46); ctx.lineTo(0, r * 0.82); ctx.lineTo(r * 0.14, r * 0.46); ctx.fill();
      ctx.restore();
    } else if (type === 'flower' || type === 'sprout') {
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.65); ctx.lineTo(cx, cy - r * 0.05); ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.ellipse(cx - r * 0.28, cy + r * 0.26, r * 0.28, r * 0.13, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + r * 0.28, cy + r * 0.18, r * 0.28, r * 0.13, 0.5, 0, Math.PI * 2); ctx.fill();
      if (type === 'flower') {
        ctx.fillStyle = '#fb7185';
        for (let a = 0; a < 5; a++) {
          const ang = (a * Math.PI * 2) / 5;
          ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * r * 0.28, cy - r * 0.22 + Math.sin(ang) * r * 0.28, r * 0.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(cx, cy - r * 0.22, r * 0.18, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'sun' || type === 'bulb') {
      ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.06, r * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r * 0.52, cy - r * 0.06 + Math.sin(ang) * r * 0.52);
        ctx.lineTo(cx + Math.cos(ang) * r * 0.76, cy - r * 0.06 + Math.sin(ang) * r * 0.76);
        ctx.stroke();
      }
    } else if (type === 'rainbow') {
      const cols = ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8'];
      cols.forEach((col, k) => {
        ctx.strokeStyle = col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy + r * 0.35, r * (0.72 - k * 0.14), Math.PI, 0); ctx.stroke();
      });
    } else if (type === 'balloon') {
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.2); ctx.quadraticCurveTo(cx + r * 0.16, cy + r * 0.48, cx - r * 0.06, cy + r * 0.74); ctx.stroke();
      ctx.fillStyle = '#ec4899'; ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.18, r * 0.42, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(cx - r * 0.14, cy - r * 0.34, r * 0.1, r * 0.18, -0.3, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'diamond') {
      ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.62); ctx.lineTo(cx + r * 0.62, cy - r * 0.08);
      ctx.lineTo(cx, cy + r * 0.65); ctx.lineTo(cx - r * 0.62, cy - r * 0.08); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.62); ctx.lineTo(cx + r * 0.25, cy - r * 0.08); ctx.lineTo(cx - r * 0.25, cy - r * 0.08); ctx.closePath(); ctx.fill();
    } else if (type === 'book') {
      ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.5;
      this.rRect(ctx, cx - r * 0.58, cy - r * 0.45, r * 0.56, r * 0.9, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      this.rRect(ctx, cx + r * 0.02, cy - r * 0.45, r * 0.56, r * 0.9, 3); ctx.fill(); ctx.stroke();
    } else if (type === 'kite') {
      ctx.fillStyle = '#a855f7'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.68); ctx.lineTo(cx + r * 0.5, cy - r * 0.12);
      ctx.lineTo(cx, cy + r * 0.46); ctx.lineTo(cx - r * 0.5, cy - r * 0.12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.46); ctx.quadraticCurveTo(cx + r * 0.25, cy + r * 0.65, cx + r * 0.05, cy + r * 0.8); ctx.stroke();
    } else if (type === 'planet') {
      ctx.fillStyle = '#8b5cf6'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.78, r * 0.22, -0.35, 0, Math.PI * 2); ctx.stroke();
    } else if (type === 'apple' || type === 'heart') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(cx - r * 0.2, cy - r * 0.08, r * 0.34, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.2, cy - r * 0.08, r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy + r * 0.04); ctx.lineTo(cx, cy + r * 0.6); ctx.lineTo(cx + r * 0.5, cy + r * 0.04); ctx.fill();
      if (type === 'apple') {
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(cx + r * 0.18, cy - r * 0.52, r * 0.22, r * 0.1, -0.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'music') {
      ctx.fillStyle = '#ec4899'; ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx - r * 0.26, cy + r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + r * 0.3, cy + r * 0.22, r * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.1, cy + r * 0.32); ctx.lineTo(cx - r * 0.1, cy - r * 0.48);
      ctx.lineTo(cx + r * 0.46, cy - r * 0.58); ctx.lineTo(cx + r * 0.46, cy + r * 0.2); ctx.stroke();
    } else if (type === 'cloud' || type === 'storm') {
      ctx.fillStyle = type === 'storm' ? '#475569' : '#94a3b8';
      ctx.beginPath(); ctx.arc(cx - r * 0.28, cy, r * 0.3, 0, Math.PI * 2);
      ctx.arc(cx, cy - r * 0.16, r * 0.36, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.3, cy, r * 0.28, 0, Math.PI * 2); ctx.fill();
      if (type === 'storm') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.moveTo(cx + r * 0.05, cy + r * 0.05); ctx.lineTo(cx - r * 0.18, cy + r * 0.42);
        ctx.lineTo(cx + r * 0.04, cy + r * 0.42); ctx.lineTo(cx - r * 0.1, cy + r * 0.78);
        ctx.lineTo(cx + r * 0.24, cy + r * 0.3); ctx.lineTo(cx + r * 0.04, cy + r * 0.3); ctx.closePath(); ctx.fill();
      }
    } else if (type === 'banana') {
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.2, r * 0.55, 0.35, Math.PI - 0.35); ctx.stroke();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.2, r * 0.52, 0.5, Math.PI - 0.5); ctx.stroke();
    } else if (type === 'swirl') {
      ctx.strokeStyle = '#6366f1'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let t = 0; t < Math.PI * 4.5; t += 0.25) {
        const rr = (t / (Math.PI * 4.5)) * r * 0.68;
        const px = cx + Math.cos(t) * rr, py = cy + Math.sin(t) * rr;
        if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (type === 'mud' || type === 'drop') {
      ctx.fillStyle = type === 'mud' ? '#92400e' : '#0ea5e9';
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.62);
      ctx.quadraticCurveTo(cx + r * 0.55, cy + r * 0.1, cx, cy + r * 0.58);
      ctx.quadraticCurveTo(cx - r * 0.55, cy + r * 0.1, cx, cy - r * 0.62); ctx.fill();
    } else if (type === 'cactus') {
      ctx.fillStyle = '#15803d';
      this.rRect(ctx, cx - r * 0.16, cy - r * 0.58, r * 0.32, r * 1.15, 6); ctx.fill();
      this.rRect(ctx, cx - r * 0.48, cy - r * 0.18, r * 0.26, r * 0.42, 5); ctx.fill();
      this.rRect(ctx, cx + r * 0.22, cy - r * 0.32, r * 0.26, r * 0.44, 5); ctx.fill();
    } else if (type === 'bomb' || type === 'spider') {
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(cx, cy + r * 0.1, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cx + r * 0.18, cy - r * 0.26); ctx.quadraticCurveTo(cx + r * 0.42, cy - r * 0.55, cx + r * 0.52, cy - r * 0.48); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(cx + r * 0.54, cy - r * 0.48, r * 0.14, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'leaf') {
      ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.55, r * 0.32, -0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  /* --- TANGGA KAYU 3D BERBAYANGAN --- */
  draw3DLadder(ctx, fromCell, toCell, W) {
    const [x1, y1] = this.cellXY(fromCell, W);
    const [x2, y2] = this.cellXY(toCell, W);
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const halfW = 12;
    const nx = Math.cos(ang + Math.PI / 2) * halfW;
    const ny = Math.sin(ang + Math.PI / 2) * halfW;
    const rungs = Math.max(4, Math.floor(dist / 26));

    ctx.save();
    ctx.lineCap = 'round';

    // Bayangan tangga di atas papan
    ctx.strokeStyle = 'rgba(15,23,42,0.34)';
    ctx.lineWidth = 7.5;
    const sx = 5, sy = 7;
    ctx.beginPath(); ctx.moveTo(x1 + nx + sx, y1 + ny + sy); ctx.lineTo(x2 + nx + sx, y2 + ny + sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1 - nx + sx, y1 - ny + sy); ctx.lineTo(x2 - nx + sx, y2 - ny + sy); ctx.stroke();
    ctx.lineWidth = 5;
    for (let k = 1; k < rungs; k++) {
      const t = k / rungs;
      const rx = x1 + (x2 - x1) * t + sx, ry = y1 + (y2 - y1) * t + sy;
      ctx.beginPath(); ctx.moveTo(rx + nx, ry + ny); ctx.lineTo(rx - nx, ry - ny); ctx.stroke();
    }

    // Anak tangga kayu 3D
    for (let k = 1; k < rungs; k++) {
      const t = k / rungs;
      const rx = x1 + (x2 - x1) * t, ry = y1 + (y2 - y1) * t;
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(rx + nx, ry + ny); ctx.lineTo(rx - nx, ry - ny); ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(rx + nx, ry + ny); ctx.lineTo(rx - nx, ry - ny); ctx.stroke();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(rx + nx * 0.85, ry + ny * 0.85 - 1); ctx.lineTo(rx - nx * 0.85, ry - ny * 0.85 - 1); ctx.stroke();
    }

    // Dua rel kayu 3D kiri & kanan
    for (const side of [1, -1]) {
      const ax = x1 + nx * side, ay = y1 + ny * side;
      const bx = x2 + nx * side, by = y2 + ny * side;
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 9.5;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(ax - 1, ay - 1); ctx.lineTo(bx - 1, by - 1); ctx.stroke();
    }
    ctx.restore();
  },

  /* --- TITIK KURVA ULAR (DIPAKAI RENDER & ANIMASI MELUNCUR TURUN) --- */
  snakePoint(fromCell, toCell, t, W, idx = 0) {
    const [x1, y1] = this.cellXY(fromCell, W);
    const [x2, y2] = this.cellXY(toCell, W);
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist, ny = dx / dist;
    const dir = idx % 2 === 0 ? 1 : -1;
    const amp = Math.min(34, Math.max(16, dist * 0.14)) * dir;
    const wave = Math.sin(t * Math.PI * 2.5) * amp * Math.sin(t * Math.PI);
    return [x1 + dx * t + nx * wave, y1 + dy * t + ny * wave];
  },

  /* --- ULAR 3D BERMOTIF SISIK/BELANG + KEPALA EKSPRESIF --- */
  draw3DSnake(ctx, headCell, tailCell, W, theme, idx) {
    const steps = 44;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(this.snakePoint(headCell, tailCell, i / steps, W, idx));
    }

    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // 1. Bayangan tubuh ular di papan
    ctx.strokeStyle = 'rgba(15,23,42,0.34)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    pts.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(px + 5, py + 7); else ctx.lineTo(px + 5, py + 7); });
    ctx.stroke();

    // 2. Segmen tubuh meruncing dari leher ke ekor
    for (let i = steps - 1; i >= 0; i--) {
      const t = i / steps;
      const [px, py] = pts[i];
      const rad = 3.2 + (1 - t) * 6.8 * Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.5 + 0.35);

      // Outline gelap 3D
      ctx.fillStyle = theme.dark;
      ctx.beginPath(); ctx.arc(px, py, rad + 1.8, 0, Math.PI * 2); ctx.fill();

      // Warna dasar tubuh
      ctx.fillStyle = theme.body;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();

      // Motif belang / totol di punggung ular
      if (i > 2 && i < steps - 3) {
        if (theme.pat === 'band' && i % 4 === 0) {
          ctx.fillStyle = theme.stripe;
          ctx.beginPath(); ctx.arc(px, py, rad * 0.72, 0, Math.PI * 2); ctx.fill();
        } else if (theme.pat === 'dot' && i % 3 === 0) {
          ctx.fillStyle = theme.stripe;
          ctx.beginPath(); ctx.arc(px, py, rad * 0.48, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Kilau specular 3D di tepi atas
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(px - rad * 0.3, py - rad * 0.32, Math.max(1.2, rad * 0.32), 0, Math.PI * 2); ctx.fill();
    }

    // 3. Kepala Ular 3D menghadap ke arah pangkal
    const [hx, hy] = pts[0];
    const [nx, ny] = pts[2];
    const headAng = Math.atan2(hy - ny, hx - nx);

    ctx.translate(hx, hy);
    ctx.rotate(headAng);

    // Lidah merah bercabang
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(12, 0); ctx.lineTo(20, 0);
    ctx.moveTo(20, 0); ctx.lineTo(24, -4);
    ctx.moveTo(20, 0); ctx.lineTo(24, 4);
    ctx.stroke();

    // Bentuk kepala 3D
    ctx.fillStyle = theme.dark;
    ctx.beginPath(); ctx.ellipse(2, 0, 14.5, 11.2, 0, 0, Math.PI * 2); ctx.fill();
    const hg = ctx.createRadialGradient(-2, -4, 2, 2, 0, 14);
    hg.addColorStop(0, theme.belly); hg.addColorStop(0.45, theme.body); hg.addColorStop(1, theme.dark);
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(2, 0, 12.6, 9.5, 0, 0, Math.PI * 2); ctx.fill();

    // Mata ekspresif + kilau cahaya
    for (const ey of [-4.6, 4.6]) {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(4, ey, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(5.1, ey, 2.0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(4.2, ey - 1, 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  /* --- LOGIKA DADU, ANIMASI LOMPAT & SLIDE --- */
  roll(tactical) {
    if (this.rolling || this.animating || this.over) return;
    const p = this.players[this.turn];
    if (!this.online && p.isAI) return;
    if (this.online && this.turn !== State.seatIndex) return UI.toast('Tunggu giliranmu!');
    if (tactical && p.reroll <= 0) return UI.toast('Kesempatan Dadu Taktik habis!');
    if (this.online && !State.isHost) { Net.broadcast({ type: 'ACTION', payload: { tactical } }); return; }
    this.execRoll(tactical);
  },
  handleRemoteAction(p) {
    if (!p || this.rolling || this.animating || this.over) return;
    this.execRoll(!!p.tactical);
  },
  execRoll(tactical) {
    this.rolling = true; SFX.dice();
    const p = this.players[this.turn];
    let val = 1 + Math.floor(Math.random() * 6);
    if (tactical && p.reroll > 0) {
      p.reroll--;
      const alt = 1 + Math.floor(Math.random() * 6);
      const score = v => { const t = p.pos + v; return this.LADDERS[t] ? 100 : (this.SNAKES[t] ? -50 : v); };
      val = score(alt) > score(val) ? alt : val;
    }
    let ticks = 0;
    clearInterval(this._rollIv);
    this._rollIv = setInterval(() => {
      const box = document.getElementById('snakeDiceBox');
      if (box) box.innerHTML = this.diceHtml(1 + Math.floor(Math.random() * 6), true);
      if (++ticks >= 10) {
        clearInterval(this._rollIv);
        this.dice = val;
        if (box) box.innerHTML = this.diceHtml(val, false);
        this._aiTimer = setTimeout(() => {
          this.rolling = false;
          if (!this.over) this.movePlayer(val);
        }, 380);
      }
    }, 105);
  },

  animatePath(pIdx, waypoints, onDone) {
    cancelAnimationFrame(this._raf);
    if (!Array.isArray(waypoints) || waypoints.length < 2) {
      this.animating = false;
      this.draw();
      onDone?.();
      return;
    }
    this.animating = true;
    const stepMs = 290;
    let seg = 0;
    let segStart = performance.now();
    const run = (now) => {
      if (seg >= waypoints.length - 1) {
        const last = waypoints[waypoints.length - 1];
        this._visXY[pIdx] = (last && Array.isArray(last.xy)) ? last.xy.slice() : this.cellXY(this.players[pIdx]?.pos || 1, 760);
        this.animating = false;
        this.draw();
        onDone?.();
        return;
      }
      const p0 = waypoints[seg], p1 = waypoints[seg + 1];
      const dur = p1.dur || stepMs;
      const t = Math.min(1, (now - segStart) / dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const hop = p1.hop ? Math.sin(t * Math.PI) * 16 : 0;
      this._visXY[pIdx] = [
        p0.xy[0] + (p1.xy[0] - p0.xy[0]) * ease,
        p0.xy[1] + (p1.xy[1] - p0.xy[1]) * ease - hop
      ];
      this.draw();
      if (t >= 1) {
        seg++;
        segStart = now;
        if (p1.sfx === 'move') SFX.move();
        else if (p1.sfx === 'ladder') SFX.capture();
        else if (p1.sfx === 'snake') SFX.err();
      }
      this._raf = requestAnimationFrame(run);
    };
    this._raf = requestAnimationFrame(run);
  },

  movePlayer(val) {
    const pIdx = this.turn;
    const p = this.players[pIdx];
    const W = 760;
    const startPos = p.pos;
    const waypoints = [{ xy: this.cellXY(startPos, W) }];

    // Rute lompat petak demi petak (termasuk pantulan jika lewat 100)
    let cur = startPos, dir = 1;
    for (let s = 0; s < val; s++) {
      if (cur === 100) dir = -1;
      cur += dir;
      waypoints.push({ xy: this.cellXY(cur, W), hop: true, dur: 290, sfx: 'move' });
    }

    let finalPos = cur;
    let specialMsg = '';
    if (this.LADDERS[cur]) {
      finalPos = this.LADDERS[cur];
      specialMsg = `🪜 ${p.name} naik tangga ${cur} → ${finalPos}!`;
      waypoints.push({ xy: this.cellXY(finalPos, W), hop: false, dur: 760, sfx: 'ladder' });
    } else if (this.SNAKES[cur]) {
      finalPos = this.SNAKES[cur];
      specialMsg = `🐍 ${p.name} meluncur turun ular ${cur} → ${finalPos}!`;
      const sKeys = Object.keys(this.SNAKES);
      const sIdx = Math.max(0, sKeys.indexOf(String(cur)));
      for (let k = 1; k <= 8; k++) {
        waypoints.push({
          xy: this.snakePoint(cur, finalPos, k / 8, W, sIdx),
          hop: false, dur: 110, sfx: k === 1 ? 'snake' : ''
        });
      }
    }

    p.pos = finalPos;
    this.animatePath(pIdx, waypoints, () => {
      if (specialMsg) UI.toast(specialMsg);
      if (p.pos === 100) {
        this.over = true; this.draw(); this.updateHud(); this.syncIfHost();
        const sorted = this.players.map((pl, idx) => ({ seat: idx, name: pl.name, pos: pl.pos }))
          .sort((a, b) => (b.pos - a.pos) || (a.seat === this.turn ? -1 : 1));
        const rankings = sorted.map((x, i) => ({
          seat: x.seat,
          name: x.name,
          rank: i + 1,
          detail: x.pos === 100 ? 'Mencapai Petak 100 🏆' : `Berhenti di Petak ${x.pos}`
        }));
        App.declareWinner('ular', this.turn, `🏆 ${p.name} Menang Ular Tangga 3D!`, false, rankings);
        return;
      }
      if (val !== 6) this.turn = (this.turn + 1) % this.players.length;
      else UI.toast(`🎲 ${p.name} dapat 6! Bonus kocok lagi!`);
      this.draw(); this.updateHud(); this.syncIfHost();
      if (!this.over && !this.online && this.players[this.turn].isAI) {
        this._aiTimer = setTimeout(() => {
          if (this.over) return;
          const ai = this.players[this.turn];
          const useTac = (State.aiLevel === 'sulit' || State.aiLevel === 'extrim') && ai.reroll > 0 && Math.random() < 0.45;
          this.execRoll(useTac);
        }, 1350);
      }
    });
  },

  updateHud() {
    const cur = this.players[this.turn];
    if (cur) document.getElementById('arenaTurnInfo').innerHTML = `<span style="color:${cur.color}">●</span> Giliran: ${cur.name}`;
    const rc = document.getElementById('snakeReCnt');
    if (rc) rc.textContent = this.players[this.online ? State.seatIndex : 0]?.reroll || 0;
    const roster = document.getElementById('snakeRoster');
    if (roster) {
      roster.innerHTML = this.players.map((p, i) => `
        <div class="list-row" style="border-color:${i===this.turn?p.color:'var(--border)'}">
          <span><b style="color:${p.color}">●</b> ${p.name}</span><strong>Petak ${p.pos}</strong>
        </div>`).join('');
    }
  },

  draw() {
    const cv = document.getElementById('snakeCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    if (!this._boardCache) this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);

    // Gambar Pion 3D Tebal & Glossy (gaya keping papan 3D fisik)
    this.players.forEach((p, idx) => {
      const raw = this._visXY[idx];
      const xy = (Array.isArray(raw) && Number.isFinite(raw[0]) && Number.isFinite(raw[1]))
        ? raw : this.cellXY(p.pos, W);
      const pal = this.PAWNS[(p.palIdx ?? idx) % this.PAWNS.length] || this.PAWNS[0];
      const ox = (idx % 2 === 0 ? -11 : 11);
      const oy = (idx < 2 ? -10 : 10);
      const px = xy[0] + ox, py = xy[1] + oy;
      const isTurn = idx === this.turn && !this.over;
      const rad = isTurn ? 17 : 15;

      // Halo menyala pada pion yang sedang mendapat giliran
      if (isTurn) {
        ctx.save();
        ctx.beginPath(); ctx.arc(px, py, rad + 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(253,224,71,0.38)'; ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
      }

      // Bayangan jatuh lembut
      ctx.beginPath(); ctx.ellipse(px + 2, py + 7, rad + 1, rad * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.48)'; ctx.fill();

      // Dinding silinder 3D bawah keping
      ctx.beginPath(); ctx.arc(px, py + 3.5, rad, 0, Math.PI * 2);
      ctx.fillStyle = pal.dark; ctx.fill();

      // Permukaan atas 3D glossy
      const g = ctx.createRadialGradient(px - rad * 0.35, py - rad * 0.35, 2, px, py, rad);
      g.addColorStop(0, pal.light); g.addColorStop(0.45, pal.mid); g.addColorStop(1, pal.dark);
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = isTurn ? '#fef08a' : '#ffffff'; ctx.stroke();

      // Cincin timbul di dalam pion + inisial pemain
      ctx.beginPath(); ctx.arc(px, py, rad * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px "Plus Jakarta Sans",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((p.name || 'P')[0].toUpperCase(), px, py + 0.5);
    });
  },

  syncNames() {
    if (!this.online) return;
    this.players.forEach((p, i) => { p.name = State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`); });
    this.updateHud();
    this.draw();
  },
  snapshot() { return { players: this.players, turn: this.turn, dice: this.dice, over: this.over }; },
  syncIfHost() { if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() }); },
  applySnapshot(s) {
    const W = 760;
    const prev = this.players || [];
    this.players = s.players; this.turn = s.turn; this.dice = s.dice; this.over = s.over;
    const box = document.getElementById('snakeDiceBox');
    if (box) box.innerHTML = this.diceHtml(s.dice || 1, false);
    this._visXY = this.players.map((p, i) => this.cellXY(p.pos, W));
    if (prev.length === this.players.length) {
      const movedIdx = this.players.findIndex((p, i) => prev[i] && prev[i].pos !== p.pos);
      if (movedIdx >= 0) {
        const fromXY = this.cellXY(prev[movedIdx].pos, W);
        const toXY = this.cellXY(this.players[movedIdx].pos, W);
        this._visXY[movedIdx] = fromXY;
        this.animatePath(movedIdx, [{ xy: fromXY }, { xy: toXY, hop: true, dur: 480, sfx: 'move' }], () => {
          this.updateHud();
        });
        return;
      }
    }
    this.draw(); this.updateHud();
  }
};

window.SnakeGame = SnakeGame;
if (window.GameModules) GameModules.register('ular', SnakeGame);
