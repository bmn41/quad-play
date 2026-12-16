/* =========================================================
   MODUL GAME 6: CATUR 3D GRANDMASTER (FULLSCREEN, TUKAR WARNA PEMENANG & ANTI-LAG)
   - Ronde 1: Host/Kamu = Putih (jalan duluan). Ronde 2+: PEMENANG dapat Putih (jalan duluan)!
   - Sudut Pandang Pribadi: Setiap Pemain (Putih maupun Hitam) SELALU melihat bidaknya di BAWAH
   - Aturan Penuh FIDE: Rokade, En Passant, Promosi (Picker), Skak, Skakmat, Remis/Stalemate
   - Papan Kayu 3D Slab + Bidak Staunton 3D Glossy + Animasi Luncur Halus + AI 4 Level
   ========================================================= */
const ChessGame = {
  title: 'CATUR 3D',
  board: [],
  turn: 'w',
  whiteSeat: 0,       // 0 = Host/Kamu, 1 = Tamu/AI -> Pemenang selalu dapat Putih di ronde berikutnya
  _prevWhiteSeat: 0,
  _lastOutcome: 'none',
  castling: { wK: true, wQ: true, bK: true, bQ: true },
  ep: null,           // [r, c] target en passant
  selected: null,
  legalMoves: [],
  lastMove: null,
  captured: { w: [], b: [] }, // bidak yg ditangkap oleh masing-masing warna
  pendingPromo: null,
  over: false,
  online: false,
  turnSeq: 1,
  _waitingNet: false,
  _netUnlockTimer: null,
  _aiTimer: null,
  _aiDeadline: 0,
  _raf: null,
  _anim: null,
  _lastMoveId: 0,
  _ro: null,
  _onFsChange: null,
  _onOrient: null,
  _lastBoardPx: 0,
  _boardCache: null,
  _boardCacheKey: '',

  VAL: { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 },
  PST_P: [
    [0,0,0,0,0,0,0,0],
    [50,50,50,50,50,50,50,50],
    [10,10,20,30,30,20,10,10],
    [5,5,10,25,25,10,5,5],
    [0,0,0,22,22,0,0,0],
    [5,-5,-10,0,0,-10,-5,5],
    [5,10,10,-20,-20,10,10,5],
    [0,0,0,0,0,0,0,0]
  ],
  PST_N: [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,0,5,5,0,-20,-40],
    [-30,5,15,20,20,15,5,-30],
    [-30,5,20,25,25,20,5,-30],
    [-30,0,20,25,25,20,0,-30],
    [-30,5,15,20,20,15,5,-30],
    [-40,-20,0,5,5,0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
  ],
  PST_B: [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,5,0,0,0,0,5,-10],
    [-10,10,10,10,10,10,10,-10],
    [-10,0,10,12,12,10,0,-10],
    [-10,5,5,12,12,5,5,-10],
    [-10,0,5,10,10,5,0,-10],
    [-10,0,0,0,0,0,0,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
  ],

  destroy() {
    clearTimeout(this._aiTimer);
    clearTimeout(this._netUnlockTimer);
    cancelAnimationFrame(this._raf);
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._onFsChange) { document.removeEventListener('fullscreenchange', this._onFsChange); this._onFsChange = null; }
    if (this._onOrient) { window.removeEventListener('orientationchange', this._onOrient); this._onOrient = null; }
    this._anim = null;
    this.pendingPromo = null;
    this._waitingNet = false;
  },

  pieceColor(p) { return !p ? null : (p === p.toUpperCase() ? 'w' : 'b'); },
  pieceType(p) { return p ? p.toLowerCase() : ''; },
  inB(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; },

  mySeat() {
    if (!this.online) return 0;
    if (State.user && Array.isArray(State.roomPlayers) && State.roomPlayers.length) {
      const idx = State.roomPlayers.findIndex(p => p.id === State.user.userId);
      if (idx >= 0) State.seatIndex = idx;
    }
    return State.seatIndex === 1 ? 1 : 0;
  },
  myColor() { return this.mySeat() === this.whiteSeat ? 'w' : 'b'; },
  aiColor() { return this.whiteSeat === 1 ? 'w' : 'b'; },
  activeSeat() { return this.turn === 'w' ? this.whiteSeat : (1 - this.whiteSeat); },
  isFlipped() { return this.myColor() === 'b'; },

  seatName(seat) {
    if (this.online) {
      return State.roomPlayers[seat]?.nick || (seat === 0 ? 'Host' : 'Menunggu Lawan...');
    }
    return seat === 0 ? (State.user?.nickname || 'Kamu') : `AI (${(State.aiLevel || 'menengah').toUpperCase()})`;
  },
  colorSeat(col) { return col === 'w' ? this.whiteSeat : (1 - this.whiteSeat); },

  injectStyles() {
    const old = document.getElementById('catur3dStyle'); if (old) old.remove();
    const st = document.createElement('style'); st.id = 'catur3dStyle';
    st.textContent = `
      .ch-fs-grid{width:100%;height:100%;display:grid;overflow:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);grid-template-columns:1fr;grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-areas:"topbar" "opp" "board" "me"}
      .ch-topbar{grid-area:topbar;display:flex;align-items:center;justify-content:space-between;gap:5px;padding:5px 8px;background:rgba(8,14,34,.94);border-bottom:1px solid rgba(56,189,248,.24);z-index:10}
      .ch-tb-l,.ch-tb-r{display:flex;align-items:center;gap:4px;flex-shrink:0}
      .ch-tb-turn{flex:1;min-width:0;text-align:center;font-size:.74rem;font-weight:800;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px}
      .ch-rnd{font-size:.66rem;font-weight:800;padding:3px 7px;border-radius:999px;background:rgba(30,58,138,.65);border:1px solid rgba(56,189,248,.42);color:#bae6fd;white-space:nowrap}
      .ch-pbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px;background:rgba(13,20,42,.88);border-bottom:1px solid rgba(148,163,184,.16);font-size:.78rem;min-height:36px}
      .ch-pbar.top{grid-area:opp}
      .ch-pbar.bot{grid-area:me;border-bottom:none;border-top:1px solid rgba(148,163,184,.18);padding-right:104px;min-height:46px}
      .ch-pbar.bot.in-room{padding-right:196px}
      .ch-pbar.active{background:rgba(30,45,86,.95);box-shadow:inset 3px 0 0 #fbbf24}
      .ch-badge-col{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;font-size:.66rem;font-weight:900;border:1px solid rgba(255,255,255,.28)}
      .ch-badge-col.w{background:#f8fafc;color:#0f172a}
      .ch-badge-col.b{background:#0f172a;color:#fde047;border-color:#fbbf24}
      .ch-caps{font-size:.82rem;letter-spacing:1px;color:#fde68a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%}
      .ch-stage{grid-area:board;position:relative;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center}
      canvas#chessCanvas{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:block;border-radius:14px;touch-action:none;box-shadow:0 24px 56px rgba(0,0,0,.88)}
      .ch-promo-bg{position:absolute;inset:0;background:rgba(3,7,18,.82);backdrop-filter:blur(6px);z-index:45;display:none;align-items:center;justify-content:center;padding:16px}
      .ch-promo-bg.open{display:flex}
      .ch-promo-card{background:linear-gradient(165deg,#1e293b,#090f24);border:2px solid #fde047;border-radius:20px;padding:16px;text-align:center;width:min(310px,92%);box-shadow:0 22px 50px rgba(0,0,0,.8)}
      .ch-promo-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
      .ch-promo-btn{border:2px solid rgba(253,224,71,.55);border-radius:12px;background:rgba(15,23,42,.9);color:#fff;padding:10px 4px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:.7rem;font-weight:800}
      .ch-promo-btn span{font-size:1.75rem;line-height:1}
      .ch-side-info{display:none}
      @media (orientation:landscape) and (min-width:560px){
        .ch-fs-grid{grid-template-columns:minmax(0,1fr) clamp(220px,24vw,275px);grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-areas:"board topbar" "board opp" "board info" "board me"}
        .ch-stage{padding:4px}
        .ch-topbar{border-left:1px solid var(--border);padding:8px;flex-wrap:wrap}
        .ch-tb-turn{width:100%;order:3;text-align:left;padding:4px 2px 0}
        .ch-pbar.top{border-left:1px solid var(--border);padding:8px 10px}
        .ch-side-info{display:flex;flex-direction:column;gap:8px;grid-area:info;border-left:1px solid var(--border);background:rgba(9,15,36,.84);padding:10px;overflow-y:auto}
        .ch-pbar.bot{border-left:1px solid var(--border);padding:8px 10px 54px!important}
      }
    `;
    document.head.appendChild(st);
  },

  fitBoard() {
    const st = document.getElementById('chessBoardStage'), cv = document.getElementById('chessCanvas');
    if (!st || !cv) return;
    const w = st.clientWidth, h = st.clientHeight;
    if (w <= 0 || h <= 0) return;
    const isLand = window.innerWidth > window.innerHeight && window.innerWidth >= 560;
    const sz = Math.max(180, Math.floor(Math.min(w, h) - (isLand ? 8 : 4)));
    if (this._lastBoardPx === sz) return;
    this._lastBoardPx = sz; cv.style.width = sz + 'px'; cv.style.height = sz + 'px';
  },

  toggleFullscreen() {
    SFX.click();
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => UI.toast('Gunakan layar penuh browser.'));
    else document.exitFullscreen?.().catch(() => {});
  },

  setWaitNetLock(ms = 4500) {
    this._waitingNet = true; this.updateHud();
    clearTimeout(this._netUnlockTimer);
    this._netUnlockTimer = setTimeout(() => {
      if (this._waitingNet) { this._waitingNet = false; this.updateHud(); if (State.roomCode) Net.forceResync(true); }
    }, ms);
  },

  init(opts = {}) {
    this.destroy();
    this.injectStyles();
    this.online = !!opts.online;
    this._lastBoardPx = 0; this._boardCache = null; this._boardCacheKey = '';

    // Aturan warna bidak:
    // Ronde 1: Host/Kamu (seat 0) = Putih (jalan duluan)
    // Ronde 2+: PEMENANG ronde sebelumnya (State.lastWinnerIdx) mendapat Putih (jalan duluan)!
    if (State.roundNumber <= 1) {
      this.whiteSeat = 0;
    } else if (this._lastOutcome === 'draw') {
      this.whiteSeat = 1 - (this._prevWhiteSeat ? 1 : 0);
    } else {
      this.whiteSeat = State.lastWinnerIdx === 1 ? 1 : 0;
    }
    this._prevWhiteSeat = this.whiteSeat;
    this._lastOutcome = 'none';

    this.board = [
      ['r','n','b','q','k','b','n','r'],
      ['p','p','p','p','p','p','p','p'],
      ['','','','','','','',''],
      ['','','','','','','',''],
      ['','','','','','','',''],
      ['','','','','','','',''],
      ['P','P','P','P','P','P','P','P'],
      ['R','N','B','Q','K','B','N','R']
    ];
    this.turn = 'w';
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.ep = null;
    this.selected = null;
    this.legalMoves = [];
    this.lastMove = null;
    this.captured = { w: [], b: [] };
    this.pendingPromo = null;
    this.over = false;
    this.turnSeq = 1;
    this._waitingNet = false;
    this._lastMoveId = 0;

    document.getElementById('gameWorkspace').innerHTML = `
      <div class="ch-fs-grid">
        <div class="ch-topbar">
          <div class="ch-tb-l">
            <button type="button" class="btn3d dark sm" style="padding:5px 9px;font-size:.72rem" onclick="App.exitToLobby()">⬅ Lobby</button>
            <span id="chRndBadge" class="ch-rnd">Ronde ${State.roundNumber}</span>
          </div>
          <div id="chTopTurn" class="ch-tb-turn">Giliran Putih...</div>
          <div class="ch-tb-r">
            <button type="button" id="chBtnSync" class="btn3d dark sm" style="display:none;padding:5px 7px;font-size:.7rem" onclick="Net.forceResync()" title="Sinkronkan papan">🟢</button>
            <button type="button" id="chBtnInv" class="btn3d emerald sm" style="display:none;padding:5px 7px;font-size:.7rem" onclick="UI.openOnlineHub()" title="Undang Teman">🤝</button>
            <button type="button" id="chBtnShr" class="btn3d purple sm" style="display:none;padding:5px 7px;font-size:.7rem" onclick="Net.copyRoomCode()" title="Kode Room">📋</button>
            <button type="button" class="btn3d rose sm" style="padding:5px 7px;font-size:.7rem" onclick="ChessGame.requestResign()" title="Menyerah">🏳️</button>
            <button type="button" id="chFsBtn" class="btn3d primary sm" style="padding:5px 8px;font-size:.7rem" onclick="ChessGame.toggleFullscreen()" title="Layar Penuh">⛶</button>
          </div>
        </div>

        <div id="chOppBar" class="ch-pbar top">
          <div style="display:flex;align-items:center;gap:6px;min-width:0">
            <span id="chOppBadge" class="ch-badge-col b">⬛ Hitam</span>
            <strong id="chOppName" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Lawan</strong>
          </div>
          <div id="chOppCaps" class="ch-caps"></div>
        </div>

        <div class="ch-stage" id="chessBoardStage">
          <canvas id="chessCanvas" width="900" height="900"></canvas>
          <div id="chPromoModal" class="ch-promo-bg">
            <div class="ch-promo-card">
              <strong style="font-family:var(--font-logo);font-size:.95rem;color:#fde047">👑 PROMOSI PION</strong>
              <div class="small-muted" style="margin-top:4px">Pilih bidak pengganti:</div>
              <div class="ch-promo-grid">
                <button type="button" class="ch-promo-btn" onclick="ChessGame.pickPromo('q')"><span>♛</span>Menteri</button>
                <button type="button" class="ch-promo-btn" onclick="ChessGame.pickPromo('r')"><span>♜</span>Benteng</button>
                <button type="button" class="ch-promo-btn" onclick="ChessGame.pickPromo('b')"><span>♝</span>Gajah</button>
                <button type="button" class="ch-promo-btn" onclick="ChessGame.pickPromo('n')"><span>♞</span>Kuda</button>
              </div>
            </div>
          </div>
        </div>

        <div class="ch-side-info">
          <div id="chSideStatus" class="small-muted" style="background:rgba(15,23,42,.82);padding:9px;border-radius:12px;border:1px solid var(--border);line-height:1.45;color:#e2e8f0"></div>
          <div class="small-muted" style="line-height:1.4">
            • <b>Bidakmu selalu di bawah</b>.<br>
            • Pemenang ronde sebelumnya mendapat <b>Putih</b> (jalan lebih awal).<br>
            • Mendukung Rokade, En Passant &amp; Promosi.
          </div>
        </div>

        <div id="chMeBar" class="ch-pbar bot">
          <div style="display:flex;align-items:center;gap:6px;min-width:0">
            <span id="chMeBadge" class="ch-badge-col w">⬜ Putih</span>
            <strong id="chMeName" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Kamu</strong>
          </div>
          <div id="chMeCaps" class="ch-caps"></div>
        </div>
      </div>`;

    document.getElementById('chessCanvas').addEventListener('pointerdown', e => this.onClick(e));
    this._onFsChange = () => {
      const b = document.getElementById('chFsBtn');
      if (b) b.textContent = document.fullscreenElement ? '🗗' : '⛶';
      this._lastBoardPx = 0; setTimeout(() => this.fitBoard(), 60);
    };
    document.addEventListener('fullscreenchange', this._onFsChange);
    this._onOrient = () => { this._lastBoardPx = 0; setTimeout(() => this.fitBoard(), 120); };
    window.addEventListener('orientationchange', this._onOrient);
    const stEl = document.getElementById('chessBoardStage');
    if (window.ResizeObserver && stEl) { this._ro = new ResizeObserver(() => this.fitBoard()); this._ro.observe(stEl); }

    this.fitBoard();
    requestAnimationFrame(() => this.fitBoard());
    this.draw();
    this.updateHud();

    if (State.roundNumber > 1) {
      UI.toast(`♔ Ronde ${State.roundNumber}: ${this.seatName(this.whiteSeat)} main PUTIH (jalan duluan)!`);
    }
    if (!this.online && this.turn === this.aiColor()) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiMove(); }, 650);
    }
  },

  /* =========================================================
     MESIN ATURAN CATUR FIDE PENUH
     ========================================================= */
  findKing(b, col) {
    const k = col === 'w' ? 'K' : 'k';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] === k) return [r, c];
    return null;
  },

  isAttacked(b, tr, tc, byCol) {
    const pDir = byCol === 'w' ? 1 : -1;
    const pChar = byCol === 'w' ? 'P' : 'p';
    for (const dc of [-1, 1]) {
      const r = tr + pDir, c = tc + dc;
      if (this.inB(r, c) && b[r][c] === pChar) return true;
    }
    const nChar = byCol === 'w' ? 'N' : 'n';
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const r = tr + dr, c = tc + dc;
      if (this.inB(r, c) && b[r][c] === nChar) return true;
    }
    const kChar = byCol === 'w' ? 'K' : 'k';
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const r = tr + dr, c = tc + dc;
      if (this.inB(r, c) && b[r][c] === kChar) return true;
    }
    const bChar = byCol === 'w' ? 'B' : 'b', qChar = byCol === 'w' ? 'Q' : 'q', rChar = byCol === 'w' ? 'R' : 'r';
    for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
      let r = tr + dr, c = tc + dc;
      while (this.inB(r, c)) {
        const v = b[r][c];
        if (v) { if (v === bChar || v === qChar) return true; break; }
        r += dr; c += dc;
      }
    }
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      let r = tr + dr, c = tc + dc;
      while (this.inB(r, c)) {
        const v = b[r][c];
        if (v) { if (v === rChar || v === qChar) return true; break; }
        r += dr; c += dc;
      }
    }
    return false;
  },

  inCheck(b, col) {
    const kp = this.findKing(b, col);
    if (!kp) return false;
    return this.isAttacked(b, kp[0], kp[1], col === 'w' ? 'b' : 'w');
  },

  applyMoveSim(b, m) {
    const nb = b.map(r => r.slice());
    const p = nb[m.fr][m.fc];
    const col = this.pieceColor(p);
    nb[m.fr][m.fc] = '';
    if (m.epCap) nb[m.epCap[0]][m.epCap[1]] = '';
    if (m.castle === 'K') { nb[m.fr][5] = nb[m.fr][7]; nb[m.fr][7] = ''; }
    else if (m.castle === 'Q') { nb[m.fr][3] = nb[m.fr][0]; nb[m.fr][0] = ''; }
    if (m.promo) nb[m.tr][m.tc] = col === 'w' ? m.promo.toUpperCase() : m.promo.toLowerCase();
    else nb[m.tr][m.tc] = p;
    return nb;
  },

  legalMovesFor(b, r, c, castling, ep) {
    const p = b[r][c]; if (!p) return [];
    const col = this.pieceColor(p), opp = col === 'w' ? 'b' : 'w', t = this.pieceType(p);
    const raw = [];

    if (t === 'p') {
      const dir = col === 'w' ? -1 : 1, startR = col === 'w' ? 6 : 1, promoR = col === 'w' ? 0 : 7;
      const r1 = r + dir;
      if (this.inB(r1, c) && !b[r1][c]) {
        if (r1 === promoR) raw.push({ fr: r, fc: c, tr: r1, tc: c, needPromo: true });
        else {
          raw.push({ fr: r, fc: c, tr: r1, tc: c });
          const r2 = r + dir * 2;
          if (r === startR && !b[r2][c]) raw.push({ fr: r, fc: c, tr: r2, tc: c, dbl: true });
        }
      }
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (!this.inB(r1, nc)) continue;
        if (b[r1][nc] && this.pieceColor(b[r1][nc]) === opp) {
          if (r1 === promoR) raw.push({ fr: r, fc: c, tr: r1, tc: nc, cap: true, needPromo: true });
          else raw.push({ fr: r, fc: c, tr: r1, tc: nc, cap: true });
        } else if (ep && ep[0] === r1 && ep[1] === nc) {
          raw.push({ fr: r, fc: c, tr: r1, tc: nc, cap: true, epCap: [r, nc] });
        }
      }
    } else if (t === 'n') {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        const nr = r + dr, nc = c + dc;
        if (this.inB(nr, nc) && this.pieceColor(b[nr][nc]) !== col) raw.push({ fr: r, fc: c, tr: nr, tc: nc, cap: !!b[nr][nc] });
      }
    } else if (t === 'b' || t === 'r' || t === 'q') {
      const dirs = t === 'b' ? [[-1,-1],[-1,1],[1,-1],[1,1]] : (t === 'r' ? [[-1,0],[1,0],[0,-1],[0,1]] : [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (this.inB(nr, nc)) {
          const v = b[nr][nc];
          if (!v) raw.push({ fr: r, fc: c, tr: nr, tc: nc });
          else { if (this.pieceColor(v) === opp) raw.push({ fr: r, fc: c, tr: nr, tc: nc, cap: true }); break; }
          nr += dr; nc += dc;
        }
      }
    } else if (t === 'k') {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (this.inB(nr, nc) && this.pieceColor(b[nr][nc]) !== col) raw.push({ fr: r, fc: c, tr: nr, tc: nc, cap: !!b[nr][nc] });
      }
      // Rokade / Castling
      const homeR = col === 'w' ? 7 : 0;
      if (r === homeR && c === 4 && !this.isAttacked(b, homeR, 4, opp)) {
        const canK = col === 'w' ? castling.wK : castling.bK;
        const canQ = col === 'w' ? castling.wQ : castling.bQ;
        if (canK && !b[homeR][5] && !b[homeR][6] && b[homeR][7] === (col === 'w' ? 'R' : 'r') &&
            !this.isAttacked(b, homeR, 5, opp) && !this.isAttacked(b, homeR, 6, opp)) {
          raw.push({ fr: homeR, fc: 4, tr: homeR, tc: 6, castle: 'K' });
        }
        if (canQ && !b[homeR][3] && !b[homeR][2] && !b[homeR][1] && b[homeR][0] === (col === 'w' ? 'R' : 'r') &&
            !this.isAttacked(b, homeR, 3, opp) && !this.isAttacked(b, homeR, 2, opp)) {
          raw.push({ fr: homeR, fc: 4, tr: homeR, tc: 2, castle: 'Q' });
        }
      }
    }

    return raw.filter(m => {
      const testM = m.needPromo ? { ...m, promo: 'q' } : m;
      const nb = this.applyMoveSim(b, testM);
      return !this.inCheck(nb, col);
    });
  },

  allLegalMoves(b, col, castling, ep) {
    const out = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (this.pieceColor(b[r][c]) === col) out.push(...this.legalMovesFor(b, r, c, castling, ep));
    }
    return out;
  },

  isInsufficientMaterial(b) {
    const pieces = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (p && this.pieceType(p) !== 'k') pieces.push(this.pieceType(p));
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0] === 'b' || pieces[0] === 'n')) return true;
    return false;
  },

  /* =========================================================
     INTERAKSI, PROMOSI, EKSEKUSI & MULTIPLAYER ANTI-LAG
     ========================================================= */
  boardMetrics(W) {
    const slabH = Math.round(W * 0.022), faceH = W - slabH;
    const pad = Math.round(W * 0.044);
    const inner = W - pad * 2;
    const cell = inner / 8;
    const padY = Math.round((faceH - inner) / 2);
    return { pad, padY, inner, cell, slabH, faceH };
  },

  rcToXY(r, c, W) {
    const { pad, padY, cell } = this.boardMetrics(W);
    const flip = this.isFlipped();
    const dr = flip ? 7 - r : r, dc = flip ? 7 - c : c;
    return [pad + dc * cell + cell / 2, padY + dr * cell + cell / 2];
  },

  onClick(e) {
    if (this.over || this.pendingPromo || this._waitingNet) return;
    if (this.online && State.roomPlayers.length < 2) return UI.toast('⏳ Menunggu teman masuk Room...');
    if (this.turn !== this.myColor()) return UI.toast('Tunggu giliranmu!');

    const cv = document.getElementById('chessCanvas'), rect = cv.getBoundingClientRect(), W = cv.width;
    const x = (e.clientX - rect.left) * (W / rect.width), y = (e.clientY - rect.top) * (W / rect.height);
    const { pad, padY, cell } = this.boardMetrics(W);
    const dc = Math.floor((x - pad) / cell), dr = Math.floor((y - padY) / cell);
    if (!this.inB(dr, dc)) return;
    const flip = this.isFlipped();
    const r = flip ? 7 - dr : dr, c = flip ? 7 - dc : dc;

    const chosen = this.legalMoves.find(m => m.tr === r && m.tc === c);
    if (chosen) {
      if (chosen.needPromo) {
        this.pendingPromo = chosen;
        document.getElementById('chPromoModal')?.classList.add('open');
        SFX.click();
        return;
      }
      this.dispatchMove(chosen);
      return;
    }

    if (this.pieceColor(this.board[r][c]) === this.myColor()) {
      this.selected = [r, c];
      this.legalMoves = this.legalMovesFor(this.board, r, c, this.castling, this.ep);
      SFX.click();
      this.draw();
    } else {
      this.selected = null; this.legalMoves = []; this.draw();
    }
  },

  pickPromo(pType) {
    const m = this.pendingPromo;
    this.pendingPromo = null;
    document.getElementById('chPromoModal')?.classList.remove('open');
    if (!m) return;
    this.dispatchMove({ ...m, promo: pType });
  },

  dispatchMove(m) {
    this.selected = null; this.legalMoves = [];
    if (this.online && !State.isHost) {
      this.setWaitNetLock(4500);
      this.draw();
      Net.broadcast({ type: 'ACTION', payload: { act: 'MOVE', fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, promo: m.promo || '', seat: this.mySeat(), turnSeq: this.turnSeq } });
      return;
    }
    this.execMove(m);
  },

  requestResign() {
    if (this.over || this._waitingNet) return;
    if (this.online && State.roomPlayers.length < 2) return UI.toast('Belum ada lawan di Room.');
    if (this.online && !State.isHost) {
      this.setWaitNetLock(4500);
      Net.broadcast({ type: 'ACTION', payload: { act: 'RESIGN', seat: this.mySeat(), turnSeq: this.turnSeq } });
      return;
    }
    this.execResign(this.mySeat());
  },

  execResign(loserSeat) {
    if (this.over) return;
    const winSeat = 1 - loserSeat;
    this.over = true;
    this._lastOutcome = 'win';
    this.turnSeq++;
    this.draw(); this.updateHud(); this.syncIfHost();
    const rankings = [
      { seat: winSeat, name: this.seatName(winSeat), rank: 1, detail: 'Lawan menyerah 🏳️' },
      { seat: loserSeat, name: this.seatName(loserSeat), rank: 2, detail: 'Menyerah' }
    ];
    App.declareWinner('catur', winSeat, `👑 ${this.seatName(winSeat)} Menang Catur 3D!`, false, rankings);
  },

  handleRemoteAction(p) {
    if (!p || this.over) return;
    if (typeof p.turnSeq === 'number' && p.turnSeq !== this.turnSeq) return;
    if (p.act === 'RESIGN' && (p.seat === 0 || p.seat === 1)) {
      this.execResign(p.seat);
      return;
    }
    if (p.act === 'MOVE') {
      if (typeof p.seat === 'number' && p.seat !== this.activeSeat()) return;
      const legal = this.legalMovesFor(this.board, p.fr, p.fc, this.castling, this.ep);
      const found = legal.find(m => m.tr === p.tr && m.tc === p.tc);
      if (found) this.execMove(found.needPromo ? { ...found, promo: p.promo || 'q' } : found);
    }
  },

  startAnim(fr, fc, tr, tc, piece) {
    this._anim = { fr, fc, tr, tc, piece, start: performance.now(), dur: 210 };
    cancelAnimationFrame(this._raf);
    const step = (now) => {
      if (!this._anim || (now - this._anim.start) >= this._anim.dur) {
        this._anim = null;
        this.draw();
        return;
      }
      this.draw();
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  },

  execMove(m) {
    const p = this.board[m.fr][m.fc]; if (!p) return;
    const col = this.pieceColor(p), opp = col === 'w' ? 'b' : 'w', t = this.pieceType(p);
    let capPiece = this.board[m.tr][m.tc] || '';
    if (m.epCap) capPiece = this.board[m.epCap[0]][m.epCap[1]] || '';

    this.board = this.applyMoveSim(this.board, m);
    if (capPiece) {
      this.captured[col].push(capPiece);
      SFX.capture();
    } else {
      SFX.move();
    }

    // Update hak rokade
    if (t === 'k') { if (col === 'w') { this.castling.wK = false; this.castling.wQ = false; } else { this.castling.bK = false; this.castling.bQ = false; } }
    if (m.fr === 7 && m.fc === 0) this.castling.wQ = false;
    if (m.fr === 7 && m.fc === 7) this.castling.wK = false;
    if (m.fr === 0 && m.fc === 0) this.castling.bQ = false;
    if (m.fr === 0 && m.fc === 7) this.castling.bK = false;
    if (m.tr === 7 && m.tc === 0) this.castling.wQ = false;
    if (m.tr === 7 && m.tc === 7) this.castling.wK = false;
    if (m.tr === 0 && m.tc === 0) this.castling.bQ = false;
    if (m.tr === 0 && m.tc === 7) this.castling.bK = false;

    this.ep = m.dbl ? [(m.fr + m.tr) / 2, m.fc] : null;
    this.turn = opp;
    this.turnSeq++;
    this._lastMoveId++;
    const finalPiece = this.board[m.tr][m.tc];
    this.lastMove = { id: this._lastMoveId, fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, piece: finalPiece };
    this.startAnim(m.fr, m.fc, m.tr, m.tc, finalPiece);

    const oppMoves = this.allLegalMoves(this.board, opp, this.castling, this.ep);
    const isChk = this.inCheck(this.board, opp);

    if (oppMoves.length === 0) {
      this.over = true;
      if (isChk) {
        const winSeat = this.colorSeat(col), loseSeat = 1 - winSeat;
        this._lastOutcome = 'win';
        this.draw(); this.updateHud(); this.syncIfHost();
        const rankings = [
          { seat: winSeat, name: this.seatName(winSeat), rank: 1, detail: `Skakmat! (${col === 'w' ? 'Putih' : 'Hitam'}) ♛` },
          { seat: loseSeat, name: this.seatName(loseSeat), rank: 2, detail: 'Terkena Skakmat' }
        ];
        App.declareWinner('catur', winSeat, `♛ SKAKMAT! ${this.seatName(winSeat)} Menang Catur 3D!`, false, rankings);
        return;
      } else {
        this._lastOutcome = 'draw';
        const nextWhite = 1 - this.whiteSeat;
        this.draw(); this.updateHud(); this.syncIfHost();
        const rankings = [
          { seat: nextWhite, name: this.seatName(nextWhite), rank: 1, detail: 'Remis (Stalemate) — Giliran Putih ronde depan' },
          { seat: 1 - nextWhite, name: this.seatName(1 - nextWhite), rank: 2, detail: 'Remis (Stalemate)' }
        ];
        App.declareWinner('catur', nextWhite, '🤝 REMIS (Stalemate)! Warna bidak ditukar di ronde berikutnya.', false, rankings);
        return;
      }
    }

    if (this.isInsufficientMaterial(this.board)) {
      this.over = true;
      this._lastOutcome = 'draw';
      const nextWhite = 1 - this.whiteSeat;
      this.draw(); this.updateHud(); this.syncIfHost();
      const rankings = [
        { seat: nextWhite, name: this.seatName(nextWhite), rank: 1, detail: 'Remis (Bidak tidak cukup mat) — Tukar warna' },
        { seat: 1 - nextWhite, name: this.seatName(1 - nextWhite), rank: 2, detail: 'Remis' }
      ];
      App.declareWinner('catur', nextWhite, '🤝 REMIS! Bidak tersisa tidak cukup untuk Skakmat.', false, rankings);
      return;
    }

    if (isChk) { SFX.capture(); UI.toast(`⚠️ SKAK pada Raja ${opp === 'w' ? 'Putih' : 'Hitam'}!`); }

    this.updateHud();
    this.syncIfHost();

    if (!this.over && !this.online && this.turn === this.aiColor()) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiMove(); }, 460);
    }
  },

  /* =========================================================
     AI MINIMAX ALPHA-BETA (BISA MAIN PUTIH MAUPUN HITAM)
     ========================================================= */
  evalBoard(b, aiCol) {
    let sc = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = b[r][c]; if (!p) continue;
      const col = this.pieceColor(p), t = this.pieceType(p);
      const pr = col === 'w' ? r : 7 - r;
      let v = this.VAL[t] || 0;
      if (t === 'p') v += this.PST_P[pr][c];
      else if (t === 'n') v += this.PST_N[pr][c];
      else if (t === 'b') v += this.PST_B[pr][c];
      else if (t === 'q' || t === 'r') v += (r >= 2 && r <= 5 && c >= 2 && c <= 5 ? 8 : 0);
      sc += (col === aiCol ? v : -v);
    }
    return sc;
  },

  orderMoves(b, moves) {
    return moves.slice().sort((a, b2) => {
      const va = (b[a.tr][a.tc] ? (this.VAL[this.pieceType(b[a.tr][a.tc])] || 100) * 10 : 0) + (a.needPromo ? 800 : 0);
      const vb = (b[b2.tr][b2.tc] ? (this.VAL[this.pieceType(b[b2.tr][b2.tc])] || 100) * 10 : 0) + (b2.needPromo ? 800 : 0);
      return vb - va;
    });
  },

  minimax(b, depth, alpha, beta, maxing, curCol, aiCol, castling, ep) {
    const moves = this.allLegalMoves(b, curCol, castling, ep);
    if (!moves.length) {
      if (this.inCheck(b, curCol)) return maxing ? (-90000 - depth * 100) : (90000 + depth * 100);
      return 0;
    }
    if (depth === 0 || Date.now() > this._aiDeadline) return this.evalBoard(b, aiCol);
    const ordered = this.orderMoves(b, moves);
    const nextCol = curCol === 'w' ? 'b' : 'w';
    if (maxing) {
      let best = -999999;
      for (const m of ordered) {
        const nb = this.applyMoveSim(b, m.needPromo ? { ...m, promo: 'q' } : m);
        best = Math.max(best, this.minimax(nb, depth - 1, alpha, beta, false, nextCol, aiCol, castling, null));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = 999999;
      for (const m of ordered) {
        const nb = this.applyMoveSim(b, m.needPromo ? { ...m, promo: 'q' } : m);
        best = Math.min(best, this.minimax(nb, depth - 1, alpha, beta, true, nextCol, aiCol, castling, null));
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
      return best;
    }
  },

  aiMove() {
    const aiCol = this.aiColor();
    const moves = this.allLegalMoves(this.board, aiCol, this.castling, this.ep);
    if (!moves.length) return;
    const lvl = State.aiLevel || 'menengah';
    let pick = moves[0];
    if (lvl === 'mudah' && Math.random() < 0.55) {
      pick = moves[Math.floor(Math.random() * moves.length)];
    } else {
      const depth = lvl === 'mudah' ? 1 : (lvl === 'menengah' ? 2 : 3);
      const budget = lvl === 'extrim' ? 680 : (lvl === 'sulit' ? 480 : 280);
      this._aiDeadline = Date.now() + budget;
      const ordered = this.orderMoves(this.board, moves);
      const opp = aiCol === 'w' ? 'b' : 'w';
      let best = -999999;
      for (const m of ordered) {
        const nb = this.applyMoveSim(this.board, m.needPromo ? { ...m, promo: 'q' } : m);
        const jitter = lvl === 'mudah' ? Math.random() * 45 : (lvl === 'menengah' ? Math.random() * 14 : 0);
        const sc = this.minimax(nb, depth - 1, -999999, 999999, false, opp, aiCol, this.castling, null) + jitter;
        if (sc > best) { best = sc; pick = m; }
      }
    }
    this.execMove(pick.needPromo ? { ...pick, promo: 'q' } : pick);
  },

  /* =========================================================
     RENDER PAPAN KAYU 3D SLAB & BIDAK STAUNTON 3D GLOSSY
     ========================================================= */
  rRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
  },

  buildBoardCache(W) {
    const flip = this.isFlipped();
    const key = `${W}_${flip ? 1 : 0}`;
    if (this._boardCache && this._boardCacheKey === key) return;
    const off = document.createElement('canvas'); off.width = W; off.height = W;
    const ctx = off.getContext('2d');
    const { pad, padY, inner, cell, slabH, faceH } = this.boardMetrics(W);

    // Ketebalan kayu 3D bawah
    this.rRect(ctx, 0, faceH - 22, W, slabH + 22, 18);
    const slG = ctx.createLinearGradient(0, faceH - 4, 0, W);
    slG.addColorStop(0, '#2b1307'); slG.addColorStop(1, '#110602');
    ctx.fillStyle = slG; ctx.fill();

    // Bingkai kayu kenari 3D
    this.rRect(ctx, 0, 0, W, faceH, 18);
    const frG = ctx.createLinearGradient(0, 0, W, faceH);
    frG.addColorStop(0, '#5c2c12'); frG.addColorStop(0.5, '#3b1a09'); frG.addColorStop(1, '#1c0b03');
    ctx.fillStyle = frG; ctx.fill();
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3;
    this.rRect(ctx, pad - 5, padY - 5, inner + 10, inner + 10, 6); ctx.stroke();

    for (let dr = 0; dr < 8; dr++) for (let dc = 0; dc < 8; dc++) {
      const r = flip ? 7 - dr : dr, c = flip ? 7 - dc : dc;
      const isLight = (r + c) % 2 === 0;
      const x = pad + dc * cell, y = padY + dr * cell;
      const sg = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (isLight) { sg.addColorStop(0, '#f5e4c3'); sg.addColorStop(1, '#e1c593'); }
      else { sg.addColorStop(0, '#9b6438'); sg.addColorStop(1, '#714320'); }
      ctx.fillStyle = sg; ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }

    // Label Koordinat a-h & 1-8 (ikut berputar sesuai sisi pemain)
    ctx.font = `800 ${Math.round(cell * 0.17)}px "Plus Jakarta Sans",sans-serif`;
    const files = 'abcdefgh';
    for (let i = 0; i < 8; i++) {
      const fIdx = flip ? 7 - i : i;
      const rNum = flip ? i + 1 : 8 - i;
      ctx.fillStyle = 'rgba(254,240,138,0.75)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(files[fIdx], pad + i * cell + cell / 2, padY + inner + (faceH - (padY + inner)) / 2 + 1);
      ctx.fillText(String(rNum), pad / 2, padY + i * cell + cell / 2);
    }

    this._boardCache = off; this._boardCacheKey = key;
  },

  drawStauntonPiece(ctx, x, y, p, cell, lift = 0) {
    const isW = this.pieceColor(p) === 'w', t = this.pieceType(p);
    const sc = cell / 100;
    ctx.save();
    ctx.translate(x, y);

    // Bayangan jatuh miring & kontak gelap
    ctx.beginPath(); ctx.ellipse(4 * sc + lift * 0.25, 34 * sc, 31 * sc, 11 * sc, 0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 32 * sc, 27 * sc, 9 * sc, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.58)'; ctx.fill();

    ctx.translate(0, -lift);
    ctx.scale(sc, sc);

    const bodyG = ctx.createLinearGradient(-26, -36, 26, 28);
    if (isW) {
      bodyG.addColorStop(0, '#ffffff'); bodyG.addColorStop(0.35, '#f8fafc');
      bodyG.addColorStop(0.75, '#cbd5e1'); bodyG.addColorStop(1, '#64748b');
    } else {
      bodyG.addColorStop(0, '#64748b'); bodyG.addColorStop(0.28, '#334155');
      bodyG.addColorStop(0.68, '#0f172a'); bodyG.addColorStop(1, '#020617');
    }
    const strokeCol = isW ? '#334155' : '#eab308';
    const rimHi = isW ? 'rgba(255,255,255,0.9)' : 'rgba(253,224,71,0.5)';

    ctx.fillStyle = bodyG; ctx.strokeStyle = strokeCol; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';

    // Alas bundar 3D semua bidak
    const drawBase = (w = 26) => {
      ctx.beginPath(); ctx.ellipse(0, 29, w, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 24, w - 3, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    };

    if (t === 'p') {
      drawBase(22);
      ctx.beginPath(); ctx.moveTo(-16, 23); ctx.quadraticCurveTo(-10, 4, -8, -8); ctx.lineTo(8, -8); ctx.quadraticCurveTo(10, 4, 16, 23); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -8, 12, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -21, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (t === 'r') {
      drawBase(25);
      ctx.beginPath(); ctx.moveTo(-19, 23); ctx.lineTo(-15, -18); ctx.lineTo(15, -18); ctx.lineTo(19, 23); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-20, -18); ctx.lineTo(-20, -34); ctx.lineTo(-11, -34); ctx.lineTo(-11, -26);
      ctx.lineTo(-5, -26); ctx.lineTo(-5, -34); ctx.lineTo(5, -34); ctx.lineTo(5, -26);
      ctx.lineTo(11, -26); ctx.lineTo(11, -34); ctx.lineTo(20, -34); ctx.lineTo(20, -18); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (t === 'n') {
      drawBase(25);
      ctx.beginPath();
      ctx.moveTo(-18, 23); ctx.bezierCurveTo(-20, 4, -14, -14, -18, -24);
      ctx.bezierCurveTo(-14, -34, -2, -40, 8, -34);
      ctx.lineTo(21, -18); ctx.quadraticCurveTo(22, -10, 14, -8);
      ctx.lineTo(4, -12); ctx.bezierCurveTo(6, 2, 16, 12, 18, 23); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = isW ? '#0f172a' : '#fde047';
      ctx.beginPath(); ctx.arc(5, -24, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (t === 'b') {
      drawBase(24);
      ctx.beginPath(); ctx.moveTo(-17, 23); ctx.quadraticCurveTo(-12, 2, -9, -12); ctx.lineTo(9, -12); ctx.quadraticCurveTo(12, 2, 17, 23); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -12, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -39); ctx.bezierCurveTo(16, -32, 15, -16, 0, -13); ctx.bezierCurveTo(-15, -16, -16, -32, 0, -39); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = isW ? '#475569' : '#fde047'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-4, -29); ctx.lineTo(6, -19); ctx.stroke();
      ctx.fillStyle = bodyG; ctx.strokeStyle = strokeCol;
      ctx.beginPath(); ctx.arc(0, -41, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (t === 'q') {
      drawBase(26);
      ctx.beginPath(); ctx.moveTo(-19, 23); ctx.quadraticCurveTo(-13, 0, -11, -18); ctx.lineTo(11, -18); ctx.quadraticCurveTo(13, 0, 19, 23); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(-22, -36); ctx.lineTo(-9, -24); ctx.lineTo(0, -41); ctx.lineTo(9, -24); ctx.lineTo(22, -36); ctx.lineTo(18, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (const [bx, by] of [[-22,-37],[0,-42],[22,-37]]) {
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    } else if (t === 'k') {
      drawBase(27);
      ctx.beginPath(); ctx.moveTo(-20, 23); ctx.quadraticCurveTo(-14, 0, -12, -20); ctx.lineTo(12, -20); ctx.quadraticCurveTo(14, 0, 20, 23); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -20, 15, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Salib mahkota emas
      ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6;
      ctx.fillRect(-3.2, -45, 6.4, 21); ctx.strokeRect(-3.2, -45, 6.4, 21);
      ctx.fillRect(-10, -39, 20, 6.2); ctx.strokeRect(-10, -39, 20, 6.2);
    }

    // Kilau highlight tipis
    ctx.strokeStyle = rimHi; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 24, 18, 4.2, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.restore();
  },

  draw() {
    this.fitBoard();
    const cv = document.getElementById('chessCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);
    const { pad, padY, cell } = this.boardMetrics(W);
    const flip = this.isFlipped();
    const sqRect = (r, c) => [pad + (flip ? 7 - c : c) * cell, padY + (flip ? 7 - r : r) * cell];

    // Sorotan langkah terakhir
    if (this.lastMove) {
      for (const [r, c] of [[this.lastMove.fr, this.lastMove.fc], [this.lastMove.tr, this.lastMove.tc]]) {
        const [x, y] = sqRect(r, c);
        ctx.fillStyle = 'rgba(250,204,21,0.34)';
        ctx.fillRect(x, y, cell, cell);
      }
    }

    // Sorotan Raja sedang Skak
    if (this.inCheck(this.board, this.turn)) {
      const kp = this.findKing(this.board, this.turn);
      if (kp) {
        const [x, y] = sqRect(kp[0], kp[1]);
        const rg = ctx.createRadialGradient(x + cell / 2, y + cell / 2, 6, x + cell / 2, y + cell / 2, cell * 0.65);
        rg.addColorStop(0, 'rgba(239,68,68,0.82)'); rg.addColorStop(1, 'rgba(239,68,68,0.12)');
        ctx.fillStyle = rg; ctx.fillRect(x, y, cell, cell);
      }
    }

    // Sorotan petak terpilih & langkah sah
    if (this.selected) {
      const [x, y] = sqRect(this.selected[0], this.selected[1]);
      ctx.fillStyle = 'rgba(56,189,248,0.42)'; ctx.fillRect(x, y, cell, cell);
      for (const m of this.legalMoves) {
        const [tx, ty] = this.rcToXY(m.tr, m.tc, W);
        if (m.cap) {
          ctx.beginPath(); ctx.arc(tx, ty, cell * 0.43, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(244,63,94,0.88)'; ctx.lineWidth = 6; ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(tx, ty, cell * 0.16, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56,189,248,0.85)'; ctx.fill();
        }
      }
    }

    // Gambar bidak statis (urut atas->bawah untuk depth 3D alami)
    for (let dr = 0; dr < 8; dr++) for (let dc = 0; dc < 8; dc++) {
      const r = flip ? 7 - dr : dr, c = flip ? 7 - dc : dc;
      const p = this.board[r][c]; if (!p) continue;
      if (this._anim && this._anim.tr === r && this._anim.tc === c) continue;
      const [x, y] = this.rcToXY(r, c, W);
      const isSel = this.selected && this.selected[0] === r && this.selected[1] === c;
      this.drawStauntonPiece(ctx, x, y, p, cell, isSel ? 9 : 0);
    }

    // Bidak meluncur animasi di lapisan paling atas
    if (this._anim) {
      const t = Math.min(1, (performance.now() - this._anim.start) / this._anim.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const [x1, y1] = this.rcToXY(this._anim.fr, this._anim.fc, W);
      const [x2, y2] = this.rcToXY(this._anim.tr, this._anim.tc, W);
      this.drawStauntonPiece(ctx, x1 + (x2 - x1) * ease, y1 + (y2 - y1) * ease, this._anim.piece, cell, Math.sin(t * Math.PI) * 18);
    }
  },

  capGlyph(p) {
    return { p:'♟', n:'♞', b:'♝', r:'♜', q:'♛', k:'♚', P:'♙', N:'♘', B:'♗', R:'♖', Q:'♕', K:'♔' }[p] || '';
  },

  updateHud() {
    const myCol = this.myColor(), oppCol = myCol === 'w' ? 'b' : 'w';
    const myS = this.mySeat(), oppS = 1 - myS;
    const inRoom = Boolean(this.online && State.roomCode);

    const set = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
    set('chRndBadge', `Ronde ${State.roundNumber}`);
    set('chMeName', this.seatName(myS));
    set('chOppName', this.seatName(oppS));

    const bMe = document.getElementById('chMeBadge'), bOpp = document.getElementById('chOppBadge');
    if (bMe) { bMe.className = 'ch-badge-col ' + myCol; bMe.textContent = myCol === 'w' ? '⬜ Putih' : '⬛ Hitam'; }
    if (bOpp) { bOpp.className = 'ch-badge-col ' + oppCol; bOpp.textContent = oppCol === 'w' ? '⬜ Putih' : '⬛ Hitam'; }

    set('chMeCaps', (this.captured[myCol] || []).map(p => this.capGlyph(p)).join(''));
    set('chOppCaps', (this.captured[oppCol] || []).map(p => this.capGlyph(p)).join(''));

    document.getElementById('chMeBar')?.classList.toggle('active', !this.over && this.turn === myCol);
    document.getElementById('chMeBar')?.classList.toggle('in-room', inRoom);
    document.getElementById('chOppBar')?.classList.toggle('active', !this.over && this.turn === oppCol);

    const bS = document.getElementById('chBtnSync'), bI = document.getElementById('chBtnInv'), bSh = document.getElementById('chBtnShr');
    if (bS) { bS.style.display = inRoom ? 'inline-flex' : 'none'; const q = window.Net?.netQuality || 'good'; bS.textContent = q === 'good' ? '🟢' : (q === 'slow' ? '🟡' : '🔴'); }
    if (bI) bI.style.display = (inRoom && State.isHost) ? 'inline-flex' : 'none';
    if (bSh) bSh.style.display = inRoom ? 'inline-flex' : 'none';

    const activeName = this.seatName(this.activeSeat());
    const turnTxt = this._waitingNet
      ? '⏳ Mengirim langkah...'
      : `${this.turn === 'w' ? '⬜' : '⬛'} Giliran: ${activeName} (${this.turn === 'w' ? 'Putih' : 'Hitam'})`;
    set('chTopTurn', turnTxt);
    const at = document.getElementById('arenaTurnInfo'); if (at) at.textContent = turnTxt;
    const si = document.getElementById('chSideStatus');
    if (si) si.innerHTML = `<strong>${turnTxt}</strong><br><span style="color:#94a3b8">Putih: ${this.seatName(this.whiteSeat)} • Hitam: ${this.seatName(1 - this.whiteSeat)}</span>`;
  },

  syncNames() { this.updateHud(); this.draw(); },

  snapshot() {
    return {
      board: this.board, turn: this.turn, whiteSeat: this.whiteSeat,
      castling: this.castling, ep: this.ep, lastMove: this.lastMove,
      captured: this.captured, over: this.over, turnSeq: this.turnSeq
    };
  },

  syncIfHost() {
    if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() });
  },

  applySnapshot(s) {
    if (!s) return;
    this._waitingNet = false; clearTimeout(this._netUnlockTimer);
    this.board = s.board || this.board;
    this.turn = s.turn || 'w';
    const prevWhite = this.whiteSeat;
    if (typeof s.whiteSeat === 'number') {
      this.whiteSeat = s.whiteSeat;
      this._prevWhiteSeat = s.whiteSeat;
    }
    this.castling = s.castling || this.castling;
    this.ep = s.ep || null;
    this.captured = s.captured || this.captured;
    this.over = !!s.over;
    this.turnSeq = Number(s.turnSeq || this.turnSeq);
    this.selected = null; this.legalMoves = [];

    if (!s.lastMove) {
      this._lastMoveId = 0;
      this.lastMove = null;
      this._anim = null;
      if (prevWhite !== this.whiteSeat) {
        const myC = this.myColor();
        UI.toast(myC === 'w' ? '⬜ Ronde baru: Kamu main PUTIH (jalan duluan)!' : '⬛ Ronde baru: Kamu main HITAM!');
      }
      this.draw();
    } else if (s.lastMove.id && s.lastMove.id !== this._lastMoveId) {
      this._lastMoveId = s.lastMove.id;
      this.lastMove = s.lastMove;
      this.startAnim(s.lastMove.fr, s.lastMove.fc, s.lastMove.tr, s.lastMove.tc, s.lastMove.piece);
    } else {
      this.lastMove = s.lastMove;
      this.draw();
    }
    this.updateHud();
  }
};

/* QP_TURBO_V4_START */
Object.assign(ChessGame, {
  _optMoveSig: '',

  startAnim(fr, fc, tr, tc, piece) {
    this._anim = { fr, fc, tr, tc, piece, start: performance.now(), dur: 140 };
    cancelAnimationFrame(this._raf);
    const step = (now) => {
      if (!this._anim || (now - this._anim.start) >= this._anim.dur) { this._anim = null; this.draw(); return; }
      this.draw();
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  },

  dispatchMove(m) {
    this.selected = null; this.legalMoves = [];
    if (this.online && !State.isHost) {
      // Optimistic move 0ms: langsung jalan mulus di layar sendiri sambil dikirim lewat P2P!
      const cap = this.board[m.tr][m.tc] || (m.epCap ? this.board[m.epCap[0]][m.epCap[1]] : '');
      this.board = this.applyMoveSim(this.board, m);
      if (cap) SFX.capture(); else SFX.move();
      const fp = this.board[m.tr][m.tc];
      this.lastMove = { id: this._lastMoveId, fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, piece: fp };
      this._optMoveSig = `${m.fr}_${m.fc}_${m.tr}_${m.tc}`;
      this.startAnim(m.fr, m.fc, m.tr, m.tc, fp);
      this.setWaitNetLock(3800);
      Net.broadcast({ type: 'ACTION', payload: { act: 'MOVE', fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, promo: m.promo || '', seat: this.mySeat(), turnSeq: this.turnSeq } });
      return;
    }
    this.execMove(m);
  },

  draw() {
    const cv = document.getElementById('chessCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);
    const { pad, padY, cell } = this.boardMetrics(W);
    const flip = this.isFlipped();
    const sqRect = (r, c) => [pad + (flip ? 7 - c : c) * cell, padY + (flip ? 7 - r : r) * cell];

    if (this.lastMove) {
      for (const [r, c] of [[this.lastMove.fr, this.lastMove.fc], [this.lastMove.tr, this.lastMove.tc]]) {
        const [x, y] = sqRect(r, c);
        ctx.fillStyle = 'rgba(250,204,21,0.34)'; ctx.fillRect(x, y, cell, cell);
      }
    }
    if (this.inCheck(this.board, this.turn)) {
      const kp = this.findKing(this.board, this.turn);
      if (kp) {
        const [x, y] = sqRect(kp[0], kp[1]);
        const rg = ctx.createRadialGradient(x + cell / 2, y + cell / 2, 6, x + cell / 2, y + cell / 2, cell * 0.65);
        rg.addColorStop(0, 'rgba(239,68,68,0.82)'); rg.addColorStop(1, 'rgba(239,68,68,0.12)');
        ctx.fillStyle = rg; ctx.fillRect(x, y, cell, cell);
      }
    }
    if (this.selected) {
      const [x, y] = sqRect(this.selected[0], this.selected[1]);
      ctx.fillStyle = 'rgba(56,189,248,0.42)'; ctx.fillRect(x, y, cell, cell);
      for (const m of this.legalMoves) {
        const [tx, ty] = this.rcToXY(m.tr, m.tc, W);
        if (m.cap) { ctx.beginPath(); ctx.arc(tx, ty, cell * 0.43, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(244,63,94,0.88)'; ctx.lineWidth = 6; ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(tx, ty, cell * 0.16, 0, Math.PI * 2); ctx.fillStyle = 'rgba(56,189,248,0.85)'; ctx.fill(); }
      }
    }
    for (let dr = 0; dr < 8; dr++) for (let dc = 0; dc < 8; dc++) {
      const r = flip ? 7 - dr : dr, c = flip ? 7 - dc : dc;
      const p = this.board[r][c]; if (!p) continue;
      if (this._anim && this._anim.tr === r && this._anim.tc === c) continue;
      const [x, y] = this.rcToXY(r, c, W);
      this.drawStauntonPiece(ctx, x, y, p, cell, (this.selected && this.selected[0] === r && this.selected[1] === c) ? 9 : 0);
    }
    if (this._anim) {
      const t = Math.min(1, (performance.now() - this._anim.start) / this._anim.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const [x1, y1] = this.rcToXY(this._anim.fr, this._anim.fc, W);
      const [x2, y2] = this.rcToXY(this._anim.tr, this._anim.tc, W);
      this.drawStauntonPiece(ctx, x1 + (x2 - x1) * ease, y1 + (y2 - y1) * ease, this._anim.piece, cell, Math.sin(t * Math.PI) * 16);
    }
  },

  applySnapshot(s) {
    if (!s) return;
    this._waitingNet = false; clearTimeout(this._netUnlockTimer);
    this.board = s.board || this.board;
    this.turn = s.turn || 'w';
    const prevWhite = this.whiteSeat;
    if (typeof s.whiteSeat === 'number') { this.whiteSeat = s.whiteSeat; this._prevWhiteSeat = s.whiteSeat; }
    this.castling = s.castling || this.castling;
    this.ep = s.ep || null;
    this.captured = s.captured || this.captured;
    this.over = !!s.over;
    this.turnSeq = Number(s.turnSeq || this.turnSeq);
    this.selected = null; this.legalMoves = [];

    if (!s.lastMove) {
      this._lastMoveId = 0; this.lastMove = null; this._anim = null; this._optMoveSig = '';
      if (prevWhite !== this.whiteSeat) {
        UI.toast(this.myColor() === 'w' ? '⬜ Ronde baru: Kamu main PUTIH (jalan duluan)!' : '⬛ Ronde baru: Kamu main HITAM!');
      }
      this.draw();
    } else if (s.lastMove.id && s.lastMove.id !== this._lastMoveId) {
      this._lastMoveId = s.lastMove.id; this.lastMove = s.lastMove;
      const sig = `${s.lastMove.fr}_${s.lastMove.fc}_${s.lastMove.tr}_${s.lastMove.tc}`;
      if (sig === this._optMoveSig) {
        this._optMoveSig = '';
        this.draw();
      } else {
        this.startAnim(s.lastMove.fr, s.lastMove.fc, s.lastMove.tr, s.lastMove.tc, s.lastMove.piece);
      }
    } else {
      this.lastMove = s.lastMove;
      this.draw();
    }
    this.updateHud();
  }
});
/* QP_TURBO_V4_END */

window.ChessGame = ChessGame;
if (window.GameModules) GameModules.register('catur', ChessGame);
