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

/* QP_UPGRADE_V2_START */
Object.assign(SnakeGame, {
  turnSeq: 1,
  _waitingNet: false,
  _netUnlockTimer: null,
  _ro: null,
  _onFsChange: null,
  _onOrient: null,
  _lastBoardPx: 0,
  _boardCacheKey: '',
  _diceRot: { x: -16, y: 20, z: 0 },
  _lastRoll: null,
  _lastRollId: 0,
  _lastMove: null,
  _lastMoveId: 0,
  _fx: [],
  _pawnState: [],
  _audioCtx: null,
  PAWNS: [
    { id: 'blue',   hi: '#9be7ff', light: '#38bdf8', mid: '#0284c7', dark: '#07486e', hex: '#0ea5e9' },
    { id: 'red',    hi: '#ff9a9a', light: '#f87171', mid: '#dc2626', dark: '#7f1d1d', hex: '#ef4444' },
    { id: 'green',  hi: '#9cf7bc', light: '#4ade80', mid: '#16a34a', dark: '#14532d', hex: '#22c55e' },
    { id: 'yellow', hi: '#fff7ad', light: '#fde047', mid: '#ca8a04', dark: '#713f12', hex: '#facc15' }
  ],

  destroy() {
    clearInterval(this._rollIv);
    clearTimeout(this._aiTimer);
    clearTimeout(this._netUnlockTimer);
    cancelAnimationFrame(this._raf);
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._onFsChange) { document.removeEventListener('fullscreenchange', this._onFsChange); this._onFsChange = null; }
    if (this._onOrient) { window.removeEventListener('orientationchange', this._onOrient); this._onOrient = null; }
    this.rolling = false;
    this.animating = false;
    this._waitingNet = false;
    this._fx = [];
  },

  playDiceAudio() {
    try {
      const ctx = this._audioCtx || (this._audioCtx = new (window.AudioContext || window.webkitAudioContext)());
      if (ctx.state === 'suspended') ctx.resume();
      [0, 70, 135, 205, 285, 375, 480, 610].forEach((ms, i, arr) => {
        setTimeout(() => {
          const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
          const isFinal = i === arr.length - 1;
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
      const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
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
    const old = document.getElementById('ular3dStyle');
    if (old) old.remove();
    const st = document.createElement('style');
    st.id = 'ular3dStyle';
    st.textContent = `
      .ular-fs-grid{width:100%;height:100%;display:grid;overflow:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);grid-template-columns:1fr;grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-areas:"topbar" "roster" "board" "dock"}
      .ular-topbar{grid-area:topbar;display:flex;align-items:center;justify-content:space-between;gap:5px;padding:5px 8px;background:rgba(8,14,34,.92);border-bottom:1px solid rgba(56,189,248,.22);z-index:10}
      .ular-tb-l,.ular-tb-r{display:flex;align-items:center;gap:4px;flex-shrink:0}
      .ular-tb-turn{flex:1;min-width:0;text-align:center;font-size:.74rem;font-weight:800;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px}
      .ular-rnd-pill{font-size:.66rem;font-weight:800;padding:3px 7px;border-radius:999px;background:rgba(30,58,138,.65);border:1px solid rgba(56,189,248,.4);color:#bae6fd;white-space:nowrap}
      .ular-roster-area{grid-area:roster;display:flex;align-items:center;gap:5px;padding:4px 8px;background:rgba(12,20,46,.82);border-bottom:1px solid rgba(148,163,184,.16);overflow-x:auto;scrollbar-width:none}
      .ular-roster-area::-webkit-scrollbar{display:none}
      .ular-rchip{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:3px 8px;border-radius:999px;background:rgba(15,23,42,.82);border:1.5px solid var(--border);font-size:.7rem;font-weight:700;white-space:nowrap;flex-shrink:0}
      .ular-rchip.active{box-shadow:0 0 12px rgba(251,191,36,.35);background:rgba(30,41,82,.95)}
      .ular-stage{grid-area:board;position:relative;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center}
      canvas#snakeCanvas{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:block;border-radius:14px;touch-action:none;background:transparent;box-shadow:0 22px 52px rgba(0,0,0,.85),0 0 0 1.5px rgba(251,191,36,.4)}
      .ular-dock{grid-area:dock;display:flex;align-items:center;justify-content:center;gap:12px;padding:6px 10px 46px;background:rgba(10,16,38,.92);border-top:1px solid rgba(148,163,184,.2)}
      .ular-dock-ctrl{display:flex;flex-direction:column;gap:5px;flex:1;max-width:340px;min-width:0}
      .ular-dock-btns{display:flex;gap:6px}
      .udice-stage{width:60px;height:60px;perspective:420px;position:relative;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer}
      .udice-shadow{position:absolute;bottom:2px;width:42px;height:11px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.62),rgba(0,0,0,0) 72%);pointer-events:none}
      .udice-stage.bouncing .udice-shadow{animation:ularShadowBounce .78s ease-out}
      .udice-bounce{width:46px;height:46px;transform-style:preserve-3d;position:relative}
      .udice-stage.bouncing .udice-bounce{animation:ularDiceBounce .78s cubic-bezier(.22,.9,.34,1)}
      .udice-cube3d{width:46px;height:46px;position:relative;transform-style:preserve-3d;transition:transform .78s cubic-bezier(.16,.84,.28,1)}
      .udice-face{position:absolute;inset:0;border-radius:9px;background:radial-gradient(circle at 30% 25%,#fff 0%,#f1f5f9 65%,#cbd5e1 100%);border:2px solid #cbd5e1;box-shadow:inset 0 2px 5px rgba(255,255,255,.95),inset 0 -3px 6px rgba(15,23,42,.22);display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:5px;gap:2px;backface-visibility:hidden}
      .udice-face.f1{transform:rotateY(0deg) translateZ(23px)}
      .udice-face.f2{transform:rotateY(90deg) translateZ(23px)}
      .udice-face.f3{transform:rotateX(-90deg) translateZ(23px)}
      .udice-face.f4{transform:rotateX(90deg) translateZ(23px)}
      .udice-face.f5{transform:rotateY(-90deg) translateZ(23px)}
      .udice-face.f6{transform:rotateY(180deg) translateZ(23px)}
      .udice-pip{width:8.5px;height:8.5px;border-radius:50%;margin:auto;opacity:0;background:radial-gradient(circle at 35% 35%,#334155,#020617);box-shadow:inset 0 2px 2px rgba(0,0,0,.65),0 1px 0 rgba(255,255,255,.75)}
      .udice-pip.on{opacity:1}
      .udice-pip.red{background:radial-gradient(circle at 35% 35%,#ff5a5a,#991b1b);width:9.5px;height:9.5px}
      @keyframes ularDiceBounce{0%{transform:translateY(0) scale(1)}22%{transform:translateY(-22px) scale(1.12)}48%{transform:translateY(3px) scale(.95)}68%{transform:translateY(-10px) scale(1.04)}100%{transform:translateY(0) scale(1)}}
      @keyframes ularShadowBounce{0%{transform:scale(1);opacity:.85}22%{transform:scale(.58);opacity:.38}48%{transform:scale(1.08);opacity:.9}68%{transform:scale(.76);opacity:.55}100%{transform:scale(1);opacity:.85}}
      @media (orientation:landscape) and (min-width:560px){
        .ular-fs-grid{grid-template-columns:minmax(0,1fr) clamp(220px,25vw,280px);grid-template-rows:auto auto minmax(0,1fr);grid-template-areas:"board topbar" "board dock" "board roster"}
        .ular-stage{padding:4px}
        .ular-topbar{border-left:1px solid var(--border);padding:8px;flex-wrap:wrap}
        .ular-tb-turn{width:100%;order:3;text-align:left;padding:4px 2px 0;font-size:.76rem}
        .ular-dock{flex-direction:column;gap:8px;padding:10px;border-top:none;border-left:1px solid var(--border);border-bottom:1px solid var(--border)}
        .ular-dock-ctrl{width:100%;max-width:none}
        .ular-roster-area{flex-direction:column;align-items:stretch;gap:6px;padding:10px 10px 56px;overflow-y:auto;overflow-x:hidden;border-bottom:none;border-left:1px solid var(--border)}
        .ular-rchip{border-radius:11px;padding:7px 10px;font-size:.75rem}
      }
    `;
    document.head.appendChild(st);
  },

  buildDice3DHtml() {
    const pipsMap = { 1:[4], 2:[0,8], 3:[0,4,8], 4:[0,2,6,8], 5:[0,2,4,6,8], 6:[0,2,3,5,6,8] };
    let faces = '';
    for (let f = 1; f <= 6; f++) {
      const on = pipsMap[f], isRed = f === 1 || f === 6;
      let dots = '';
      for (let i = 0; i < 9; i++) dots += `<span class="udice-pip ${on.includes(i) ? 'on' : ''} ${isRed ? 'red' : ''}"></span>`;
      faces += `<div class="udice-face f${f}">${dots}</div>`;
    }
    return `<div id="ularDiceStage" class="udice-stage" onclick="SnakeGame.roll(false)" title="Klik untuk kocok dadu 3D"><div class="udice-shadow"></div><div class="udice-bounce"><div id="ularDiceCube" class="udice-cube3d">${faces}</div></div></div>`;
  },

  spinDice3D(val, animate = true) {
    const faceTarget = { 1:{x:0,y:0}, 2:{x:0,y:-90}, 3:{x:90,y:0}, 4:{x:-90,y:0}, 5:{x:0,y:90}, 6:{x:0,y:180} }[val] || {x:0,y:0};
    const stage = document.getElementById('ularDiceStage'), cube = document.getElementById('ularDiceCube');
    if (!cube) return;
    if (!animate) {
      this._diceRot = { x: faceTarget.x - 14, y: faceTarget.y + 18, z: 0 };
      cube.style.transition = 'none';
      cube.style.transform = `rotateX(${this._diceRot.x}deg) rotateY(${this._diceRot.y}deg)`;
      return;
    }
    const cx = Math.round(this._diceRot.x / 360) * 360, cy = Math.round(this._diceRot.y / 360) * 360;
    const sx = (2 + Math.floor(Math.random() * 2)) * 360, sy = (2 + Math.floor(Math.random() * 2)) * 360;
    this._diceRot = { x: cx + sx + faceTarget.x - 10 + Math.round((Math.random() - 0.5) * 10), y: cy + sy + faceTarget.y + 12 + Math.round((Math.random() - 0.5) * 10), z: 0 };
    if (stage) { stage.classList.remove('bouncing'); void stage.offsetWidth; stage.classList.add('bouncing'); }
    cube.style.transition = 'transform .78s cubic-bezier(.16,.84,.28,1)';
    cube.style.transform = `rotateX(${this._diceRot.x}deg) rotateY(${this._diceRot.y}deg)`;
  },

  fitBoard() {
    const stage = document.getElementById('ularBoardStage'), cv = document.getElementById('snakeCanvas');
    if (!stage || !cv) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w <= 0 || h <= 0) return;
    const isLand = window.innerWidth > window.innerHeight && window.innerWidth >= 560;
    const size = Math.max(180, Math.floor(Math.min(w, h) - (isLand ? 8 : 4)));
    if (this._lastBoardPx === size) return;
    this._lastBoardPx = size;
    cv.style.width = size + 'px'; cv.style.height = size + 'px';
  },

  toggleFullscreen() {
    SFX.click();
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => UI.toast('Gunakan layar penuh browser.'));
    else document.exitFullscreen?.().catch(() => {});
  },

  boardMetrics(W) {
    const pad = Math.round(W * 0.042);
    const slabH = Math.round(W * 0.022);
    const padY = Math.round(W * 0.031);
    const inner = W - pad * 2;
    const cell = inner / 10;
    return { pad, padY, inner, cell, slabH };
  },

  cellXY(num, W) {
    const { pad, padY, cell } = this.boardMetrics(W);
    const n = Math.max(1, Math.min(100, Number(num) || 1));
    const idx = n - 1, row = Math.floor(idx / 10);
    const col = row % 2 === 0 ? (idx % 10) : (9 - (idx % 10));
    return [pad + col * cell + cell / 2, padY + (9 - row) * cell + cell / 2];
  },

  boardSize() { return document.getElementById('snakeCanvas')?.width || 900; },

  buildBoardCache(W) {
    const key = String(W);
    if (this._boardCache && this._boardCacheKey === key) return;
    const off = document.createElement('canvas');
    off.width = W; off.height = W;
    const ctx = off.getContext('2d');
    const { pad, padY, inner, cell, slabH } = this.boardMetrics(W);
    const faceH = W - slabH;

    // 1. Ketebalan 3D sisi bawah bingkai papan
    this.rRect(ctx, 0, faceH - 22, W, slabH + 22, 18);
    const slG = ctx.createLinearGradient(0, faceH - 4, 0, W);
    slG.addColorStop(0, '#5a1212'); slG.addColorStop(1, '#260606');
    ctx.fillStyle = slG; ctx.fill();

    // 2. Bingkai Merah Kayu Glossy 3D
    this.rRect(ctx, 0, 0, W, faceH, 18);
    const fg = ctx.createLinearGradient(0, 0, W, faceH);
    fg.addColorStop(0, '#dc2626'); fg.addColorStop(0.5, '#991b1b'); fg.addColorStop(1, '#450a0a');
    ctx.fillStyle = fg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 3;
    this.rRect(ctx, 2, 2, W - 4, faceH - 4, 17); ctx.stroke();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
    ctx.strokeRect(pad - 6, padY - 6, inner + 12, inner + 12);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(pad - 3, padY - 3, inner + 6, inner + 6);

    // 3. 100 Petak 3D Realistis
    for (let i = 1; i <= 100; i++) {
      const [cx, cy] = this.cellXY(i, W);
      const x = cx - cell / 2, y = cy - cell / 2;
      const idx = i - 1, row = Math.floor(idx / 10);
      const col = row % 2 === 0 ? (idx % 10) : (9 - (idx % 10));
      const isBlue = (row + col) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (i === 100) { g.addColorStop(0, '#fef9c3'); g.addColorStop(0.5, '#f59e0b'); g.addColorStop(1, '#b45309'); }
      else if (i === 1) { g.addColorStop(0, '#d1fae5'); g.addColorStop(1, '#34d399'); }
      else if (isBlue) { g.addColorStop(0, '#55a3ff'); g.addColorStop(1, '#1d4ed8'); }
      else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e2ebf6'); }
      ctx.fillStyle = g; ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.strokeStyle = isBlue ? 'rgba(15,23,42,0.24)' : 'rgba(30,58,138,0.18)'; ctx.lineWidth = 1;
      ctx.strokeRect(x, y, cell, cell);

      const art = this.TILE_ART[i];
      if (art) this.drawTileIllustration(ctx, art, cx, cy + cell * 0.08, cell * 0.34, isBlue);

      ctx.save();
      ctx.font = `900 ${Math.round(cell * 0.21)}px "Plus Jakarta Sans",sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = i === 100 ? '#451a03' : (i === 1 ? '#064e3b' : (isBlue ? 'rgba(255,255,255,0.95)' : '#1e3a8a'));
      if (isBlue && i !== 100 && i !== 1) { ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 2; }
      ctx.fillText(String(i), x + 5, y + 4);
      ctx.restore();
    }

    // Lipatan papan fisik + cahaya studio hangat
    const fold = ctx.createLinearGradient(W / 2 - 7, 0, W / 2 + 7, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0)'); fold.addColorStop(0.5, 'rgba(15,23,42,0.18)'); fold.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fold; ctx.fillRect(W / 2 - 7, padY, 14, inner);

    Object.entries(this.LADDERS).forEach(([a, b]) => this.draw3DLadder(ctx, +a, +b, W));
    Object.entries(this.SNAKES).forEach(([a, b], idx) => this.draw3DSnake(ctx, +a, +b, W, this.SNAKE_THEMES[idx % this.SNAKE_THEMES.length], idx));

    const sheen = ctx.createRadialGradient(pad + inner * 0.2, padY + inner * 0.15, 20, pad + inner * 0.5, padY + inner * 0.5, inner * 0.9);
    sheen.addColorStop(0, 'rgba(255,255,255,0.11)'); sheen.addColorStop(0.6, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = sheen; ctx.fillRect(pad, padY, inner, inner);

    this._boardCache = off; this._boardCacheKey = key;
  },

  drawConePawn3D(ctx, x, y, pal, R, opts = {}) {
    const lift = opts.lift || 0, sx = opts.scaleX || 1, sy = opts.scaleY || 1, hi = !!opts.hi, pulse = opts.pulse || 0;
    const H = R * 2.42;
    ctx.save(); ctx.translate(x, y);
    if (hi) {
      const rr = R * (1.28 + pulse * 0.2);
      ctx.beginPath(); ctx.ellipse(0, 2, rr, rr * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(253,224,71,${0.25 + pulse * 0.18})`; ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.8; ctx.stroke();
    }
    const shScale = Math.max(0.55, 1 - lift * 0.012);
    ctx.save(); ctx.translate(-R * 0.38 - lift * 0.22, R * 0.2); ctx.rotate(-0.18);
    const sg = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.4 * shScale);
    sg.addColorStop(0, `rgba(0,0,0,${Math.max(0.14, 0.42 - lift * 0.006)})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.35 * shScale, R * 0.54 * shScale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 2.5, R * 1.02 * shScale, R * 0.42 * shScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.18, 0.58 - lift * 0.012)})`; ctx.fill();

    ctx.translate(0, -lift); ctx.scale(sx, sy);
    const topR = R * 0.34;
    const bodyG = ctx.createLinearGradient(-R * 1.05, -H * 0.35, R * 0.95, 0);
    bodyG.addColorStop(0, pal.dark); bodyG.addColorStop(0.18, pal.mid); bodyG.addColorStop(0.4, pal.hi || pal.light);
    bodyG.addColorStop(0.65, pal.hex); bodyG.addColorStop(0.92, pal.dark); bodyG.addColorStop(1, pal.light);

    ctx.beginPath();
    ctx.moveTo(-R, -1);
    ctx.bezierCurveTo(-R * 0.9, -H * 0.28, -R * 0.52, -H * 0.58, -topR, -H + topR * 0.95);
    ctx.bezierCurveTo(-topR * 0.85, -H - topR * 0.25, topR * 0.85, -H - topR * 0.25, topR, -H + topR * 0.95);
    ctx.bezierCurveTo(R * 0.52, -H * 0.58, R * 0.9, -H * 0.28, R, -1);
    ctx.ellipse(0, -1, R, R * 0.4, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = bodyG; ctx.fill();
    ctx.strokeStyle = hi ? '#fef08a' : 'rgba(15,23,42,0.62)'; ctx.lineWidth = hi ? 2.4 : 1.5; ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-topR * 0.28, -H + topR * 0.52, topR * 0.32, topR * 0.2, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fill();
    ctx.restore();
  },

  init(opts = {}) {
    this.destroy();
    this.injectDiceStyles();
    this.online = !!opts.online;
    this._lastBoardPx = 0; this._boardCache = null; this._boardCacheKey = '';
    const n = opts.maxPlayers || 4;
    this.players = Array.from({ length: n }, (_, i) => ({
      name: this.online ? (State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`)) : (i === 0 ? (State.user?.nickname || 'Kamu') : `AI ${i}`),
      pos: 1, color: this.PAWNS[i].hex, palIdx: i, isAI: !this.online && i > 0, reroll: 2
    }));
    this.turn = State.roundNumber > 1 ? (State.lastWinnerIdx % n) : 0;
    this.turnSeq = 1; this.dice = 1; this.rolling = false; this.animating = false; this.over = false; this._waitingNet = false;
    this._lastRoll = null; this._lastRollId = 0; this._lastMove = null; this._lastMoveId = 0;
    this._fx = [];
    this._pawnState = this.players.map(() => ({ lift: 0, sx: 1, sy: 1 }));

    document.getElementById('gameWorkspace').innerHTML = `
      <div class="ular-fs-grid">
        <div class="ular-topbar">
          <div class="ular-tb-l">
            <button type="button" class="btn3d dark sm" style="padding:5px 9px;font-size:.72rem" onclick="App.exitToLobby()">⬅ Lobby</button>
            <span id="ularRoundBadge" class="ular-rnd-pill">Ronde ${State.roundNumber}</span>
          </div>
          <div id="ularTopTurnTxt" class="ular-tb-turn">Giliran...</div>
          <div class="ular-tb-r">
            <button type="button" id="ularBtnSync" class="btn3d dark sm" style="display:none;padding:5px 7px;font-size:.7rem" onclick="Net.forceResync()">🟢</button>
            <button type="button" id="ularBtnInvite" class="btn3d emerald sm" style="display:none;padding:5px 7px;font-size:.7rem" onclick="UI.openOnlineHub()">🤝</button>
            <button type="button" id="ularBtnShare" class="btn3d purple sm" style="display:none;padding:5px 7px;font-size:.7rem" onclick="Net.copyRoomCode()">📋</button>
            <button type="button" id="ularFsBtn" class="btn3d primary sm" style="padding:5px 8px;font-size:.7rem" onclick="SnakeGame.toggleFullscreen()">⛶</button>
          </div>
        </div>
        <div id="snakeRoster" class="ular-roster-area"></div>
        <div class="ular-stage" id="ularBoardStage">
          <canvas id="snakeCanvas" width="900" height="900"></canvas>
        </div>
        <div class="ular-dock">
          ${this.buildDice3DHtml()}
          <div class="ular-dock-ctrl">
            <div class="ular-dock-btns">
              <button id="snakeRollBtn" class="btn3d gold" style="flex:1.4;padding:9px 12px;font-size:.82rem" onclick="SnakeGame.roll(false)">🎲 Kocok Dadu</button>
              <button id="snakeRerollBtn" class="btn3d purple sm" style="flex:1;padding:8px 8px;font-size:.74rem" onclick="SnakeGame.roll(true)">⚡ Taktik (<span id="snakeReCnt">2</span>)</button>
            </div>
            <div id="ularHintTxt" class="small-muted" style="font-size:.7rem">Dadu 6 = bonus kocok lagi! Capai Petak 100 🏆</div>
          </div>
        </div>
      </div>`;

    this._onFsChange = () => {
      const b = document.getElementById('ularFsBtn');
      if (b) b.textContent = document.fullscreenElement ? '🗗' : '⛶';
      this._lastBoardPx = 0; setTimeout(() => this.fitBoard(), 60);
    };
    document.addEventListener('fullscreenchange', this._onFsChange);
    this._onOrient = () => { this._lastBoardPx = 0; setTimeout(() => this.fitBoard(), 120); };
    window.addEventListener('orientationchange', this._onOrient);
    const stageEl = document.getElementById('ularBoardStage');
    if (window.ResizeObserver && stageEl) { this._ro = new ResizeObserver(() => this.fitBoard()); this._ro.observe(stageEl); }

    const W = 900;
    this._visXY = this.players.map(p => this.cellXY(p.pos, W));
    this.buildBoardCache(W);
    this.spinDice3D(1, false);
    this.fitBoard();
    requestAnimationFrame(() => this.fitBoard());
    this.draw();
    this.updateHud();

    if (!this.online && this.players[this.turn]?.isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.execRoll(false); }, 1100);
    }
  },

  setWaitNetLock(ms = 4500) {
    this._waitingNet = true; this.updateHud();
    clearTimeout(this._netUnlockTimer);
    this._netUnlockTimer = setTimeout(() => {
      if (this._waitingNet) { this._waitingNet = false; this.updateHud(); if (State.roomCode) Net.forceResync(true); }
    }, ms);
  },

  roll(tactical) {
    if (this.rolling || this.animating || this.over || this._waitingNet) return;
    const p = this.players[this.turn];
    if (!this.online && p.isAI) return;
    if (this.online && State.roomPlayers.length < 2) return UI.toast('⏳ Menunggu teman masuk Room...');
    if (this.online && this.turn !== State.seatIndex) return UI.toast('Tunggu giliranmu!');
    if (tactical && p.reroll <= 0) return UI.toast('Kesempatan Dadu Taktik habis!');
    if (this.online && !State.isHost) {
      this.setWaitNetLock(4500);
      Net.broadcast({ type: 'ACTION', payload: { tactical: !!tactical, seat: State.seatIndex, turnSeq: this.turnSeq } });
      return;
    }
    this.execRoll(!!tactical);
  },

  handleRemoteAction(p) {
    if (!p || this.rolling || this.animating || this.over) return;
    if (typeof p.seat === 'number' && p.seat !== this.turn) return;
    if (typeof p.turnSeq === 'number' && p.turnSeq !== this.turnSeq) return;
    this.execRoll(!!p.tactical);
  },

  execRoll(tactical) {
    if (this.rolling || this.animating || this.over) return;
    this.rolling = true;
    this.turnSeq++;
    const p = this.players[this.turn];
    let val = 1 + Math.floor(Math.random() * 6);
    if (tactical && p.reroll > 0) {
      p.reroll--;
      const alt = 1 + Math.floor(Math.random() * 6);
      const score = v => { const t = p.pos + v; return this.LADDERS[t] ? 100 : (this.SNAKES[t] ? -50 : v); };
      val = score(alt) > score(val) ? alt : val;
    }
    this.dice = val;
    this._lastRollId++;
    this._lastRoll = { id: this._lastRollId, pi: this.turn, val };
    this.syncIfHost();
    this.playDiceAudio();
    this.spinDice3D(val, true);
    this.updateHud();

    clearTimeout(this._aiTimer);
    this._aiTimer = setTimeout(() => {
      this.rolling = false;
      if (!this.over) this.movePlayer(val);
    }, 820);
  },

  buildWaypoints(startPos, val, W) {
    const waypoints = [{ xy: this.cellXY(startPos, W) }];
    let cur = startPos, dir = 1;
    for (let s = 0; s < val; s++) {
      if (cur === 100) dir = -1;
      cur += dir;
      waypoints.push({ xy: this.cellXY(cur, W), hop: true, dur: 220, sfx: 'move' });
    }
    let finalPos = cur, special = '';
    if (this.LADDERS[cur]) {
      finalPos = this.LADDERS[cur]; special = 'ladder';
      waypoints.push({ xy: this.cellXY(finalPos, W), hop: false, dur: 650, sfx: 'ladder' });
    } else if (this.SNAKES[cur]) {
      finalPos = this.SNAKES[cur]; special = 'snake';
      const sIdx = Math.max(0, Object.keys(this.SNAKES).indexOf(String(cur)));
      for (let k = 1; k <= 8; k++) {
        waypoints.push({ xy: this.snakePoint(cur, finalPos, k / 8, W, sIdx), hop: false, dur: 95, sfx: k === 1 ? 'snake' : '' });
      }
    }
    return { waypoints, finalPos, midPos: cur, special };
  },

  animatePath(pIdx, waypoints, onDone) {
    cancelAnimationFrame(this._raf);
    const W = this.boardSize();
    if (!Array.isArray(waypoints) || waypoints.length < 2) {
      this.animating = false; this.draw(); onDone?.(); return;
    }
    this.animating = true;
    let seg = 0, segStart = performance.now();
    const pColor = this.players[pIdx]?.color || '#38bdf8';
    const run = (now) => {
      if (seg >= waypoints.length - 1) {
        const last = waypoints[waypoints.length - 1];
        this._visXY[pIdx] = (last && Array.isArray(last.xy)) ? last.xy.slice() : this.cellXY(this.players[pIdx]?.pos || 1, W);
        this._pawnState[pIdx] = { lift: 0, sx: 1, sy: 1 };
        this._fx = this._fx.filter(f => (now - f.start) < f.dur);
        if (this._fx.length > 0) { this.draw(); this._raf = requestAnimationFrame(run); return; }
        this.animating = false; this.draw(); onDone?.(); return;
      }
      const p0 = waypoints[seg], p1 = waypoints[seg + 1];
      const dur = p1.dur || 220;
      const t = Math.min(1, (now - segStart) / dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const lift = p1.hop ? Math.sin(t * Math.PI) * 24 : 0;
      let sx = 1, sy = 1;
      if (p1.hop) {
        if (t > 0.82) { const k = (t - 0.82) / 0.18; sx = 1 + 0.16 * Math.sin(k * Math.PI); sy = 1 - 0.14 * Math.sin(k * Math.PI); }
        else { sx = 0.94; sy = 1.08; }
      }
      this._visXY[pIdx] = [p0.xy[0] + (p1.xy[0] - p0.xy[0]) * ease, p0.xy[1] + (p1.xy[1] - p0.xy[1]) * ease];
      this._pawnState[pIdx] = { lift, sx, sy };
      if (t >= 1) {
        this._fx.push({ x: p1.xy[0], y: p1.xy[1], color: p1.sfx === 'snake' ? '#fb7185' : (p1.sfx === 'ladder' ? '#fde047' : pColor), maxR: p1.hop ? 24 : 38, start: now, dur: 300 });
        if (p1.sfx === 'move') this.playPawnTap(0.95 + seg * 0.05);
        else if (p1.sfx === 'ladder') SFX.capture();
        else if (p1.sfx === 'snake') SFX.err();
        seg++; segStart = now;
      }
      this._fx = this._fx.filter(f => (now - f.start) < f.dur);
      this.draw();
      this._raf = requestAnimationFrame(run);
    };
    this._raf = requestAnimationFrame(run);
  },

  movePlayer(val) {
    const pIdx = this.turn, p = this.players[pIdx], W = this.boardSize();
    const startPos = p.pos;
    const { waypoints, finalPos, midPos, special } = this.buildWaypoints(startPos, val, W);
    const specialMsg = special === 'ladder' ? `🪜 ${p.name} naik tangga ${midPos} → ${finalPos}!` : (special === 'snake' ? `🐍 ${p.name} meluncur ular ${midPos} → ${finalPos}!` : '');
    this._lastMoveId++;
    this._lastMove = { id: this._lastMoveId, pi: pIdx, fromPos: startPos, val, toPos: finalPos };
    p.pos = finalPos;
    this.animatePath(pIdx, waypoints, () => {
      if (specialMsg) UI.toast(specialMsg);
      if (p.pos === 100) {
        this.over = true; this.turnSeq++; this.draw(); this.updateHud(); this.syncIfHost();
        const sorted = this.players.map((pl, idx) => ({ seat: idx, name: pl.name, pos: pl.pos }))
          .sort((a, b) => (b.pos - a.pos) || (a.seat === this.turn ? -1 : 1));
        const rankings = sorted.map((x, i) => ({ seat: x.seat, name: x.name, rank: i + 1, detail: x.pos === 100 ? 'Mencapai Petak 100 🏆' : `Petak ${x.pos}` }));
        App.declareWinner('ular', this.turn, `🏆 ${p.name} Menang Ular Tangga 3D!`, false, rankings);
        return;
      }
      if (val !== 6) this.turn = (this.turn + 1) % this.players.length;
      else UI.toast(`🎲 ${p.name} dapat 6! Bonus kocok lagi!`);
      this.turnSeq++;
      this.draw(); this.updateHud(); this.syncIfHost();
      if (!this.over && !this.online && this.players[this.turn].isAI) {
        this._aiTimer = setTimeout(() => {
          if (this.over) return;
          const ai = this.players[this.turn];
          this.execRoll((State.aiLevel === 'sulit' || State.aiLevel === 'extrim') && ai.reroll > 0 && Math.random() < 0.45);
        }, 1050);
      }
    });
  },

  updateHud() {
    const cur = this.players[this.turn];
    const inRoom = Boolean(this.online && State.roomCode);
    const rnd = document.getElementById('ularRoundBadge'); if (rnd) rnd.textContent = `Ronde ${State.roundNumber}`;
    const bSync = document.getElementById('ularBtnSync');
    if (bSync) { bSync.style.display = inRoom ? 'inline-flex' : 'none'; const q = window.Net?.netQuality || 'good'; bSync.textContent = q === 'good' ? '🟢' : (q === 'slow' ? '🟡' : '🔴'); }
    const bInv = document.getElementById('ularBtnInvite'); if (bInv) bInv.style.display = (inRoom && State.isHost) ? 'inline-flex' : 'none';
    const bShr = document.getElementById('ularBtnShare'); if (bShr) bShr.style.display = inRoom ? 'inline-flex' : 'none';

    if (cur) {
      const h = `<span style="color:${cur.color}">●</span> Giliran: ${cur.name}`;
      const t1 = document.getElementById('ularTopTurnTxt'); if (t1) t1.innerHTML = h;
      const t2 = document.getElementById('arenaTurnInfo'); if (t2) t2.innerHTML = h;
    }
    const myIdx = this.online ? State.seatIndex : 0;
    const isMyTurn = !this.over && (this.online ? this.turn === myIdx : !cur?.isAI);
    const myReroll = this.players[myIdx]?.reroll || 0;
    const rc = document.getElementById('snakeReCnt'); if (rc) rc.textContent = myReroll;
    const rb = document.getElementById('snakeRollBtn');
    const tb = document.getElementById('snakeRerollBtn');
    if (rb) {
      rb.disabled = !isMyTurn || this.rolling || this.animating || this._waitingNet;
      rb.textContent = this._waitingNet ? '⏳ Mengirim...' : (this.rolling ? '🎲 Mengocok...' : '🎲 Kocok Dadu');
    }
    if (tb) tb.disabled = !isMyTurn || this.rolling || this.animating || this._waitingNet || myReroll <= 0;
    const roster = document.getElementById('snakeRoster');
    if (roster) {
      roster.innerHTML = this.players.map((p, i) => `
        <div class="ular-rchip ${i === this.turn ? 'active' : ''}" style="border-color:${i === this.turn ? p.color : 'var(--border)'}">
          <span><b style="color:${p.color}">●</b> ${p.name}${i === myIdx ? ' (Kamu)' : ''}</span>
          <strong style="color:#fde047">#${p.pos}</strong>
        </div>`).join('');
    }
  },

  draw() {
    this.fitBoard();
    const cv = document.getElementById('snakeCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);

    const now = performance.now();
    for (const fx of this._fx) {
      const t = Math.min(1, (now - fx.start) / fx.dur);
      ctx.save(); ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.ellipse(fx.x, fx.y + 2, 8 + t * fx.maxR, (8 + t * fx.maxR) * 0.55, 0, 0, Math.PI * 2);
      ctx.strokeStyle = fx.color; ctx.lineWidth = 4 * (1 - t); ctx.stroke(); ctx.restore();
    }

    const items = this.players.map((p, idx) => {
      const raw = this._visXY[idx];
      const xy = (Array.isArray(raw) && Number.isFinite(raw[0])) ? raw : this.cellXY(p.pos, W);
      const ox = (idx % 2 === 0 ? -12 : 12) * (W / 900);
      const oy = (idx < 2 ? -9 : 11) * (W / 900);
      const ps = this._pawnState[idx] || { lift: 0, sx: 1, sy: 1 };
      return { p, idx, x: xy[0] + ox, y: xy[1] + oy, lift: ps.lift, sx: ps.sx, sy: ps.sy };
    }).sort((a, b) => a.y - b.y);

    const baseRad = W * 0.0175;
    const pulse = (Math.sin(now / 180) + 1) * 0.5;
    for (const it of items) {
      const pal = this.PAWNS[(it.p.palIdx ?? it.idx) % this.PAWNS.length] || this.PAWNS[0];
      const isTurn = it.idx === this.turn && !this.over;
      this.drawConePawn3D(ctx, it.x, it.y, pal, baseRad * (isTurn ? 1.08 : 1), {
        lift: it.lift, scaleX: it.sx, scaleY: it.sy, hi: isTurn, pulse
      });
    }
  },

  snapshot() {
    return { players: this.players, turn: this.turn, turnSeq: this.turnSeq, dice: this.dice, rolling: this.rolling, over: this.over, lastRoll: this._lastRoll, lastMove: this._lastMove };
  },

  applySnapshot(s) {
    if (!s) return;
    this._waitingNet = false; clearTimeout(this._netUnlockTimer);
    const W = this.boardSize();
    const isFreshRoll = s.lastRoll && s.lastRoll.id && s.lastRoll.id !== this._lastRollId;
    const isFreshMove = s.lastMove && s.lastMove.id && s.lastMove.id !== this._lastMoveId;
    this.turn = s.turn; this.turnSeq = Number(s.turnSeq || this.turnSeq);
    this.dice = s.dice || 1; this.rolling = !!s.rolling; this.over = !!s.over;

    if (isFreshRoll) {
      this._lastRollId = s.lastRoll.id; this._lastRoll = s.lastRoll;
      this.playDiceAudio(); this.spinDice3D(s.lastRoll.val || this.dice, true);
    } else if (!this.rolling) {
      this.spinDice3D(this.dice, false);
    }

    if (isFreshMove && this.players.length === (s.players || []).length) {
      this._lastMoveId = s.lastMove.id; this._lastMove = s.lastMove;
      const m = s.lastMove, finalPlayers = s.players;
      const { waypoints } = this.buildWaypoints(m.fromPos, m.val, W);
      this.animatePath(m.pi, waypoints, () => {
        this.players = finalPlayers;
        this._visXY = this.players.map(p => this.cellXY(p.pos, W));
        this.draw(); this.updateHud();
      });
      return;
    }

    cancelAnimationFrame(this._raf);
    this.animating = false; this.players = s.players;
    this._visXY = this.players.map(p => this.cellXY(p.pos, W));
    this._pawnState = this.players.map(() => ({ lift: 0, sx: 1, sy: 1 }));
    this.draw(); this.updateHud();
  }
});
/* QP_UPGRADE_V2_END */

/* QP_TURBO_V4_START */
Object.assign(SnakeGame, {
  _queuedRemoteAct: null,
  _pendingSnap: null,

  _injectLiveUlarCss() {
    const old = document.getElementById('ularTurboCss');
    if (old) old.remove();
    const st = document.createElement('style');
    st.id = 'ularTurboCss';
    st.textContent = `
      .udice-cube3d{transition:transform .86s cubic-bezier(.15,.82,.25,1)!important}
      .udice-stage.bouncing .udice-bounce{animation-duration:.86s!important}
      .udice-stage.bouncing .udice-shadow{animation-duration:.86s!important}
    `;
    document.head.appendChild(st);
  },

  _origInitUlarLive: SnakeGame._origInitUlarTurbo || SnakeGame.init,
  init(opts = {}) {
    this._queuedRemoteAct = null;
    this._pendingSnap = null;
    this._injectLiveUlarCss();
    return this._origInitUlarLive.call(this, opts);
  },

  spinDice3D(val, animate = true) {
    const faceTarget = { 1:{x:0,y:0}, 2:{x:0,y:-90}, 3:{x:90,y:0}, 4:{x:-90,y:0}, 5:{x:0,y:90}, 6:{x:0,y:180} }[val] || {x:0,y:0};
    const stage = document.getElementById('ularDiceStage'), cube = document.getElementById('ularDiceCube');
    if (!cube) return;
    if (!animate) {
      this._diceRot = { x: faceTarget.x - 14, y: faceTarget.y + 18, z: 0 };
      cube.style.transition = 'none';
      cube.style.transform = `rotateX(${this._diceRot.x}deg) rotateY(${this._diceRot.y}deg)`;
      return;
    }
    const cx = Math.round(this._diceRot.x / 360) * 360, cy = Math.round(this._diceRot.y / 360) * 360;
    const sx = (2 + Math.floor(Math.random() * 2)) * 360, sy = (2 + Math.floor(Math.random() * 2)) * 360;
    this._diceRot = {
      x: cx + sx + faceTarget.x - 10 + Math.round((Math.random() - 0.5) * 10),
      y: cy + sy + faceTarget.y + 12 + Math.round((Math.random() - 0.5) * 10),
      z: 0
    };
    if (stage) { stage.classList.remove('bouncing'); void stage.offsetWidth; stage.classList.add('bouncing'); }
    cube.style.transition = 'transform .86s cubic-bezier(.15,.82,.25,1)';
    cube.style.transform = `rotateX(${this._diceRot.x}deg) rotateY(${this._diceRot.y}deg)`;
  },

  handleRemoteAction(p) {
    if (!p || this.over) return;
    if (this.rolling || this.animating) { this._queuedRemoteAct = p; return; }
    if (typeof p.seat === 'number' && p.seat !== this.turn) return;
    if (typeof p.turnSeq === 'number' && p.turnSeq !== this.turnSeq) return;
    this.execRoll(!!p.tactical);
  },

  execRoll(tactical) {
    if (this.rolling || this.animating || this.over) return;
    this.rolling = true;
    this.turnSeq++;
    const p = this.players[this.turn];
    let val = 1 + Math.floor(Math.random() * 6);
    if (tactical && p.reroll > 0) {
      p.reroll--;
      const alt = 1 + Math.floor(Math.random() * 6);
      const score = v => { const t = p.pos + v; return this.LADDERS[t] ? 100 : (this.SNAKES[t] ? -50 : v); };
      val = score(alt) > score(val) ? alt : val;
    }
    this.dice = val;
    this._lastRollId++;
    this._lastRoll = { id: this._lastRollId, pi: this.turn, val };
    // Broadcast langsung agar dadu 3D berputar LIVE bersamaan di semua HP
    this.syncIfHost();
    this.playDiceAudio();
    this.spinDice3D(val, true);
    this.updateHud();

    clearTimeout(this._aiTimer);
    this._aiTimer = setTimeout(() => {
      this.rolling = false;
      if (!this.over) this.movePlayer(val);
    }, 920);
  },

  buildWaypoints(startPos, val, W) {
    const waypoints = [{ xy: this.cellXY(startPos, W) }];
    let cur = startPos, dir = 1;
    for (let s = 0; s < val; s++) {
      if (cur === 100) dir = -1;
      cur += dir;
      // Lompatan petak demi petak natural & jelas (235ms/petak)
      waypoints.push({ xy: this.cellXY(cur, W), hop: true, dur: 235, sfx: 'move' });
    }
    let finalPos = cur, special = '';
    if (this.LADDERS[cur]) {
      finalPos = this.LADDERS[cur]; special = 'ladder';
      waypoints.push({ xy: this.cellXY(finalPos, W), hop: false, dur: 700, sfx: 'ladder' });
    } else if (this.SNAKES[cur]) {
      finalPos = this.SNAKES[cur]; special = 'snake';
      const sIdx = Math.max(0, Object.keys(this.SNAKES).indexOf(String(cur)));
      for (let k = 1; k <= 8; k++) {
        waypoints.push({ xy: this.snakePoint(cur, finalPos, k / 8, W, sIdx), hop: false, dur: 98, sfx: k === 1 ? 'snake' : '' });
      }
    }
    return { waypoints, finalPos, midPos: cur, special };
  },

  animatePath(pIdx, waypoints, onDone) {
    cancelAnimationFrame(this._raf);
    const W = this.boardSize();
    if (!Array.isArray(waypoints) || waypoints.length < 2) { this.animating = false; this.draw(); onDone?.(); return; }
    this.animating = true;
    let seg = 0, segStart = performance.now();
    const pColor = this.players[pIdx]?.color || '#38bdf8';
    const run = (now) => {
      if (seg >= waypoints.length - 1) {
        const last = waypoints[waypoints.length - 1];
        this._visXY[pIdx] = (last && Array.isArray(last.xy)) ? last.xy.slice() : this.cellXY(this.players[pIdx]?.pos || 1, W);
        this._pawnState[pIdx] = { lift: 0, sx: 1, sy: 1 };
        this._fx = [];
        this.animating = false;
        if (onDone) onDone();
        this.draw();
        if (this._pendingSnap) { const ns = this._pendingSnap; this._pendingSnap = null; this.applySnapshot(ns); }
        if (this._queuedRemoteAct && State.isHost) { const qa = this._queuedRemoteAct; this._queuedRemoteAct = null; this.handleRemoteAction(qa); }
        return;
      }
      const p0 = waypoints[seg], p1 = waypoints[seg + 1], dur = p1.dur || 235;
      const t = Math.min(1, (now - segStart) / dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const lift = p1.hop ? Math.sin(t * Math.PI) * 24 : 0;
      let sx = 1, sy = 1;
      if (p1.hop) {
        if (t > 0.82) { const k = (t - 0.82) / 0.18; sx = 1 + 0.16 * Math.sin(k * Math.PI); sy = 1 - 0.14 * Math.sin(k * Math.PI); }
        else { sx = 0.94; sy = 1.08; }
      }
      this._visXY[pIdx] = [p0.xy[0] + (p1.xy[0] - p0.xy[0]) * ease, p0.xy[1] + (p1.xy[1] - p0.xy[1]) * ease];
      this._pawnState[pIdx] = { lift, sx, sy };
      if (t >= 1) {
        this._fx.push({ x: p1.xy[0], y: p1.xy[1], color: p1.sfx === 'snake' ? '#fb7185' : (p1.sfx === 'ladder' ? '#fde047' : pColor), maxR: p1.hop ? 24 : 38, start: now, dur: 260 });
        if (p1.sfx === 'move') this.playPawnTap(0.95 + seg * 0.05);
        else if (p1.sfx === 'ladder') SFX.capture();
        else if (p1.sfx === 'snake') SFX.err();
        seg++; segStart = now;
      }
      this._fx = this._fx.filter(f => (now - f.start) < f.dur);
      this.draw();
      this._raf = requestAnimationFrame(run);
    };
    this._raf = requestAnimationFrame(run);
  },

  movePlayer(val) {
    const pIdx = this.turn, p = this.players[pIdx], W = this.boardSize();
    const startPos = p.pos;
    const { waypoints, finalPos, midPos, special } = this.buildWaypoints(startPos, val, W);
    const specialMsg = special === 'ladder' ? `🪜 ${p.name} naik tangga ${midPos} → ${finalPos}!` : (special === 'snake' ? `🐍 ${p.name} meluncur ular ${midPos} → ${finalPos}!` : '');
    const isWin = finalPos === 100;
    const nextTurn = (val === 6 || isWin) ? pIdx : ((pIdx + 1) % this.players.length);

    this.turnSeq++;
    this._lastMoveId++;
    this._lastMove = { id: this._lastMoveId, pi: pIdx, fromPos: startPos, val, toPos: finalPos };
    p.pos = finalPos;

    // Kirim segera lewat P2P agar pion melompat LIVE bersamaan di layar Host & teman
    if (this.online && State.isHost && !isWin) {
      Net.broadcast({
        type: 'STATE',
        payload: {
          players: this.players, turn: nextTurn, turnSeq: this.turnSeq,
          dice: this.dice, rolling: false, over: false,
          lastRoll: this._lastRoll, lastMove: this._lastMove
        }
      });
    }

    this.animatePath(pIdx, waypoints, () => {
      if (specialMsg) UI.toast(specialMsg);
      if (isWin) {
        this.over = true; this.turnSeq++; this.draw(); this.updateHud(); this.syncIfHost();
        const sorted = this.players.map((pl, idx) => ({ seat: idx, name: pl.name, pos: pl.pos }))
          .sort((a, b) => (b.pos - a.pos) || (a.seat === pIdx ? -1 : 1));
        const rankings = sorted.map((x, i) => ({ seat: x.seat, name: x.name, rank: i + 1, detail: x.pos === 100 ? 'Mencapai Petak 100 🏆' : `Petak ${x.pos}` }));
        App.declareWinner('ular', pIdx, `🏆 ${p.name} Menang Ular Tangga 3D!`, false, rankings);
        return;
      }
      if (val === 6) UI.toast(`🎲 ${p.name} dapat 6! Bonus kocok lagi!`);
      this.turn = nextTurn;
      this.updateHud();
      if (!this.over && !this.online && this.players[this.turn].isAI) {
        this._aiTimer = setTimeout(() => {
          if (this.over) return;
          const ai = this.players[this.turn];
          this.execRoll((State.aiLevel === 'sulit' || State.aiLevel === 'extrim') && ai.reroll > 0 && Math.random() < 0.45);
        }, 820);
      }
    });
  },

  draw() {
    const cv = document.getElementById('snakeCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);

    const now = performance.now();
    for (const fx of this._fx) {
      const t = Math.min(1, (now - fx.start) / fx.dur);
      ctx.save(); ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.ellipse(fx.x, fx.y + 2, 8 + t * fx.maxR, (8 + t * fx.maxR) * 0.55, 0, 0, Math.PI * 2);
      ctx.strokeStyle = fx.color; ctx.lineWidth = 4 * (1 - t); ctx.stroke(); ctx.restore();
    }

    const items = this.players.map((p, idx) => {
      const raw = this._visXY[idx];
      const xy = (Array.isArray(raw) && Number.isFinite(raw[0])) ? raw : this.cellXY(p.pos, W);
      const ox = (idx % 2 === 0 ? -12 : 12) * (W / 900);
      const oy = (idx < 2 ? -9 : 11) * (W / 900);
      const ps = this._pawnState[idx] || { lift: 0, sx: 1, sy: 1 };
      return { p, idx, x: xy[0] + ox, y: xy[1] + oy, lift: ps.lift, sx: ps.sx, sy: ps.sy };
    }).sort((a, b) => a.y - b.y);

    const baseRad = W * 0.0175;
    const pulse = (Math.sin(now / 180) + 1) * 0.5;
    for (const it of items) {
      const pal = this.PAWNS[(it.p.palIdx ?? it.idx) % this.PAWNS.length] || this.PAWNS[0];
      const isTurn = it.idx === this.turn && !this.over;
      this.drawConePawn3D(ctx, it.x, it.y, pal, baseRad * (isTurn ? 1.08 : 1), {
        lift: it.lift, scaleX: it.sx, scaleY: it.sy, hi: isTurn, pulse
      });
    }
  },

  applySnapshot(s) {
    if (!s) return;
    this._waitingNet = false; clearTimeout(this._netUnlockTimer);
    if (this.animating) { this._pendingSnap = s; return; }
    const W = this.boardSize();
    const isFreshRoll = s.lastRoll && s.lastRoll.id && s.lastRoll.id !== this._lastRollId;
    const isFreshMove = s.lastMove && s.lastMove.id && s.lastMove.id !== this._lastMoveId;
    this.turnSeq = Number(s.turnSeq || this.turnSeq);
    this.dice = s.dice || 1; this.rolling = !!s.rolling;

    if (isFreshRoll) {
      this._lastRollId = s.lastRoll.id; this._lastRoll = s.lastRoll;
      this.playDiceAudio(); this.spinDice3D(s.lastRoll.val || this.dice, true);
    } else if (!this.rolling) {
      this.spinDice3D(this.dice, false);
    }

    if (isFreshMove && this.players.length === (s.players || []).length) {
      this._lastMoveId = s.lastMove.id; this._lastMove = s.lastMove;
      const m = s.lastMove, finalPlayers = s.players, finalTurn = s.turn, finalOver = !!s.over;
      if (this.players[m.pi]?.pos !== m.toPos) {
        const { waypoints } = this.buildWaypoints(m.fromPos, m.val, W);
        this.turn = m.pi;
        this.over = false;
        this.updateHud();
        this.animatePath(m.pi, waypoints, () => {
          this.players = finalPlayers;
          this.turn = finalTurn;
          this.over = finalOver;
          this._visXY = this.players.map(p => this.cellXY(p.pos, W));
          this.updateHud();
        });
        return;
      }
    }

    cancelAnimationFrame(this._raf);
    this.animating = false; this.players = s.players;
    this.turn = s.turn; this.over = !!s.over;
    this._visXY = this.players.map(p => this.cellXY(p.pos, W));
    this._pawnState = this.players.map(() => ({ lift: 0, sx: 1, sy: 1 }));
    this.draw(); this.updateHud();
  }
});
/* QP_TURBO_V4_END */

window.SnakeGame = SnakeGame;
if (window.GameModules) GameModules.register('ular', SnakeGame);
