/* =========================================================
   MODUL GAME 3: LUDO DUAL-BOARD 3D
   - 2–4 Pemain: Papan Klasik 4 Warna (Merah, Biru, Kuning, Hijau)
   - 5–6 Pemain: Papan Pizza 6 Sudut (Hexa Star 6 Warna)
   ========================================================= */
const LudoGame = {
  title: 'LUDO ARENA 3D',
  boardType: 'classic4', // 'classic4' (2-4 org) | 'pizza6' (5-6 org)
  numArms: 4,
  trackLen: 52,
  homeEntryStep: 50,
  finishStep: 56,
  safeGlobals: [],
  players: [],
  turn: 0,
  dice: 0,
  rolling: false,
  animating: false,
  awaitingMove: false,
  over: false,
  online: false,
  _rollIv: null,
  _aiTimer: null,
  _raf: null,
  _boardCache: null,
  _boardCacheType: '',
  _animState: null,

  // Palet 4 Warna Klasik (Merah TL, Biru TR, Kuning BR, Hijau BL)
  PAL_4: [
    { name: 'Merah',  hex: '#ef4444', light: '#fecaca', mid: '#dc2626', dark: '#991b1b', angle: Math.PI },
    { name: 'Biru',   hex: '#0284c7', light: '#bae6fd', mid: '#0284c7', dark: '#0c4a6e', angle: -Math.PI / 2 },
    { name: 'Kuning', hex: '#eab308', light: '#fef08a', mid: '#eab308', dark: '#854d0e', angle: 0 },
    { name: 'Hijau',  hex: '#16a34a', light: '#bbf7d0', mid: '#16a34a', dark: '#14532d', angle: Math.PI / 2 }
  ],

  // Palet 6 Warna Pizza (mengikuti layout 6 sudut)
  PAL_6: [
    { name: 'Merah',  hex: '#ef4444', light: '#fecaca', mid: '#dc2626', dark: '#991b1b', angle: Math.PI / 6 },
    { name: 'Biru',   hex: '#2563eb', light: '#bfdbfe', mid: '#1d4ed8', dark: '#1e3a8a', angle: Math.PI / 2 },
    { name: 'Indigo', hex: '#6366f1', light: '#c7d2fe', mid: '#4f46e5', dark: '#312e81', angle: (5 * Math.PI) / 6 },
    { name: 'Zaitun', hex: '#9a8414', light: '#fef08a', mid: '#857116', dark: '#4d4109', angle: (7 * Math.PI) / 6 },
    { name: 'Ungu',   hex: '#a855f7', light: '#f3e8ff', mid: '#9333ea', dark: '#581c87', angle: (3 * Math.PI) / 2 },
    { name: 'Hijau',  hex: '#22c55e', light: '#bbf7d0', mid: '#16a34a', dark: '#14532d', angle: (11 * Math.PI) / 6 }
  ],

  SEAT_MAP: {
    2: [0, 2],                // Merah vs Kuning (berseberangan)
    3: [0, 1, 2],             // Merah, Biru, Kuning
    4: [0, 1, 2, 3],          // Merah, Biru, Kuning, Hijau
    5: [0, 1, 2, 3, 4],       // 5 sudut Pizza
    6: [0, 1, 2, 3, 4, 5]     // 6 sudut Pizza penuh
  },

  destroy() {
    clearInterval(this._rollIv);
    clearTimeout(this._aiTimer);
    cancelAnimationFrame(this._raf);
    this.rolling = false;
    this.animating = false;
    this._animState = null;
  },

  injectDiceStyles() {
    if (document.getElementById('ludo3dStyle')) return;
    const st = document.createElement('style');
    st.id = 'ludo3dStyle';
    st.textContent = `
      .ludo-dice-bar{display:flex;align-items:center;justify-content:center;gap:12px;padding:2px 0}
      .ldice-cube{width:52px;height:52px;border-radius:14px;background:linear-gradient(145deg,#ffffff 0%,#f1f5f9 55%,#cbd5e1 100%);border:2.5px solid #d97706;box-shadow:0 6px 0 #92400e,0 10px 20px rgba(0,0,0,.5),inset 0 2px 3px #fff;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:6px;gap:2px;flex-shrink:0}
      .ldice-cube.tumble{animation:ludoDiceSpin .34s linear infinite}
      .ldice-pip{width:9px;height:9px;border-radius:50%;margin:auto;background:radial-gradient(circle at 30% 30%,#334155,#0f172a);opacity:0}
      .ldice-pip.on{opacity:1}
      .ldice-pip.red{background:radial-gradient(circle at 30% 30%,#ef4444,#991b1b)}
      @keyframes ludoDiceSpin{0%{transform:rotate(-12deg) scale(1.06)}50%{transform:rotate(12deg) scale(.94)}100%{transform:rotate(-12deg) scale(1.06)}}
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
    const on = map[val] || [0, 2, 3, 5, 6, 8];
    const isRed = val === 1 || val === 6;
    let pips = '';
    for (let i = 0; i < 9; i++) {
      pips += `<span class="ldice-pip ${on.includes(i) ? 'on' : ''} ${isRed ? 'red' : ''}"></span>`;
    }
    return `<div class="ldice-cube ${tumbling ? 'tumble' : ''}" title="Dadu: ${val || '-'}">${pips}</div>`;
  },

  configureBoard(playerCount) {
    const isPizza = playerCount >= 5;
    this.boardType = isPizza ? 'pizza6' : 'classic4';
    this.numArms = isPizza ? 6 : 4;
    this.trackLen = this.numArms * 13;        // 52 (4-arm) atau 78 (6-arm)
    this.homeEntryStep = this.trackLen - 2;   // 50 atau 76
    this.finishStep = this.trackLen + 4;      // 56 atau 82
    this.safeGlobals = [];
    for (let a = 0; a < this.numArms; a++) {
      this.safeGlobals.push((a * 13 + 8) % this.trackLen); // Petak Start
      this.safeGlobals.push((a * 13 + 3) % this.trackLen); // Petak Bintang Aman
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
    this.dice = 0;
    this.rolling = false;
    this.animating = false;
    this.awaitingMove = false;
    this.over = false;

    const titleEl = document.getElementById('arenaTitle');
    if (titleEl) titleEl.textContent = this.boardType === 'pizza6' ? 'LUDO PIZZA (5–6)' : 'LUDO KLASIK 3D';

    document.getElementById('gameWorkspace').innerHTML = `
      <div class="board-stage"><canvas id="ludoCanvas" class="board3d" width="760" height="760"></canvas></div>
      <div class="side-panel">
        <div class="ludo-dice-bar">
          <div id="ludoDiceBox">${this.diceHtml(6, false)}</div>
          <div style="display:flex;flex-direction:column;gap:5px;flex:1">
            <button id="ludoRollBtn" class="btn3d gold" onclick="LudoGame.roll()">🎲 Kocok Dadu</button>
            <div class="small-muted">Dadu 6 keluar base &amp; bonus jalan! Bintang ☆ = petak aman.</div>
          </div>
        </div>
        <div id="ludoRoster"></div>
      </div>`;

    document.getElementById('ludoCanvas').addEventListener('pointerdown', e => this.onClick(e));
    this.buildBoardCache(760);
    this.draw();
    this.updateHud();

    if (!this.online && this.players[this.turn]?.isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.execRoll(); }, 1250);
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
    // col: -1 (kiri melihat keluar), 0 (tengah/home), +1 (kanan melihat keluar)
    // row: 0 (paling luar) .. 5 (paling dalam)
    const pal = this.palette();
    const ang = pal[arm].angle;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const vx = -uy, vy = ux; // vektor ke kanan saat menghadap keluar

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
      // Sector 0: Merah (TL), 1: Biru (TR), 2: Kuning (BR), 3: Hijau (BL)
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
      const yardAng = this.PAL_6[sector].angle + Math.PI / 6; // +30° searah jarum jam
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
      const d = cell * 0.92;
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
      const k = step - this.homeEntryStep; // 1..5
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

    // 1. Bingkai Emas 3D Glossy membulat (sesuai referensi 4 warna)
    const goldGrad = ctx.createLinearGradient(0, 0, W, W);
    goldGrad.addColorStop(0, '#fef08a');
    goldGrad.addColorStop(0.28, '#d97706');
    goldGrad.addColorStop(0.55, '#fde047');
    goldGrad.addColorStop(0.82, '#b45309');
    goldGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, 0, W, W);

    // Garis kilap dalam bingkai emas
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, W - 8, W - 8);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pad - 2, pad - 2, inner + 4, inner + 4);

    // Latar putih bersih area grid
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pad, pad, inner, inner);

    // 2. Gambar 4 Lengan 3x6 (putih + home stretch berwarna + start & star)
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
            // Panah kecil masuk home stretch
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

    // 3. Gambar 4 Kotak Rumah (6×6) bergaya modern 3D membulat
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

      // Bingkai putih luar & dalam membulat (seperti referensi)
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

      // 4 Lubang lingkaran tempat pion
      for (let ti = 0; ti < 4; ti++) {
        const [sx, sy] = this.yardSlotXY(s, ti, W);
        ctx.beginPath(); ctx.arc(sx, sy, cell * 0.62, 0, Math.PI * 2);
        const sg = ctx.createRadialGradient(sx - 5, sy - 5, 2, sx, sy, cell * 0.62);
        sg.addColorStop(0, pal.hex);
        sg.addColorStop(1, pal.dark);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // 4. Kotak Finish Tengah 3×3 (4 Segitiga Berwarna 3D)
    const tx = pad + 6 * cell, ty = pad + 6 * cell, ts = 3 * cell;
    const cx = W / 2, cy = W / 2;
    const tris = [
      { pal: this.PAL_4[0], pts: [[tx, ty], [tx, ty + ts], [cx, cy]] },          // Kiri = Merah
      { pal: this.PAL_4[1], pts: [[tx, ty], [tx + ts, ty], [cx, cy]] },          // Atas = Biru
      { pal: this.PAL_4[2], pts: [[tx + ts, ty], [tx + ts, ty + ts], [cx, cy]] },// Kanan = Kuning
      { pal: this.PAL_4[3], pts: [[tx, ty + ts], [tx + ts, ty + ts], [cx, cy]] } // Bawah = Hijau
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

    // Latar elegan gelap di luar poligon pizza
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, W * 0.56);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#090f24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, W);

    // Bayangan 3D besar di bawah seluruh papan pizza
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

    // 1. Gambar 6 Irisan Pizza (Home Yard Segitiga Sama Sisi + Lingkaran + 4 Slot Putih + Tab Luar)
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

      // Tab nama pemain menonjol di sisi luar pizza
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

      // Badan segitiga pizza 3D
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

      // Lingkaran dasar di dalam irisan pizza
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

      // 4 Lubang putih tempat pion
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

    // 2. Gambar 6 Lengan Jalur 3×6 (Putih + Home Stretch Berwarna + Start + Bintang + Panah)
    for (let a = 0; a < 6; a++) {
      const pal = this.PAL_6[a];
      const ang = pal.angle;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang); // +X mengarah ke luar lengan, +Y mengarah ke kanan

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
            // Panah masuk berwarna menuju pusat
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

    // 3. 6 Trapesium Finish Berwarna Mengelilingi Heksagon Tengah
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

    // 4. Heksagon Inti Gelap + Ikon Dadu 6 Titik (seperti referensi Pizza)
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

    // Dadu putih 6 titik di pusat heksagon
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

  /* --- LABEL NAMA PEMAIN DI PAPAN --- */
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
     LOGIKA PERMAINAN, DADU, ANIMASI & AI
     ========================================================= */
  validTokens(p, d) {
    return p.tokens.map((st, i) => {
      if (st === -1) return d === 6 ? i : -1;
      if (st + d <= this.finishStep) return i;
      return -1;
    }).filter(i => i >= 0);
  },

  roll() {
    if (this.rolling || this.animating || this.awaitingMove || this.over) return;
    if (!this.online && this.players[this.turn].isAI) return;
    if (this.online && this.turn !== State.seatIndex) return UI.toast('Bukan giliranmu!');
    if (this.online && !State.isHost) { Net.broadcast({ type: 'ACTION', payload: { act: 'ROLL' } }); return; }
    this.execRoll();
  },

  handleRemoteAction(p) {
    if (!p || this.over || this.rolling || this.animating) return;
    if (p.act === 'ROLL') this.execRoll();
    else if (p.act === 'MOVE' && typeof p.ti === 'number' && this.awaitingMove) this.execMove(p.ti);
  },

  execRoll() {
    this.rolling = true;
    SFX.dice();
    const val = 1 + Math.floor(Math.random() * 6);
    let ticks = 0;
    clearInterval(this._rollIv);
    this._rollIv = setInterval(() => {
      const box = document.getElementById('ludoDiceBox');
      if (box) box.innerHTML = this.diceHtml(1 + Math.floor(Math.random() * 6), true);
      if (++ticks >= 10) {
        clearInterval(this._rollIv);
        this.dice = val;
        if (box) box.innerHTML = this.diceHtml(val, false);
        this._aiTimer = setTimeout(() => {
          this.rolling = false;
          if (this.over) return;
          const p = this.players[this.turn];
          const valids = this.validTokens(p, this.dice);
          if (!valids.length) {
            UI.toast(`${p.name} dapat ${this.dice} (tidak ada pion bisa jalan).`);
            this.nextTurn(false);
            return;
          }
          this.awaitingMove = true;
          this.draw();
          this.syncIfHost();
          if (!this.online && p.isAI) {
            this._aiTimer = setTimeout(() => { if (!this.over) this.aiChoose(valids); }, 950);
          } else if (valids.length === 1) {
            this._aiTimer = setTimeout(() => { if (!this.over && this.awaitingMove) this.execMove(valids[0]); }, 550);
          }
        }, 380);
      }
    }, 105);
  },

  computeRenderedPositions(W) {
    // Menghitung posisi tiap pion (dengan penyebaran kecil jika menumpuk di petak yang sama)
    const buckets = {};
    const items = [];
    this.players.forEach((p, pi) => {
      p.tokens.forEach((st, ti) => {
        let xy = this.stepXY(p.sector, st, ti, W);
        if (this._animState && this._animState.pi === pi && this._animState.ti === ti) {
          xy = this._animState.xy;
          items.push({ pi, ti, x: xy[0], y: xy[1], count: 1, key: null });
          return;
        }
        const key = (st >= 0 && st < this.finishStep) ? `${Math.round(xy[0] / 4)}_${Math.round(xy[1] / 4)}` : null;
        const item = { pi, ti, x: xy[0], y: xy[1], count: 1, key };
        items.push(item);
        if (key) (buckets[key] = buckets[key] || []).push(item);
      });
    });
    Object.values(buckets).forEach(grp => {
      if (grp.length <= 1) return;
      const spread = grp.length === 2 ? 8 : 9.5;
      grp.forEach((it, idx) => {
        const a = (idx / grp.length) * Math.PI * 2;
        it.x += Math.cos(a) * spread;
        it.y += Math.sin(a) * spread;
        it.count = grp.length;
      });
    });
    return items;
  },

  onClick(e) {
    if (!this.awaitingMove || this.animating || this.over) return;
    if (!this.online && this.players[this.turn].isAI) return;
    if (this.online && this.turn !== State.seatIndex) return;
    const cv = document.getElementById('ludoCanvas'), rect = cv.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (cv.width / rect.width);
    const y = (e.clientY - rect.top) * (cv.height / rect.height);
    const p = this.players[this.turn];
    const valids = this.validTokens(p, this.dice);
    const rendered = this.computeRenderedPositions(cv.width);

    let bestTi = -1, bestDist = 34;
    for (const ti of valids) {
      const it = rendered.find(r => r.pi === this.turn && r.ti === ti);
      if (!it) continue;
      const d = Math.hypot(x - it.x, y - it.y);
      if (d <= bestDist) { bestDist = d; bestTi = ti; }
    }
    if (bestTi >= 0) {
      if (this.online && !State.isHost) Net.broadcast({ type: 'ACTION', payload: { act: 'MOVE', ti: bestTi } });
      else this.execMove(bestTi);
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
      let sc = nxt === this.finishStep ? 140 : (st === -1 ? 65 : nxt);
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

  animateToken(pi, ti, fromStep, toStep, onDone) {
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
    const stepMs = fromStep === -1 ? 420 : 250;
    let seg = 0, t0 = performance.now();
    const run = (now) => {
      if (seg >= pts.length - 1) {
        this._animState = null;
        this.animating = false;
        this.draw();
        onDone();
        return;
      }
      const p0 = pts[seg], p1 = pts[seg + 1];
      const t = Math.min(1, (now - t0) / stepMs);
      const hop = Math.sin(t * Math.PI) * 14;
      this._animState = {
        pi, ti,
        xy: [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t - hop]
      };
      this.draw();
      if (t >= 1) {
        seg++; t0 = now; SFX.move();
      }
      this._raf = requestAnimationFrame(run);
    };
    this._raf = requestAnimationFrame(run);
  },

  execMove(ti) {
    const pi = this.turn;
    const p = this.players[pi];
    const fromSt = p.tokens[ti];
    const toSt = fromSt === -1 ? 0 : fromSt + this.dice;
    this.awaitingMove = false;

    this.animateToken(pi, ti, fromSt, toSt, () => {
      p.tokens[ti] = toSt;
      let bonus = this.dice === 6;
      if (toSt === this.finishStep) {
        UI.toast(`⭐ Pion ${p.name} masuk FINISH!`);
        bonus = true; SFX.capture();
      }
      // Cek makan pion lawan di jalur utama (kecuali petak aman / bintang)
      if (toSt >= 0 && toSt <= this.homeEntryStep) {
        const gIdx = (p.sector * 13 + 8 + toSt) % this.trackLen;
        if (!this.safeGlobals.includes(gIdx)) {
          this.players.forEach((op, oi) => {
            if (oi === pi) return;
            op.tokens.forEach((ost, oti) => {
              if (ost >= 0 && ost <= this.homeEntryStep) {
                const og = (op.sector * 13 + 8 + ost) % this.trackLen;
                if (og === gIdx) {
                  op.tokens[oti] = -1;
                  bonus = true;
                  SFX.capture();
                  UI.toast(`💥 ${p.name} memulangkan pion ${op.name}!`);
                }
              }
            });
          });
        }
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
          detail: `${x.fin}/4 pion Finish`
        }));
        App.declareWinner('ludo', pi, `👑 ${p.name} Menang Ludo!`, false, rankings);
        return;
      }
      this.nextTurn(bonus);
    });
  },

  nextTurn(bonus) {
    if (!bonus) this.turn = (this.turn + 1) % this.players.length;
    this.draw(); this.updateHud(); this.syncIfHost();
    if (!this.over && !this.online && this.players[this.turn].isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.execRoll(); }, 1250);
    }
  },

  updateHud() {
    const cur = this.players[this.turn];
    if (cur) {
      document.getElementById('arenaTurnInfo').innerHTML = `<span style="color:${cur.color}">●</span> Giliran: ${cur.name}`;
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

    // Gambar Semua Pion 3D Glossy
    const palList = this.palette();
    const activeValids = (this.awaitingMove && !this.animating)
      ? this.validTokens(this.players[this.turn], this.dice) : [];
    const items = this.computeRenderedPositions(W);

    // Pion yang bisa diklik digambar terakhir agar selalu di lapisan paling atas
    items.sort((a, b) => {
      const ha = (a.pi === this.turn && activeValids.includes(a.ti)) ? 1 : 0;
      const hb = (b.pi === this.turn && activeValids.includes(b.ti)) ? 1 : 0;
      return ha - hb;
    });

    const baseRad = this.boardType === 'classic4' ? 16 : 13.5;
    for (const it of items) {
      const p = this.players[it.pi];
      const pal = palList[p.sector] || palList[0];
      const hi = it.pi === this.turn && activeValids.includes(it.ti);
      const rad = (it.count > 1 ? baseRad * 0.8 : baseRad) * (hi ? 1.16 : 1);
      const x = it.x, y = it.y;

      if (hi) {
        ctx.beginPath(); ctx.arc(x, y, rad + 6.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(253,224,71,0.45)'; ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6; ctx.stroke();
      }

      // Bayangan 3D
      ctx.beginPath(); ctx.ellipse(x + 1.5, y + 5.5, rad, rad * 0.82, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();

      // Dasar silinder 3D
      ctx.beginPath(); ctx.arc(x, y + 3, rad, 0, Math.PI * 2);
      ctx.fillStyle = pal.dark; ctx.fill();

      // Kubah 3D glossy
      const g = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.38, 2, x, y, rad);
      g.addColorStop(0, pal.light);
      g.addColorStop(0.45, pal.hex);
      g.addColorStop(1, pal.dark);
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = hi ? 3 : 2;
      ctx.strokeStyle = hi ? '#fef08a' : '#ffffff';
      ctx.stroke();

      // Kilau pusat pion
      ctx.beginPath(); ctx.arc(x, y, rad * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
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
      dice: this.dice,
      awaitingMove: this.awaitingMove,
      over: this.over
    };
  },

  syncIfHost() {
    if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() });
  },

  applySnapshot(s) {
    if (s.players && s.players.length) {
      const targetType = s.boardType || (s.players.length >= 5 ? 'pizza6' : 'classic4');
      if (targetType !== this.boardType) {
        this.configureBoard(s.players.length);
        const titleEl = document.getElementById('arenaTitle');
        if (titleEl) titleEl.textContent = this.boardType === 'pizza6' ? 'LUDO PIZZA (5–6)' : 'LUDO KLASIK 3D';
      }
    }
    this.players = s.players;
    this.turn = s.turn;
    this.dice = s.dice;
    this.awaitingMove = s.awaitingMove;
    this.over = s.over;
    const box = document.getElementById('ludoDiceBox');
    if (box) box.innerHTML = this.diceHtml(s.dice || 6, false);
    this.draw();
    this.updateHud();
  }
};

window.LudoGame = LudoGame;
if (window.GameModules) GameModules.register('ludo', LudoGame);
