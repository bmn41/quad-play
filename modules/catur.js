/* =========================================================
   MODUL GAME 6: CATUR 3D MODERN (STAUNTON 3D + AI + ONLINE)
   - Aturan Penuh: Rokade, En Passant, Promosi, Skak, Skakmat, Pat
   - 3 Tema Papan 3D (Mahoni Emas, Marmer Biru, Zamrud Royal)
   - AI Alpha-Beta Minimax + Piece-Square Tables (4 Level)
   - Terintegrasi Penuh dengan Room Online, Chat & Voice Chat
   ========================================================= */
const ChessGame = {
  title: 'CATUR 3D',
  board: [],
  turn: 'w', // 'w' = Putih (Host/Kamu), 'b' = Hitam (Tamu/AI)
  castle: { wK: true, wQ: true, bK: true, bQ: true },
  ep: null, // [r, c] target en passant
  halfMove: 0,
  selected: null,
  validMoves: [],
  captured: { w: [], b: [] }, // w = bidak hitam yg dimakan putih, b = bidak putih yg dimakan hitam
  pendingPromo: null, // { fr, fc, tr, tc, move }
  over: false,
  drawText: '',
  online: false,
  themeId: 'mahogany',
  _boardCache: null,
  _boardCacheKey: '',
  _raf: null,
  _aiTimer: null,
  _aiDeadline: 0,
  _anim: null,
  _fx: [],
  _lastMove: null,
  _lastMoveId: 0,

  THEMES: {
    mahogany: {
      name: 'Mahoni',
      frame1: '#5a280c', frame2: '#3b1806', frame3: '#1d0a02',
      light1: '#fef3c7', light2: '#e7c891',
      dark1: '#9a5425', dark2: '#6b3410',
      coord: '#fde68a'
    },
    marble: {
      name: 'Marmer',
      frame1: '#1e3a8a', frame2: '#0f172a', frame3: '#020617',
      light1: '#f8fafc', light2: '#cbd5e1',
      dark1: '#3b82f6', dark2: '#1d4ed8',
      coord: '#bae6fd'
    },
    emerald: {
      name: 'Zamrud',
      frame1: '#065f46', frame2: '#064e3b', frame3: '#022c22',
      light1: '#ecfdf5', light2: '#bbf7d0',
      dark1: '#15803d', dark2: '#14532d',
      coord: '#a7f3d0'
    }
  },

  VAL: { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 },
  PST: {
    p: [
      [0,0,0,0,0,0,0,0],[50,50,50,50,50,50,50,50],[10,10,20,30,30,20,10,10],
      [5,5,10,27,27,10,5,5],[0,0,0,24,24,0,0,0],[5,-5,-10,0,0,-10,-5,5],
      [5,10,10,-20,-20,10,10,5],[0,0,0,0,0,0,0,0]
    ],
    n: [
      [-50,-40,-30,-30,-30,-30,-40,-50],[-40,-20,0,0,0,0,-20,-40],[-30,0,10,15,15,10,0,-30],
      [-30,5,15,20,20,15,5,-30],[-30,0,15,20,20,15,0,-30],[-30,5,10,15,15,10,5,-30],
      [-40,-20,0,5,5,0,-20,-40],[-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
      [-20,-10,-10,-10,-10,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,10,10,5,0,-10],
      [-10,5,5,10,10,5,5,-10],[-10,0,10,10,10,10,0,-10],[-10,10,10,10,10,10,10,-10],
      [-10,5,0,0,0,0,5,-10],[-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
      [0,0,0,0,0,0,0,0],[5,10,10,10,10,10,10,5],[-5,0,0,0,0,0,0,-5],
      [-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],
      [-5,0,0,0,0,0,0,-5],[0,0,0,5,5,0,0,0]
    ],
    q: [
      [-20,-10,-10,-5,-5,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,5,5,5,0,-10],
      [-5,0,5,5,5,5,0,-5],[0,0,5,5,5,5,0,-5],[-10,5,5,5,5,5,0,-10],
      [-10,0,5,0,0,0,0,-10],[-20,-10,-10,-5,-5,-10,-10,-20]
    ],
    k: [
      [-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],[-20,-30,-30,-40,-40,-30,-30,-20],[-10,-20,-20,-20,-20,-20,-20,-10],
      [20,20,0,0,0,0,20,20],[20,30,10,0,0,10,30,20]
    ]
  },

  destroy() {
    clearTimeout(this._aiTimer);
    cancelAnimationFrame(this._raf);
    this._anim = null;
    this._fx = [];
    this.pendingPromo = null;
  },

  injectStyles() {
    if (document.getElementById('chess3dStyle')) return;
    const st = document.createElement('style');
    st.id = 'chess3dStyle';
    st.textContent = `
      .chess-cap-bar{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:.78rem;padding:4px 8px;border-radius:10px;background:rgba(15,23,42,.72);border:1px solid var(--border);min-height:28px}
      .chess-cap-icons{letter-spacing:1px;font-size:.88rem;line-height:1}
      .chess-promo-bg{position:absolute;inset:0;background:rgba(3,7,18,.78);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;z-index:35;border-radius:18px}
      .chess-promo-card{background:linear-gradient(165deg,#1e293b,#090f24);border:2px solid #fde047;border-radius:18px;padding:16px;text-align:center;box-shadow:0 18px 42px rgba(0,0,0,.75);width:min(300px,90%)}
      .chess-promo-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}
      .chess-promo-btn{border:2px solid rgba(255,255,255,.35);border-radius:12px;padding:10px 4px;background:linear-gradient(180deg,#334155,#0f172a);color:#fff;font-size:1.5rem;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;transition:transform .12s,border-color .12s}
      .chess-promo-btn:hover,.chess-promo-btn:active{transform:scale(1.06);border-color:#fde047}
      .chess-promo-btn span{font-size:.62rem;font-weight:800;color:#fde68a}
    `;
    document.head.appendChild(st);
  },

  colorOf(p) {
    if (!p) return null;
    return p === p.toUpperCase() ? 'w' : 'b';
  },
  isFlipped() {
    return this.online && State.seatIndex === 1;
  },
  myColor() {
    return this.isFlipped() ? 'b' : 'w';
  },
  inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  },
  playerName(col) {
    if (this.online) {
      return col === 'w'
        ? (State.roomPlayers[0]?.nick || 'Host (Putih)')
        : (State.roomPlayers[1]?.nick || 'Menunggu Lawan...');
    }
    return col === 'w' ? (State.user?.nickname || 'Kamu (Putih)') : `AI (${this.aiTierLabel()})`;
  },
  aiTierLabel() {
    return { mudah: 'Pemula', menengah: 'Menengah', sulit: 'Master', extrim: 'Grandmaster 🔥' }[State.aiLevel] || 'Menengah';
  },

  init(opts = {}) {
    this.destroy();
    this.injectStyles();
    this.online = !!opts.online;
    const savedTheme = localStorage.getItem('qp_chess_theme');
    if (savedTheme && this.THEMES[savedTheme]) this.themeId = savedTheme;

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
    this.castle = { wK: true, wQ: true, bK: true, bQ: true };
    this.ep = null;
    this.halfMove = 0;
    this.selected = null;
    this.validMoves = [];
    this.captured = { w: [], b: [] };
    this.pendingPromo = null;
    this.over = false;
    this.drawText = '';
    this._anim = null;
    this._fx = [];
    this._lastMove = null;
    this._lastMoveId = 0;

    const ws = document.getElementById('gameWorkspace');
    ws.innerHTML = `
      <div class="board-stage" id="chessBoardStage">
        <canvas id="chessCanvas" class="board3d" width="760" height="760"></canvas>
        <div id="chessPromoHost"></div>
      </div>
      <div class="side-panel">
        <div class="flex-between">
          <strong>⬜ <span id="chP1Lbl">${this.playerName('w')}</span></strong>
          <strong>⬛ <span id="chP2Lbl">${this.playerName('b')}</span></strong>
        </div>
        <div class="chess-cap-bar">
          <span class="chess-cap-icons" id="chCapW" title="Bidak Hitam yang dimakan Putih">-</span>
          <span id="chMatDiff" class="small-muted" style="font-weight:800;color:#fde047">Seimbang</span>
          <span class="chess-cap-icons" id="chCapB" title="Bidak Putih yang dimakan Hitam">-</span>
        </div>
        <div class="flex-between" style="flex-wrap:wrap">
          <div style="display:flex;gap:5px;align-items:center">
            <span class="small-muted" style="font-weight:800">🎨 Papan:</span>
            ${Object.entries(this.THEMES).map(([id, t]) =>
              `<button type="button" class="btn3d dark sm" id="chTh_${id}" style="padding:4px 8px;font-size:.7rem" onclick="ChessGame.setTheme('${id}')">${t.name}</button>`
            ).join('')}
          </div>
          <button type="button" id="chResignBtn" class="btn3d rose sm" style="padding:4px 9px;font-size:.72rem" onclick="ChessGame.requestResign()">🏳️ Menyerah</button>
        </div>
        <div id="chStatusNote" class="small-muted">
          Putih jalan duluan • Rokade, En Passant &amp; Promosi aktif penuh.
        </div>
        <button type="button" id="chDrawNextBtn" class="btn3d emerald sm" style="display:none;width:100%" onclick="App.nextRoundFromModal()">🔄 Mulai Ronde Berikutnya</button>
      </div>`;

    document.getElementById('chessCanvas').addEventListener('pointerdown', e => this.onClick(e));
    this.buildBoardCache(760);
    this.updateThemeBtns();
    this.draw();
    this.updateHud();
  },

  setTheme(id) {
    if (!this.THEMES[id]) return;
    this.themeId = id;
    localStorage.setItem('qp_chess_theme', id);
    this._boardCache = null;
    SFX.click();
    this.updateThemeBtns();
    this.draw();
  },

  updateThemeBtns() {
    Object.keys(this.THEMES).forEach(id => {
      const b = document.getElementById('chTh_' + id);
      if (b) b.style.borderColor = id === this.themeId ? '#fde047' : 'var(--border)';
    });
  },

  /* =========================================================
     MESIN ATURAN CATUR PENUH (LEGAL MOVES, SKAK, ROKADE, EP)
     ========================================================= */
  findKing(b, color) {
    const target = color === 'w' ? 'K' : 'k';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (b[r][c] === target) return [r, c];
      }
    }
    return null;
  },

  isSquareAttacked(b, r, c, byColor) {
    // 1. Serangan Pion
    const pChar = byColor === 'w' ? 'P' : 'p';
    const pr = byColor === 'w' ? r + 1 : r - 1;
    if (this.inBounds(pr, c - 1) && b[pr][c - 1] === pChar) return true;
    if (this.inBounds(pr, c + 1) && b[pr][c + 1] === pChar) return true;

    // 2. Serangan Kuda
    const nChar = byColor === 'w' ? 'N' : 'n';
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr = r + dr, nc = c + dc;
      if (this.inBounds(nr, nc) && b[nr][nc] === nChar) return true;
    }

    // 3. Serangan Raja
    const kChar = byColor === 'w' ? 'K' : 'k';
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (this.inBounds(nr, nc) && b[nr][nc] === kChar) return true;
      }
    }

    // 4. Garis Lurus (Benteng / Menteri)
    const rChar = byColor === 'w' ? 'R' : 'r';
    const qChar = byColor === 'w' ? 'Q' : 'q';
    for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      let nr = r + dr, nc = c + dc;
      while (this.inBounds(nr, nc)) {
        const v = b[nr][nc];
        if (v) {
          if (v === rChar || v === qChar) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }

    // 5. Diagonal (Gajah / Menteri)
    const bChar = byColor === 'w' ? 'B' : 'b';
    for (const [dr, dc] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
      let nr = r + dr, nc = c + dc;
      while (this.inBounds(nr, nc)) {
        const v = b[nr][nc];
        if (v) {
          if (v === bChar || v === qChar) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    return false;
  },

  inCheck(b, color) {
    const kPos = this.findKing(b, color);
    if (!kPos) return false;
    return this.isSquareAttacked(b, kPos[0], kPos[1], color === 'w' ? 'b' : 'w');
  },

  applyMoveOnState(st, m) {
    const nb = st.board.map(row => row.slice());
    const nc = { ...st.castle };
    const p = nb[m.fr][m.fc];
    const col = this.colorOf(p);
    const low = p.toLowerCase();
    let capturedPiece = nb[m.tr][m.tc] || '';
    let nextEp = null;

    nb[m.fr][m.fc] = '';
    if (m.ep) {
      capturedPiece = nb[m.fr][m.tc];
      nb[m.fr][m.tc] = '';
    }
    if (m.castle === 'K') {
      nb[m.tr][5] = nb[m.tr][7];
      nb[m.tr][7] = '';
    } else if (m.castle === 'Q') {
      nb[m.tr][3] = nb[m.tr][0];
      nb[m.tr][0] = '';
    }

    let placed = p;
    if (low === 'p' && (m.tr === 0 || m.tr === 7)) {
      const pr = (m.promo || 'Q').toUpperCase();
      placed = col === 'w' ? pr : pr.toLowerCase();
    }
    nb[m.tr][m.tc] = placed;

    if (low === 'p' && Math.abs(m.tr - m.fr) === 2) {
      nextEp = [(m.fr + m.tr) / 2, m.fc];
    }

    // Update hak rokade (jika raja/benteng bergerak atau benteng di pojok dimakan)
    if (p === 'K') { nc.wK = false; nc.wQ = false; }
    if (p === 'k') { nc.bK = false; nc.bQ = false; }
    if ((m.fr === 7 && m.fc === 0) || (m.tr === 7 && m.tc === 0)) nc.wQ = false;
    if ((m.fr === 7 && m.fc === 7) || (m.tr === 7 && m.tc === 7)) nc.wK = false;
    if ((m.fr === 0 && m.fc === 0) || (m.tr === 0 && m.tc === 0)) nc.bQ = false;
    if ((m.fr === 0 && m.fc === 7) || (m.tr === 0 && m.tc === 7)) nc.bK = false;

    return { board: nb, castle: nc, ep: nextEp, captured: capturedPiece, placed };
  },

  genLegalMoves(st, color) {
    const b = st.board;
    const opp = color === 'w' ? 'b' : 'w';
    const pseudo = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p || this.colorOf(p) !== color) continue;
        const low = p.toLowerCase();

        if (low === 'p') {
          const dir = color === 'w' ? -1 : 1;
          const startR = color === 'w' ? 6 : 1;
          const promoR = color === 'w' ? 0 : 7;
          const r1 = r + dir;
          if (this.inBounds(r1, c) && !b[r1][c]) {
            pseudo.push({ fr: r, fc: c, tr: r1, tc: c, isPromo: r1 === promoR });
            const r2 = r + dir * 2;
            if (r === startR && !b[r2][c]) {
              pseudo.push({ fr: r, fc: c, tr: r2, tc: c });
            }
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (!this.inBounds(r1, nc)) continue;
            if (b[r1][nc] && this.colorOf(b[r1][nc]) === opp) {
              pseudo.push({ fr: r, fc: c, tr: r1, tc: nc, cap: true, isPromo: r1 === promoR });
            } else if (st.ep && st.ep[0] === r1 && st.ep[1] === nc) {
              pseudo.push({ fr: r, fc: c, tr: r1, tc: nc, cap: true, ep: true });
            }
          }
        } else if (low === 'n') {
          for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
            const nr = r + dr, nc = c + dc;
            if (!this.inBounds(nr, nc)) continue;
            if (!b[nr][nc] || this.colorOf(b[nr][nc]) === opp) {
              pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, cap: !!b[nr][nc] });
            }
          }
        } else if (low === 'b' || low === 'r' || low === 'q') {
          const dirs = low === 'b' ? [[1,1],[1,-1],[-1,1],[-1,-1]]
            : (low === 'r' ? [[1,0],[-1,0],[0,1],[0,-1]] : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]);
          for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (this.inBounds(nr, nc)) {
              const v = b[nr][nc];
              if (!v) {
                pseudo.push({ fr: r, fc: c, tr: nr, tc: nc });
              } else {
                if (this.colorOf(v) === opp) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, cap: true });
                break;
              }
              nr += dr; nc += dc;
            }
          }
        } else if (low === 'k') {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              const nr = r + dr, nc = c + dc;
              if (!this.inBounds(nr, nc)) continue;
              if (!b[nr][nc] || this.colorOf(b[nr][nc]) === opp) {
                pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, cap: !!b[nr][nc] });
              }
            }
          }
          // Rokade
          const homeR = color === 'w' ? 7 : 0;
          if (r === homeR && c === 4 && !this.isSquareAttacked(b, homeR, 4, opp)) {
            const canK = color === 'w' ? st.castle.wK : st.castle.bK;
            const canQ = color === 'w' ? st.castle.wQ : st.castle.bQ;
            const rookChar = color === 'w' ? 'R' : 'r';
            if (canK && b[homeR][7] === rookChar && !b[homeR][5] && !b[homeR][6]
              && !this.isSquareAttacked(b, homeR, 5, opp) && !this.isSquareAttacked(b, homeR, 6, opp)) {
              pseudo.push({ fr: homeR, fc: 4, tr: homeR, tc: 6, castle: 'K' });
            }
            if (canQ && b[homeR][0] === rookChar && !b[homeR][1] && !b[homeR][2] && !b[homeR][3]
              && !this.isSquareAttacked(b, homeR, 3, opp) && !this.isSquareAttacked(b, homeR, 2, opp)) {
              pseudo.push({ fr: homeR, fc: 4, tr: homeR, tc: 2, castle: 'Q' });
            }
          }
        }
      }
    }

    return pseudo.filter(m => {
      const next = this.applyMoveOnState(st, m);
      return !this.inCheck(next.board, color);
    });
  },

  isInsufficientMaterial(b) {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.toLowerCase() !== 'k') pieces.push({ low: p.toLowerCase(), sq: (r + c) % 2 });
      }
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].low === 'b' || pieces[0].low === 'n')) return true;
    if (pieces.length === 2 && pieces[0].low === 'b' && pieces[1].low === 'b' && pieces[0].sq === pieces[1].sq) return true;
    return false;
  },

  /* =========================================================
     INTERAKSI PEMAIN, PROMOSI & MULTIPLAYER
     ========================================================= */
  boardMetrics(W) {
    const pad = Math.round(W * 0.072);
    const inner = W - pad * 2;
    const cell = inner / 8;
    return { pad, inner, cell };
  },

  cellCenter(r, c, W) {
    const { pad, cell } = this.boardMetrics(W);
    const vr = this.isFlipped() ? 7 - r : r;
    const vc = this.isFlipped() ? 7 - c : c;
    return [pad + vc * cell + cell / 2, pad + vr * cell + cell / 2];
  },

  onClick(e) {
    if (this.over || this.pendingPromo) return;
    if (this.online && State.roomPlayers.length < 2) return UI.toast('⏳ Menunggu teman masuk Room...');
    if (!this.online && this.turn === 'b') return;
    if (this.online && this.turn !== this.myColor()) return UI.toast('Tunggu giliranmu!');

    const cv = document.getElementById('chessCanvas');
    const rect = cv.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (cv.width / rect.width);
    const y = (e.clientY - rect.top) * (cv.height / rect.height);
    const { pad, cell } = this.boardMetrics(cv.width);
    let vc = Math.floor((x - pad) / cell);
    let vr = Math.floor((y - pad) / cell);
    if (!this.inBounds(vr, vc)) return;
    const r = this.isFlipped() ? 7 - vr : vr;
    const c = this.isFlipped() ? 7 - vc : vc;

    const chosen = this.validMoves.find(m => m.tr === r && m.tc === c);
    if (chosen) {
      if (chosen.isPromo) {
        this.pendingPromo = chosen;
        this.renderPromoPicker();
        SFX.click();
        return;
      }
      this.dispatchMove(chosen);
      return;
    }

    const p = this.board[r][c];
    if (p && this.colorOf(p) === this.turn) {
      this.selected = [r, c];
      const all = this.genLegalMoves({ board: this.board, castle: this.castle, ep: this.ep }, this.turn);
      this.validMoves = all.filter(m => m.fr === r && m.fc === c);
      SFX.click();
      this.draw();
    } else {
      this.selected = null;
      this.validMoves = [];
      this.draw();
    }
  },

  renderPromoPicker() {
    const host = document.getElementById('chessPromoHost');
    if (!host) return;
    if (!this.pendingPromo) { host.innerHTML = ''; return; }
    const isW = this.turn === 'w';
    const opts = [
      { code: 'Q', icon: isW ? '♕' : '♛', name: 'Menteri' },
      { code: 'R', icon: isW ? '♖' : '♜', name: 'Benteng' },
      { code: 'B', icon: isW ? '♗' : '♝', name: 'Gajah' },
      { code: 'N', icon: isW ? '♘' : '♞', name: 'Kuda' }
    ];
    host.innerHTML = `
      <div class="chess-promo-bg">
        <div class="chess-promo-card">
          <strong style="font-family:var(--font-logo);color:#fde047;font-size:.92rem">👑 PROMOSI PION</strong>
          <div class="chess-promo-grid">
            ${opts.map(o => `
              <button type="button" class="chess-promo-btn" onclick="ChessGame.choosePromo('${o.code}')">
                ${o.icon}<span>${o.name}</span>
              </button>`).join('')}
          </div>
        </div>
      </div>`;
  },

  choosePromo(code) {
    const m = this.pendingPromo;
    this.pendingPromo = null;
    this.renderPromoPicker();
    if (!m) return;
    this.dispatchMove({ ...m, promo: code });
  },

  dispatchMove(m) {
    this.selected = null;
    this.validMoves = [];
    if (this.online && !State.isHost) {
      this.draw();
      Net.broadcast({ type: 'ACTION', payload: { act: 'MOVE', fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, promo: m.promo || 'Q' } });
      return;
    }
    this.execMove(m);
  },

  requestResign() {
    if (this.over) return;
    const myCol = this.myColor();
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'RESIGN', side: myCol } });
      return;
    }
    this.execResign(myCol);
  },

  execResign(loserCol) {
    if (this.over) return;
    this.over = true;
    const winCol = loserCol === 'w' ? 'b' : 'w';
    const winSeat = winCol === 'w' ? 0 : 1;
    const loseSeat = loserCol === 'w' ? 0 : 1;
    const rankings = [
      { seat: winSeat, name: this.playerName(winCol), rank: 1, detail: 'Lawan menyerah 🏳️' },
      { seat: loseSeat, name: this.playerName(loserCol), rank: 2, detail: 'Menyerah' }
    ];
    this.draw(); this.updateHud(); this.syncIfHost();
    App.declareWinner('catur', winSeat, `🏆 ${this.playerName(winCol)} Menang Catur 3D!`, false, rankings);
  },

  handleRemoteAction(p) {
    if (!p || this.over) return;
    if (p.act === 'RESIGN' && (p.side === 'w' || p.side === 'b')) {
      this.execResign(p.side);
      return;
    }
    if (p.act === 'MOVE' && this.turn === 'b') {
      const legal = this.genLegalMoves({ board: this.board, castle: this.castle, ep: this.ep }, 'b');
      const found = legal.find(m => m.fr === p.fr && m.fc === p.fc && m.tr === p.tr && m.tc === p.tc);
      if (found) this.execMove({ ...found, promo: p.promo || 'Q' });
    }
  },

  /* --- ANIMASI GERAK 3D --- */
  triggerMoveAnim(m, pieceChar) {
    const now = performance.now();
    this._anim = {
      fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc,
      piece: pieceChar,
      isKnight: pieceChar.toLowerCase() === 'n',
      isCap: !!m.cap,
      start: now,
      dur: m.cap ? 250 : 190
    };
    if (m.cap) {
      this._fx.push({ r: m.tr, c: m.tc, color: '#fb7185', start: now, dur: 420 });
    }
    this.startFxLoop();
  },

  startFxLoop() {
    cancelAnimationFrame(this._raf);
    const step = (now) => {
      let alive = false;
      if (this._anim) {
        if ((now - this._anim.start) >= this._anim.dur) this._anim = null;
        else alive = true;
      }
      this._fx = this._fx.filter(f => (now - f.start) < f.dur);
      if (this._fx.length > 0) alive = true;
      this.draw();
      if (alive) this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  },

  execMove(m) {
    const mover = this.turn;
    const origPiece = this.board[m.fr][m.fc];
    if (!origPiece) return;

    const next = this.applyMoveOnState({ board: this.board, castle: this.castle, ep: this.ep }, m);
    this.board = next.board;
    this.castle = next.castle;
    this.ep = next.ep;

    if (next.captured) {
      this.captured[mover].push(next.captured);
      this.halfMove = 0;
      SFX.capture();
    } else if (origPiece.toLowerCase() === 'p') {
      this.halfMove = 0;
      SFX.move();
    } else {
      this.halfMove++;
      SFX.move();
    }

    if (m.castle) UI.toast(`🏰 ${this.playerName(mover)} melakukan Rokade!`);
    if (m.isPromo) UI.toast(`👑 Pion ${this.playerName(mover)} promosi!`);

    this._lastMoveId++;
    this._lastMove = {
      id: this._lastMoveId, fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc,
      cap: !!next.captured, piece: next.placed
    };
    this.triggerMoveAnim(this._lastMove, next.placed);

    this.turn = mover === 'w' ? 'b' : 'w';
    this.selected = null;
    this.validMoves = [];

    const oppMoves = this.genLegalMoves({ board: this.board, castle: this.castle, ep: this.ep }, this.turn);
    const oppInCheck = this.inCheck(this.board, this.turn);

    if (oppMoves.length === 0) {
      if (oppInCheck) {
        this.over = true;
        const winSeat = mover === 'w' ? 0 : 1;
        const loseSeat = mover === 'w' ? 1 : 0;
        const rankings = [
          { seat: winSeat, name: this.playerName(mover), rank: 1, detail: '♛ SKAKMAT!' },
          { seat: loseSeat, name: this.playerName(this.turn), rank: 2, detail: 'Raja terjebak Skakmat' }
        ];
        this.draw(); this.updateHud(); this.syncIfHost();
        App.declareWinner('catur', winSeat, `♛ SKAKMAT! ${this.playerName(mover)} Menang Catur 3D!`, false, rankings);
        return;
      } else {
        this.finishAsDraw('🤝 SERI (Pat / Stalemate) — tidak ada langkah legal.');
        return;
      }
    } else if (this.isInsufficientMaterial(this.board) || this.halfMove >= 100) {
      this.finishAsDraw('🤝 SERI — materi tidak cukup untuk Skakmat.');
      return;
    } else if (oppInCheck) {
      SFX.err();
      UI.toast(`⚠️ SKAK! Raja ${this.playerName(this.turn)} terancam!`);
    }

    this.draw();
    this.updateHud();
    this.syncIfHost();

    if (!this.over && !this.online && this.turn === 'b') {
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiMove(); }, 460);
    }
  },

  finishAsDraw(msg) {
    this.over = true;
    this.drawText = msg;
    SFX.win();
    UI.toast(msg);
    this.draw();
    this.updateHud();
    this.syncIfHost();
  },

  /* =========================================================
     AI ALPHA-BETA MINIMAX + PIECE-SQUARE TABLES (4 LEVEL)
     ========================================================= */
  evalBoard(b) {
    let score = 0; // Positif = unggul Hitam (AI), Negatif = unggul Putih
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p) continue;
        const low = p.toLowerCase();
        const isBlack = p === low;
        const pstRow = isBlack ? (7 - r) : r;
        const val = this.VAL[low] + (this.PST[low]?.[pstRow]?.[c] || 0);
        score += isBlack ? val : -val;
      }
    }
    return score;
  },

  orderMoves(b, moves) {
    return moves.slice().sort((a, m2) => {
      const scoreM = (m) => {
        let s = 0;
        const victim = b[m.tr][m.tc];
        const attacker = b[m.fr][m.fc];
        if (victim) s += 10 * (this.VAL[victim.toLowerCase()] || 0) - (this.VAL[attacker.toLowerCase()] || 0);
        if (m.isPromo) s += 850;
        if (m.castle) s += 60;
        if (m.tr >= 2 && m.tr <= 5 && m.tc >= 2 && m.tc <= 5) s += 15;
        return s;
      };
      return scoreM(m2) - scoreM(a);
    });
  },

  minimax(st, depth, alpha, beta, maxing) {
    const color = maxing ? 'b' : 'w';
    const moves = this.genLegalMoves(st, color);
    if (!moves.length) {
      if (this.inCheck(st.board, color)) return maxing ? (-50000 - depth * 100) : (50000 + depth * 100);
      return 0;
    }
    if (depth === 0 || Date.now() > this._aiDeadline) return this.evalBoard(st.board);

    const ordered = this.orderMoves(st.board, moves);
    if (maxing) {
      let best = -999999;
      for (const m of ordered) {
        const nxt = this.applyMoveOnState(st, { ...m, promo: 'Q' });
        const sc = this.minimax({ board: nxt.board, castle: nxt.castle, ep: nxt.ep }, depth - 1, alpha, beta, false);
        if (sc > best) best = sc;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = 999999;
      for (const m of ordered) {
        const nxt = this.applyMoveOnState(st, { ...m, promo: 'Q' });
        const sc = this.minimax({ board: nxt.board, castle: nxt.castle, ep: nxt.ep }, depth - 1, alpha, beta, true);
        if (sc < best) best = sc;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  },

  aiMove() {
    const st = { board: this.board, castle: this.castle, ep: this.ep };
    const moves = this.genLegalMoves(st, 'b');
    if (!moves.length) return;

    const lvl = State.aiLevel || 'menengah';
    const ordered = this.orderMoves(this.board, moves);
    let pick = ordered[0];

    if (lvl === 'mudah' && Math.random() < 0.45) {
      pick = ordered[Math.floor(Math.random() * Math.min(ordered.length, 6))];
    } else {
      let pieceCount = 0;
      this.board.forEach(row => row.forEach(v => { if (v) pieceCount++; }));
      let depth = lvl === 'mudah' ? 1 : (lvl === 'menengah' ? 2 : 3);
      if (lvl === 'extrim' && pieceCount <= 12) depth = 4;

      this._aiDeadline = Date.now() + (lvl === 'extrim' ? 620 : (lvl === 'sulit' ? 450 : 280));
      let best = -999999;
      for (const m of ordered) {
        const nxt = this.applyMoveOnState(st, { ...m, promo: 'Q' });
        const jitter = lvl === 'mudah' ? (Math.random() * 60) : (lvl === 'menengah' ? (Math.random() * 14) : 0);
        const sc = this.minimax({ board: nxt.board, castle: nxt.castle, ep: nxt.ep }, depth - 1, -999999, 999999, false) + jitter;
        if (sc > best) { best = sc; pick = m; }
      }
    }
    this.execMove({ ...pick, promo: 'Q' });
  },

  /* =========================================================
     RENDER PAPAN 3D (CACHED) & BIDAK STAUNTON 3D VEKTOR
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

  buildBoardCache(W) {
    const key = `${W}_${this.themeId}_${this.isFlipped() ? 'F' : 'N'}`;
    if (this._boardCache && this._boardCacheKey === key) return;
    const th = this.THEMES[this.themeId] || this.THEMES.mahogany;
    const { pad, inner, cell } = this.boardMetrics(W);

    const off = document.createElement('canvas');
    off.width = W; off.height = W;
    const ctx = off.getContext('2d');

    // 1. Bingkai Kayu/Marmer 3D Tebal + List Emas
    const fg = ctx.createLinearGradient(0, 0, W, W);
    fg.addColorStop(0, th.frame1); fg.addColorStop(0.5, th.frame2); fg.addColorStop(1, th.frame3);
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, W, W);

    const gold = ctx.createLinearGradient(0, 0, W, W);
    gold.addColorStop(0, '#fef08a'); gold.addColorStop(0.5, '#d97706'); gold.addColorStop(1, '#fef08a');
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    this.rRect(ctx, 10, 10, W - 20, W - 20, 18);
    ctx.stroke();

    // Bayangan cekung papan dalam
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(pad - 6, pad - 6, inner + 12, inner + 12);
    ctx.strokeStyle = 'rgba(253,224,71,0.75)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(pad - 3, pad - 3, inner + 6, inner + 6);

    // 2. 64 Petak 3D Berkilau
    const flip = this.isFlipped();
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flip ? 7 - vr : vr;
        const c = flip ? 7 - vc : vc;
        const isLight = (r + c) % 2 === 0;
        const x = pad + vc * cell, y = pad + vr * cell;
        const sg = ctx.createLinearGradient(x, y, x + cell, y + cell);
        sg.addColorStop(0, isLight ? th.light1 : th.dark1);
        sg.addColorStop(1, isLight ? th.light2 : th.dark2);
        ctx.fillStyle = sg;
        ctx.fillRect(x, y, cell, cell);

        // Bevel tipis 3D tiap kotak
        ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }

    // 3. Koordinat a-h & 1-8
    ctx.save();
    ctx.font = '800 15px "Orbitron","Plus Jakarta Sans",sans-serif';
    ctx.fillStyle = th.coord;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const files = ['a','b','c','d','e','f','g','h'];
    for (let i = 0; i < 8; i++) {
      const fChar = flip ? files[7 - i] : files[i];
      const rChar = flip ? String(i + 1) : String(8 - i);
      ctx.fillText(fChar, pad + i * cell + cell / 2, W - pad * 0.45);
      ctx.fillText(fChar, pad + i * cell + cell / 2, pad * 0.48);
      ctx.fillText(rChar, pad * 0.46, pad + i * cell + cell / 2);
      ctx.fillText(rChar, W - pad * 0.46, pad + i * cell + cell / 2);
    }
    ctx.restore();

    this._boardCache = off;
    this._boardCacheKey = key;
  },

  drawPiece3D(ctx, cx, cy, piece, cell, isSel = false, lift = 0) {
    const isW = piece === piece.toUpperCase();
    const low = piece.toLowerCase();
    const sc = (cell / 80) * (isSel ? 1.07 : 1.0);
    const py = cy - lift - (isSel ? 5 : 0);

    ctx.save();
    ctx.translate(cx, py);

    // Halo seleksi
    if (isSel) {
      ctx.beginPath(); ctx.arc(0, 2, cell * 0.44, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253,224,71,0.32)'; ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.stroke();
    }

    // Bayangan 3D jatuh di papan
    ctx.beginPath();
    ctx.ellipse(3 + lift * 0.2, 22 * sc + lift, 22 * sc, 9.5 * sc, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fill();

    ctx.scale(sc, sc);

    // Warna 3D Gading (Putih) vs Obsidian Emas (Hitam)
    const bodyGrad = ctx.createLinearGradient(-22, -32, 22, 24);
    if (isW) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(0.5, '#e2e8f0');
      bodyGrad.addColorStop(1, '#94a3b8');
    } else {
      bodyGrad.addColorStop(0, '#64748b');
      bodyGrad.addColorStop(0.42, '#1e293b');
      bodyGrad.addColorStop(1, '#020617');
    }
    const baseDark = isW ? '#64748b' : '#020617';
    const strokeCol = isW ? '#1e293b' : '#fde68a';
    const accentCol = isW ? '#d97706' : '#fbbf24';

    // Pedestal Silinder 3D Bawah
    ctx.fillStyle = baseDark;
    ctx.beginPath(); ctx.ellipse(0, 21, 21, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.ellipse(0, 17, 20, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Siluet Badan per Jenis Bidak
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.2;

    if (low === 'p') {
      ctx.beginPath();
      ctx.moveTo(-14, 15);
      ctx.quadraticCurveTo(-10, 2, -6, -6);
      ctx.lineTo(6, -6);
      ctx.quadraticCurveTo(10, 2, 14, 15);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Kerah & Kepala Pion
      ctx.beginPath(); ctx.ellipse(0, -6, 10, 3.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -17, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (low === 'r') {
      ctx.beginPath();
      ctx.moveTo(-16, 15); ctx.lineTo(-13, -14); ctx.lineTo(13, -14); ctx.lineTo(16, 15);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Menara Benteng bergerigi
      ctx.beginPath();
      ctx.moveTo(-16, -13); ctx.lineTo(-16, -26); ctx.lineTo(-9, -26); ctx.lineTo(-9, -20);
      ctx.lineTo(-3.5, -20); ctx.lineTo(-3.5, -26); ctx.lineTo(3.5, -26); ctx.lineTo(3.5, -20);
      ctx.lineTo(9, -20); ctx.lineTo(9, -26); ctx.lineTo(16, -26); ctx.lineTo(16, -13);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (low === 'n') {
      ctx.beginPath();
      ctx.moveTo(-15, 15);
      ctx.quadraticCurveTo(-14, -4, -10, -14);
      ctx.lineTo(-14, -22);
      ctx.lineTo(-5, -26);
      ctx.lineTo(-2, -31);
      ctx.quadraticCurveTo(8, -28, 15, -16);
      ctx.quadraticCurveTo(19, -9, 13, -5);
      ctx.lineTo(5, -7);
      ctx.quadraticCurveTo(8, 3, 14, 15);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Mata & Surai Kuda
      ctx.fillStyle = accentCol;
      ctx.beginPath(); ctx.arc(4, -17, 2.3, 0, Math.PI * 2); ctx.fill();
    } else if (low === 'b') {
      ctx.beginPath();
      ctx.moveTo(-15, 15);
      ctx.quadraticCurveTo(-10, 0, -6, -8);
      ctx.lineTo(6, -8);
      ctx.quadraticCurveTo(10, 0, 15, 15);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Topi Miter Gajah
      ctx.beginPath();
      ctx.moveTo(0, -31);
      ctx.bezierCurveTo(14, -22, 13, -10, 7, -7);
      ctx.lineTo(-7, -7);
      ctx.bezierCurveTo(-13, -10, -14, -22, 0, -31);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, -21); ctx.lineTo(6, -13); ctx.strokeStyle = accentCol; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = accentCol; ctx.beginPath(); ctx.arc(0, -33, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (low === 'q') {
      ctx.beginPath();
      ctx.moveTo(-16, 15);
      ctx.quadraticCurveTo(-11, -1, -8, -11);
      ctx.lineTo(8, -11);
      ctx.quadraticCurveTo(11, -1, 16, 15);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Mahkota Menteri 5 Puncak
      ctx.beginPath();
      ctx.moveTo(-13, -10); ctx.lineTo(-17, -26); ctx.lineTo(-8, -17);
      ctx.lineTo(-5, -30); ctx.lineTo(0, -18);
      ctx.lineTo(5, -30); ctx.lineTo(8, -17);
      ctx.lineTo(17, -26); ctx.lineTo(13, -10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accentCol;
      for (const [px, py] of [[-17,-27],[-5,-31],[5,-31],[17,-27]]) {
        ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (low === 'k') {
      ctx.beginPath();
      ctx.moveTo(-17, 15);
      ctx.quadraticCurveTo(-11, -2, -8, -14);
      ctx.lineTo(8, -14);
      ctx.quadraticCurveTo(11, -2, 17, 15);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Mahkota & Salib Raja Emas
      ctx.beginPath(); ctx.ellipse(0, -15, 13, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accentCol;
      ctx.strokeStyle = isW ? '#78350f' : '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-2.8, -35, 5.6, 18); ctx.strokeRect(-2.8, -35, 5.6, 18);
      ctx.fillRect(-8.5, -29.5, 17, 5.2); ctx.strokeRect(-8.5, -29.5, 17, 5.2);
    }

    // Kilau specular halus di badan bidak
    ctx.beginPath();
    ctx.ellipse(-5, -14, 3.2, 6.5, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = isW ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
    ctx.fill();

    ctx.restore();
  },

  draw() {
    const cv = document.getElementById('chessCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);

    const { pad, cell } = this.boardMetrics(W);
    const flip = this.isFlipped();
    const sqRect = (r, c) => [pad + (flip ? 7 - c : c) * cell, pad + (flip ? 7 - r : r) * cell];

    // 1. Highlight Langkah Terakhir
    if (this._lastMove) {
      ctx.fillStyle = 'rgba(250,204,21,0.32)';
      const [fx, fy] = sqRect(this._lastMove.fr, this._lastMove.fc);
      const [tx, ty] = sqRect(this._lastMove.tr, this._lastMove.tc);
      ctx.fillRect(fx, fy, cell, cell);
      ctx.fillRect(tx, ty, cell, cell);
    }

    // 2. Highlight Raja dalam kondisi SKAK
    if (this.inCheck(this.board, this.turn)) {
      const kp = this.findKing(this.board, this.turn);
      if (kp) {
        const [kx, ky] = this.cellCenter(kp[0], kp[1], W);
        const rg = ctx.createRadialGradient(kx, ky, 5, kx, ky, cell * 0.56);
        rg.addColorStop(0, 'rgba(239,68,68,0.88)');
        rg.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = rg;
        const [rx, ry] = sqRect(kp[0], kp[1]);
        ctx.fillRect(rx, ry, cell, cell);
      }
    }

    // 3. Penanda Langkah Legal
    for (const m of this.validMoves) {
      const [mx, my] = this.cellCenter(m.tr, m.tc, W);
      if (m.cap) {
        ctx.beginPath(); ctx.arc(mx, my, cell * 0.42, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(244,63,94,0.92)'; ctx.lineWidth = 5; ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(mx, my, cell * 0.17, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.85)'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      }
    }

    // 4. Efek Cincin Makan
    const now = performance.now();
    for (const fx of this._fx) {
      const t = Math.min(1, (now - fx.start) / fx.dur);
      const [x, y] = this.cellCenter(fx.r, fx.c, W);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.arc(x, y, 14 + t * 38, 0, Math.PI * 2);
      ctx.strokeStyle = fx.color; ctx.lineWidth = 6 * (1 - t); ctx.stroke();
      ctx.restore();
    }

    // 5. Gambar Semua Bidak Statis
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (!p) continue;
        if (this._anim && this._anim.tr === r && this._anim.tc === c) continue;
        const [x, y] = this.cellCenter(r, c, W);
        const isSel = this.selected && this.selected[0] === r && this.selected[1] === c;
        this.drawPiece3D(ctx, x, y, p, cell, isSel, 0);
      }
    }

    // 6. Bidak Sedang Bergerak / Melompat
    if (this._anim) {
      const t = Math.min(1, (now - this._anim.start) / this._anim.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const [x1, y1] = this.cellCenter(this._anim.fr, this._anim.fc, W);
      const [x2, y2] = this.cellCenter(this._anim.tr, this._anim.tc, W);
      const ax = x1 + (x2 - x1) * ease;
      const ay = y1 + (y2 - y1) * ease;
      const lift = Math.sin(t * Math.PI) * (this._anim.isKnight ? 32 : (this._anim.isCap ? 20 : 8));
      this.drawPiece3D(ctx, ax, ay, this._anim.piece, cell, false, lift);
    }
  },

  updateHud() {
    const p1 = document.getElementById('chP1Lbl');
    const p2 = document.getElementById('chP2Lbl');
    if (p1) p1.textContent = this.playerName('w');
    if (p2) p2.textContent = this.playerName('b');

    const turnEl = document.getElementById('arenaTurnInfo');
    if (turnEl) {
      const colDot = this.turn === 'w' ? '#f8fafc' : '#94a3b8';
      turnEl.innerHTML = `<span style="color:${colDot}">●</span> Giliran: ${this.playerName(this.turn)}`;
    }

    const sym = { p:'♟', n:'♞', b:'♝', r:'♜', q:'♛', P:'♙', N:'♘', B:'♗', R:'♖', Q:'♕' };
    const cw = document.getElementById('chCapW');
    const cb = document.getElementById('chCapB');
    if (cw) cw.textContent = this.captured.w.length ? this.captured.w.map(p => sym[p] || '').join('') : '-';
    if (cb) cb.textContent = this.captured.b.length ? this.captured.b.map(p => sym[p] || '').join('') : '-';

    const scoreSide = (list) => list.reduce((s, p) => s + Math.round((this.VAL[p.toLowerCase()] || 0) / 100), 0);
    const diff = scoreSide(this.captured.w) - scoreSide(this.captured.b);
    const md = document.getElementById('chMatDiff');
    if (md) md.textContent = diff === 0 ? 'Seimbang' : (diff > 0 ? `Putih +${diff}` : `Hitam +${Math.abs(diff)}`);

    const note = document.getElementById('chStatusNote');
    const drawBtn = document.getElementById('chDrawNextBtn');
    const resBtn = document.getElementById('chResignBtn');
    if (resBtn) resBtn.disabled = this.over;
    if (this.drawText) {
      if (note) note.innerHTML = `<strong style="color:#fde047">${this.drawText}</strong>`;
      if (drawBtn && (!this.online || State.isHost)) drawBtn.style.display = 'inline-flex';
    } else {
      if (drawBtn) drawBtn.style.display = 'none';
      if (note) {
        const chk = !this.over && this.inCheck(this.board, this.turn) ? ' • <b style="color:#fb7185">SKAK!</b>' : '';
        note.innerHTML = `${!this.online ? `🤖 AI: <b style="color:#fbbf24">${this.aiTierLabel()}</b> • ` : ''}Putih jalan duluan • Rokade, En Passant &amp; Promosi aktif${chk}`;
      }
    }
  },

  syncNames() {
    this.updateHud();
    this.draw();
  },

  snapshot() {
    return {
      board: this.board,
      turn: this.turn,
      castle: this.castle,
      ep: this.ep,
      halfMove: this.halfMove,
      captured: this.captured,
      over: this.over,
      drawText: this.drawText,
      lastMove: this._lastMove
    };
  },

  syncIfHost() {
    if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() });
  },

  applySnapshot(s) {
    if (!s) return;
    this.board = s.board;
    this.turn = s.turn;
    this.castle = s.castle;
    this.ep = s.ep;
    this.halfMove = Number(s.halfMove || 0);
    this.captured = s.captured || { w: [], b: [] };
    this.over = !!s.over;
    this.drawText = s.drawText || '';
    this.selected = null;
    this.validMoves = [];
    if (s.lastMove && s.lastMove.id && s.lastMove.id !== this._lastMoveId) {
      this._lastMoveId = s.lastMove.id;
      this._lastMove = s.lastMove;
      this.triggerMoveAnim(s.lastMove, s.lastMove.piece);
    }
    this.draw();
    this.updateHud();
  }
};

window.ChessGame = ChessGame;
if (window.GameModules) GameModules.register('catur', ChessGame);
