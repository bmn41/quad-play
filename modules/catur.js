/* =========================================================
   MODUL GAME 6: CATUR 3D REALISTIS — FULL 1 LAYAR ADAPTIF
   - Full Viewport 100vw x 100dvh (Otomatis HP Portrait & Laptop/Landscape)
   - Papan 3D Bertekstur Kayu / Marmer / Zamrud + Ketebalan 3D
   - Bidak Staunton 3D Sculpted + Bayangan 2 Lapis (AO & Cast)
   - Aturan Penuh: Rokade, En Passant, Promosi, Skak, Skakmat, Pat
   - AI Alpha-Beta Minimax + Piece-Square Tables (4 Level)
   ========================================================= */
const ChessGame = {
  title: 'CATUR 3D',
  board: [],
  turn: 'w',
  castle: { wK: true, wQ: true, bK: true, bQ: true },
  ep: null,
  halfMove: 0,
  selected: null,
  validMoves: [],
  captured: { w: [], b: [] },
  pendingPromo: null,
  over: false,
  drawText: '',
  online: false,
  manualFlip: false,
  themeId: 'walnut',
  _boardCache: null,
  _boardCacheKey: '',
  _lastBoardPx: 0,
  _raf: null,
  _aiTimer: null,
  _aiDeadline: 0,
  _anim: null,
  _fx: [],
  _lastMove: null,
  _lastMoveId: 0,
  _ro: null,
  _onFsChange: null,
  _onOrient: null,

  THEMES: {
    walnut: {
      name: 'Kayu',
      kind: 'wood',
      frame1: '#6c3412', frame2: '#3f1b07', frame3: '#1e0b02',
      slab1: '#2a1004', slab2: '#120601',
      light1: '#f4dfba', light2: '#dfb982', grainL: 'rgba(138,84,34,0.12)',
      dark1: '#9c5a2c', dark2: '#6b3613', grainD: 'rgba(34,12,2,0.22)',
      coord: '#fde68a'
    },
    marble: {
      name: 'Marmer',
      kind: 'marble',
      frame1: '#263859', frame2: '#111c33', frame3: '#050a17',
      slab1: '#0b1326', slab2: '#020612',
      light1: '#f8fafc', light2: '#dbe4ef', grainL: 'rgba(100,116,139,0.16)',
      dark1: '#3b577d', dark2: '#1e3250', grainD: 'rgba(226,232,240,0.14)',
      coord: '#bae6fd'
    },
    emerald: {
      name: 'Zamrud',
      kind: 'marble',
      frame1: '#0b5c43', frame2: '#063b2b', frame3: '#021c14',
      slab1: '#03291d', slab2: '#01120c',
      light1: '#f3f7e8', light2: '#d5e2c3', grainL: 'rgba(22,101,52,0.12)',
      dark1: '#1c7c54', dark2: '#104c33', grainD: 'rgba(220,252,231,0.13)',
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
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._onFsChange) {
      document.removeEventListener('fullscreenchange', this._onFsChange);
      this._onFsChange = null;
    }
    if (this._onOrient) {
      window.removeEventListener('orientationchange', this._onOrient);
      this._onOrient = null;
    }
    this._anim = null;
    this._fx = [];
    this.pendingPromo = null;
  },

  injectStyles() {
    const old = document.getElementById('chess3dStyle');
    if (old) old.remove();
    const st = document.createElement('style');
    st.id = 'chess3dStyle';
    st.textContent = `
      /* FULL VIEWPORT GRID — OTOMATIS PORTRAIT (HP) & LANDSCAPE (LAPTOP/HP MIRING) */
      .chess-fs-grid{
        width:100%;height:100%;display:grid;overflow:hidden;
        padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);
        grid-template-columns:1fr;
        grid-template-rows:auto auto minmax(0,1fr) auto;
        grid-template-areas:"topbar" "opp" "board" "me";
      }

      /* TOPBAR ULTRA-SLIM */
      .chess-topbar{
        grid-area:topbar;display:flex;align-items:center;justify-content:space-between;gap:6px;
        padding:5px 8px;background:rgba(8,14,34,.92);border-bottom:1px solid rgba(56,189,248,.22);z-index:10;
      }
      .chess-tb-left,.chess-tb-right{display:flex;align-items:center;gap:5px;min-width:0}
      .chess-tb-turn{
        flex:1;min-width:0;text-align:center;font-size:.74rem;font-weight:800;color:#fde047;
        white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px;
      }
      .chess-rnd-pill{
        font-size:.66rem;font-weight:800;padding:3px 7px;border-radius:999px;
        background:rgba(30,58,138,.65);border:1px solid rgba(56,189,248,.4);color:#bae6fd;white-space:nowrap;
      }

      /* BAR PEMAIN (ATAS = LAWAN, BAWAH = KAMU) */
      .chess-pbar{
        display:flex;align-items:center;justify-content:space-between;gap:8px;
        padding:5px 10px;background:rgba(12,20,46,.82);border-bottom:1px solid rgba(148,163,184,.16);
        font-size:.78rem;min-height:34px;transition:background .2s,border-color .2s;
      }
      .chess-pbar.top{grid-area:opp}
      .chess-pbar.bot{
        grid-area:me;border-bottom:none;border-top:1px solid rgba(148,163,184,.18);
        padding-right:102px;min-height:46px;
      }
      .chess-pbar.bot.in-room{padding-right:198px}
      .chess-pbar.active-turn{background:rgba(30,41,82,.95);box-shadow:inset 3px 0 0 #fbbf24}
      .chess-p-left{display:flex;align-items:center;gap:7px;min-width:0}
      .chess-p-dot{width:13px;height:13px;border-radius:50%;flex-shrink:0;border:1.5px solid #fde047}
      .chess-p-dot.w{background:radial-gradient(circle at 30% 30%,#fff,#cbd5e1)}
      .chess-p-dot.b{background:radial-gradient(circle at 30% 30%,#475569,#020617)}
      .chess-p-name{font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:155px}
      .chess-p-caps{display:flex;align-items:center;gap:5px;font-size:.86rem;letter-spacing:1px;color:#e2e8f0;overflow:hidden;white-space:nowrap}
      .chess-mat-pill{font-size:.66rem;font-weight:900;padding:1px 6px;border-radius:999px;background:rgba(251,191,36,.22);color:#fde047;border:1px solid rgba(251,191,36,.5)}

      /* STAGE PAPAN FULL AREA */
      .chess-stage{
        grid-area:board;position:relative;width:100%;height:100%;min-width:0;min-height:0;
        overflow:hidden;display:flex;align-items:center;justify-content:center;
      }
      canvas#chessCanvas{
        position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
        display:block;border-radius:10px;touch-action:none;background:transparent;
        box-shadow:0 18px 46px rgba(0,0,0,.85);
      }

      /* MENU KONTROL: POPUP DI HP PORTRAIT, SIDEBAR DI LAPTOP/LANDSCAPE */
      .chess-ctrl-area{
        display:none;position:fixed;top:46px;right:8px;z-index:95;width:min(265px,88vw);
        flex-direction:column;gap:10px;padding:12px;border-radius:16px;
        background:rgba(10,17,40,.97);border:1.5px solid rgba(56,189,248,.48);
        box-shadow:0 18px 46px rgba(0,0,0,.82);backdrop-filter:blur(10px);
      }
      .chess-ctrl-area.open{display:flex}
      .chess-ctrl-head{display:flex;align-items:center;justify-content:space-between;font-size:.82rem;font-weight:800;color:#38bdf8}
      .chess-ctrl-lbl{font-size:.7rem;font-weight:800;color:#94a3b8;margin-bottom:4px;text-transform:uppercase;letter-spacing:.5px}
      .chess-ctrl-row{display:flex;flex-wrap:wrap;gap:6px}
      .chess-ctrl-row .btn3d{flex:1;min-width:64px;padding:7px 8px;font-size:.72rem}
      .chess-status-box{font-size:.72rem;color:#cbd5e1;background:rgba(15,23,42,.8);border:1px solid var(--border);border-radius:10px;padding:7px 9px;line-height:1.4}

      /* BANNER SERI / PAT MELAYANG DI STAGE */
      .chess-draw-float{
        position:absolute;bottom:10px;left:50%;transform:translateX(-50%);z-index:30;
        display:none;flex-direction:column;align-items:center;gap:6px;width:min(320px,92%);
        padding:10px 12px;border-radius:14px;background:rgba(10,16,38,.94);
        border:1.5px solid #fbbf24;box-shadow:0 12px 32px rgba(0,0,0,.75);text-align:center;
      }

      /* MODE LANDSCAPE (LAPTOP / PC / TABLET / HP MIRING): PAPAN FULL TINGGI LAYAR + SIDEBAR KANAN */
      @media (orientation:landscape) and (min-width:560px){
        .chess-fs-grid{
          grid-template-columns:minmax(0,1fr) clamp(210px,24vw,268px);
          grid-template-rows:auto auto minmax(0,1fr) auto;
          grid-template-areas:
            "board topbar"
            "board opp"
            "board ctrl"
            "board me";
        }
        .chess-stage{padding:4px}
        canvas#chessCanvas{border-radius:14px}
        .chess-topbar{
          border-bottom:1px solid var(--border);border-left:1px solid var(--border);
          padding:8px;flex-wrap:wrap;
        }
        .chess-tb-turn,.chess-menu-btn{display:none!important}
        .chess-pbar.top{
          border-left:1px solid var(--border);border-bottom:1px solid var(--border);
          padding:8px 10px;flex-direction:column;align-items:flex-start;gap:4px;
        }
        .chess-ctrl-area{
          display:flex!important;position:static;grid-area:ctrl;width:100%;height:100%;
          border-radius:0;border:none;border-left:1px solid var(--border);
          box-shadow:none;background:rgba(9,15,36,.82);overflow-y:auto;padding:10px;gap:10px;
        }
        .chess-ctrl-head{display:none!important}
        .chess-pbar.bot{
          border-left:1px solid var(--border);border-top:1px solid var(--border);
          padding:8px 10px 54px!important;flex-direction:column;align-items:flex-start;gap:4px;
        }
        .chess-p-name{max-width:195px}
      }

      /* PROMOSI PION OVERLAY */
      .chess-promo-bg{position:absolute;inset:0;background:rgba(3,7,18,.8);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;z-index:40}
      .chess-promo-card{background:linear-gradient(165deg,#1e293b,#090f24);border:2px solid #fde047;border-radius:18px;padding:16px;text-align:center;box-shadow:0 20px 48px rgba(0,0,0,.78);width:min(310px,90%)}
      .chess-promo-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}
      .chess-promo-btn{border:2px solid rgba(255,255,255,.35);border-radius:12px;padding:10px 4px;background:linear-gradient(180deg,#334155,#0f172a);color:#fff;font-size:1.65rem;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;transition:transform .12s,border-color .12s}
      .chess-promo-btn:hover,.chess-promo-btn:active{transform:scale(1.06);border-color:#fde047}
      .chess-promo-btn span{font-size:.64rem;font-weight:800;color:#fde68a}
    `;
    document.head.appendChild(st);
  },

  fitBoard() {
    const stage = document.getElementById('chessBoardStage');
    const cv = document.getElementById('chessCanvas');
    if (!stage || !cv) return;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w <= 0 || h <= 0) return;
    const isLand = window.innerWidth > window.innerHeight && window.innerWidth >= 560;
    const margin = isLand ? 8 : 2;
    const size = Math.max(180, Math.floor(Math.min(w, h) - margin));
    if (this._lastBoardPx === size) return;
    this._lastBoardPx = size;
    cv.style.width = size + 'px';
    cv.style.height = size + 'px';
  },

  toggleMenu(forceState) {
    const el = document.getElementById('chCtrlArea');
    if (!el) return;
    const next = typeof forceState === 'boolean' ? forceState : !el.classList.contains('open');
    el.classList.toggle('open', next);
    SFX.click();
  },

  colorOf(p) {
    if (!p) return null;
    return p === p.toUpperCase() ? 'w' : 'b';
  },
  myColor() {
    return (this.online && State.seatIndex === 1) ? 'b' : 'w';
  },
  isFlipped() {
    const base = this.online && State.seatIndex === 1;
    return this.manualFlip ? !base : base;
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
    this.manualFlip = false;
    this._lastBoardPx = 0;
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
      <div class="chess-fs-grid">
        <div class="chess-topbar">
          <div class="chess-tb-left">
            <button type="button" class="btn3d dark sm" style="padding:5px 9px;font-size:.72rem" onclick="App.exitToLobby()">⬅ Lobby</button>
            <span id="chRoundBadge" class="chess-rnd-pill">Ronde ${State.roundNumber}</span>
          </div>
          <div id="chTopTurnTxt" class="chess-tb-turn">Giliran Putih</div>
          <div class="chess-tb-right">
            <button type="button" id="chBtnInvite" class="btn3d emerald sm" style="display:none;padding:5px 8px;font-size:.7rem" onclick="UI.openOnlineHub()">🤝</button>
            <button type="button" id="chBtnShare" class="btn3d purple sm" style="display:none;padding:5px 8px;font-size:.7rem" onclick="Net.copyRoomCode()">📋</button>
            <button type="button" class="btn3d primary sm chess-menu-btn" style="padding:5px 9px;font-size:.72rem" onclick="ChessGame.toggleMenu()">⚙️</button>
          </div>
        </div>

        <div id="chTopBar" class="chess-pbar top">
          <div class="chess-p-left">
            <span id="chTopDot" class="chess-p-dot b"></span>
            <span id="chTopName" class="chess-p-name"></span>
          </div>
          <div class="chess-p-caps">
            <span id="chTopCaps"></span>
            <span id="chTopMat" class="chess-mat-pill" style="display:none"></span>
          </div>
        </div>

        <div class="chess-stage" id="chessBoardStage">
          <canvas id="chessCanvas" width="1024" height="1024"></canvas>
          <div id="chessPromoHost"></div>
          <div id="chDrawFloat" class="chess-draw-float">
            <strong id="chDrawMsg" style="color:#fde047;font-size:.82rem"></strong>
            <button type="button" id="chDrawNextBtn" class="btn3d emerald sm" style="width:100%" onclick="ChessGame.nextRoundAfterDraw()">🔄 Mulai Ronde Berikutnya</button>
          </div>
        </div>

        <div id="chCtrlArea" class="chess-ctrl-area">
          <div class="chess-ctrl-head">
            <span>⚙️ Pengaturan Catur 3D</span>
            <button type="button" class="btn3d dark sm" style="padding:3px 8px" onclick="ChessGame.toggleMenu(false)">✕</button>
          </div>
          <div id="chStatusNote" class="chess-status-box">
            Putih jalan duluan • Rokade, En Passant &amp; Promosi aktif.
          </div>
          <div>
            <div class="chess-ctrl-lbl">🎨 Tema Papan 3D</div>
            <div class="chess-ctrl-row">
              ${Object.entries(this.THEMES).map(([id, t]) =>
                `<button type="button" class="btn3d dark sm" id="chTh_${id}" onclick="ChessGame.setTheme('${id}')">${t.name}</button>`
              ).join('')}
            </div>
          </div>
          <div>
            <div class="chess-ctrl-lbl">🕹️ Aksi</div>
            <div class="chess-ctrl-row">
              <button type="button" class="btn3d primary sm" onclick="ChessGame.toggleFlip()">🔄 Putar</button>
              <button type="button" id="chFsBtn" class="btn3d purple sm" onclick="ChessGame.toggleFullscreen()">⛶ Penuh</button>
              <button type="button" id="chResignBtn" class="btn3d rose sm" onclick="ChessGame.requestResign()">🏳️ Menyerah</button>
            </div>
          </div>
        </div>

        <div id="chBotBar" class="chess-pbar bot">
          <div class="chess-p-left">
            <span id="chBotDot" class="chess-p-dot w"></span>
            <span id="chBotName" class="chess-p-name"></span>
          </div>
          <div class="chess-p-caps">
            <span id="chBotCaps"></span>
            <span id="chBotMat" class="chess-mat-pill" style="display:none"></span>
          </div>
        </div>
      </div>`;

    document.getElementById('chessCanvas').addEventListener('pointerdown', e => {
      const ctrl = document.getElementById('chCtrlArea');
      if (ctrl && ctrl.classList.contains('open')) ctrl.classList.remove('open');
      this.onClick(e);
    });

    this._onFsChange = () => {
      const btn = document.getElementById('chFsBtn');
      if (btn) btn.textContent = document.fullscreenElement ? '🗗 Normal' : '⛶ Penuh';
      this._lastBoardPx = 0;
      setTimeout(() => this.fitBoard(), 60);
    };
    document.addEventListener('fullscreenchange', this._onFsChange);

    this._onOrient = () => {
      this._lastBoardPx = 0;
      setTimeout(() => this.fitBoard(), 120);
    };
    window.addEventListener('orientationchange', this._onOrient);

    const stageEl = document.getElementById('chessBoardStage');
    if (window.ResizeObserver && stageEl) {
      this._ro = new ResizeObserver(() => this.fitBoard());
      this._ro.observe(stageEl);
    }

    this.buildBoardCache(1024);
    this.updateThemeBtns();
    this.fitBoard();
    requestAnimationFrame(() => this.fitBoard());
    this.draw();
    this.updateHud();
  },

  toggleFlip() {
    this.manualFlip = !this.manualFlip;
    this._boardCache = null;
    SFX.click();
    this.draw();
    this.updateHud();
  },

  toggleFullscreen() {
    SFX.click();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        UI.toast('Browser perangkat ini membatasi mode layar penuh otomatis.');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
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
    const pChar = byColor === 'w' ? 'P' : 'p';
    const pr = byColor === 'w' ? r + 1 : r - 1;
    if (this.inBounds(pr, c - 1) && b[pr][c - 1] === pChar) return true;
    if (this.inBounds(pr, c + 1) && b[pr][c + 1] === pChar) return true;

    const nChar = byColor === 'w' ? 'N' : 'n';
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr = r + dr, nc = c + dc;
      if (this.inBounds(nr, nc) && b[nr][nc] === nChar) return true;
    }

    const kChar = byColor === 'w' ? 'K' : 'k';
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (this.inBounds(nr, nc) && b[nr][nc] === kChar) return true;
      }
    }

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
     METRIK PAPAN 3D (GRID 8x8 PRESISI + SLAB KETEBALAN 3D BAWAH)
     ========================================================= */
  boardMetrics(W) {
    const padX = Math.round(W * 0.044);
    const padY = Math.round(W * 0.032);
    const inner = W - padX * 2;
    const cell = inner / 8;
    const slabH = Math.round(W * 0.022);
    return { padX, padY, inner, cell, slabH };
  },

  cellCenter(r, c, W) {
    const { padX, padY, cell } = this.boardMetrics(W);
    const vr = this.isFlipped() ? 7 - r : r;
    const vc = this.isFlipped() ? 7 - c : c;
    return [padX + vc * cell + cell / 2, padY + vr * cell + cell / 2];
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
    const { padX, padY, cell } = this.boardMetrics(cv.width);
    let vc = Math.floor((x - padX) / cell);
    let vr = Math.floor((y - padY) / cell);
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
          <strong style="font-family:var(--font-logo);color:#fde047;font-size:.95rem">👑 PROMOSI PION</strong>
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
    this.toggleMenu(false);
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

  triggerMoveAnim(m, pieceChar) {
    const now = performance.now();
    this._anim = {
      fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc,
      piece: pieceChar,
      isKnight: pieceChar.toLowerCase() === 'n',
      isCap: !!m.cap,
      start: now,
      dur: m.cap ? 260 : 200
    };
    if (m.cap) {
      this._fx.push({ r: m.tr, c: m.tc, color: '#fb7185', start: now, dur: 440 });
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
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiMove(); }, 420);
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

  nextRoundAfterDraw() {
    State.roundNumber++;
    App.nextRoundFromModal();
  },

  /* =========================================================
     AI ALPHA-BETA MINIMAX + PIECE-SQUARE TABLES (4 LEVEL)
     ========================================================= */
  evalBoard(b) {
    let score = 0;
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
     RENDER PAPAN 3D REALISTIS (SERAT KAYU / URAT MARMER + SLAB 3D)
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

  drawSquareTexture(ctx, x, y, cell, isLight, th, seed) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cell, cell);
    ctx.clip();

    if (th.kind === 'wood') {
      ctx.strokeStyle = isLight ? th.grainL : th.grainD;
      ctx.lineWidth = 1.6;
      const horiz = isLight;
      for (let k = 0; k < 14; k++) {
        const offset = (k / 14) * cell + ((seed * 17 + k * 7) % 5);
        const amp = 2.5 + ((seed + k) % 4);
        const freq = 0.045 + ((k % 3) * 0.012);
        ctx.beginPath();
        if (horiz) {
          ctx.moveTo(x, y + offset);
          ctx.bezierCurveTo(
            x + cell * 0.33, y + offset + Math.sin(seed + k) * amp,
            x + cell * 0.66, y + offset - Math.cos(seed + k * 1.4) * amp,
            x + cell, y + offset + Math.sin(k * freq * 30) * 1.8
          );
        } else {
          ctx.moveTo(x + offset, y);
          ctx.bezierCurveTo(
            x + offset + Math.sin(seed + k) * amp, y + cell * 0.33,
            x + offset - Math.cos(seed + k * 1.3) * amp, y + cell * 0.66,
            x + offset + Math.sin(k * freq * 30) * 1.8, y + cell
          );
        }
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = isLight ? th.grainL : th.grainD;
      for (let v = 0; v < 4; v++) {
        const s = seed * 13 + v * 29;
        ctx.lineWidth = v % 2 === 0 ? 2.2 : 1.1;
        ctx.beginPath();
        const sx = x + ((s * 19) % Math.floor(cell));
        ctx.moveTo(sx, y);
        ctx.bezierCurveTo(
          x + ((s * 31) % Math.floor(cell)), y + cell * 0.35,
          x + ((s * 47) % Math.floor(cell)), y + cell * 0.7,
          x + ((s * 61) % Math.floor(cell)), y + cell
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  },

  buildBoardCache(W) {
    const key = `${W}_${this.themeId}_${this.isFlipped() ? 'F' : 'N'}`;
    if (this._boardCache && this._boardCacheKey === key) return;
    const th = this.THEMES[this.themeId] || this.THEMES.walnut;
    const { padX, padY, inner, cell, slabH } = this.boardMetrics(W);
    const faceH = W - slabH;

    const off = document.createElement('canvas');
    off.width = W; off.height = W;
    const ctx = off.getContext('2d');

    // 1. Sisi Ketebalan Papan 3D di Bawah
    this.rRect(ctx, 0, faceH - 26, W, slabH + 26, 20);
    const slabG = ctx.createLinearGradient(0, faceH - 6, 0, W);
    slabG.addColorStop(0, th.slab1);
    slabG.addColorStop(0.55, th.frame3);
    slabG.addColorStop(1, th.slab2);
    ctx.fillStyle = slabG;
    ctx.fill();

    ctx.strokeStyle = 'rgba(254,240,138,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, faceH); ctx.lineTo(W - 18, faceH);
    ctx.stroke();

    // 2. Permukaan Bingkai Atas Papan 3D
    this.rRect(ctx, 0, 0, W, faceH, 20);
    const fg = ctx.createLinearGradient(0, 0, W, faceH);
    fg.addColorStop(0, th.frame1);
    fg.addColorStop(0.48, th.frame2);
    fg.addColorStop(1, th.frame3);
    ctx.fillStyle = fg;
    ctx.fill();

    ctx.save();
    this.rRect(ctx, 0, 0, W, faceH, 20);
    ctx.clip();
    for (let y = 6; y < faceH; y += 9) {
      ctx.strokeStyle = y % 18 === 0 ? 'rgba(255,230,190,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(W * 0.35, y + Math.sin(y * 0.04) * 3, W * 0.7, y - Math.cos(y * 0.03) * 3, W, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 3;
    this.rRect(ctx, 2, 2, W - 4, faceH - 4, 19);
    ctx.stroke();

    const gold = ctx.createLinearGradient(0, 0, W, faceH);
    gold.addColorStop(0, '#fef9c3');
    gold.addColorStop(0.28, '#d97706');
    gold.addColorStop(0.55, '#fde047');
    gold.addColorStop(0.82, '#92400e');
    gold.addColorStop(1, '#fef08a');
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3.5;
    this.rRect(ctx, 11, 10, W - 22, faceH - 20, 14);
    ctx.stroke();

    for (const [ox, oy] of [[22, 20], [W - 22, 20], [22, faceH - 20], [W - 22, faceH - 20]]) {
      ctx.beginPath(); ctx.arc(ox, oy + 1.5, 4.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
      const rg = ctx.createRadialGradient(ox - 1.5, oy - 1.5, 1, ox, oy, 4.5);
      rg.addColorStop(0, '#fef9c3'); rg.addColorStop(0.6, '#eab308'); rg.addColorStop(1, '#78350f');
      ctx.beginPath(); ctx.arc(ox, oy, 4.2, 0, Math.PI * 2); ctx.fillStyle = rg; ctx.fill();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(padX - 6, padY - 6, inner + 12, inner + 12);
    ctx.strokeStyle = 'rgba(253,224,71,0.72)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(padX - 3, padY - 3, inner + 6, inner + 6);

    // 3. 64 Petak Realistis
    const flip = this.isFlipped();
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flip ? 7 - vr : vr;
        const c = flip ? 7 - vc : vc;
        const isLight = (r + c) % 2 === 0;
        const x = padX + vc * cell, y = padY + vr * cell;

        const sg = ctx.createLinearGradient(x, y, x + cell, y + cell);
        sg.addColorStop(0, isLight ? th.light1 : th.dark1);
        sg.addColorStop(1, isLight ? th.light2 : th.dark2);
        ctx.fillStyle = sg;
        ctx.fillRect(x, y, cell, cell);

        this.drawSquareTexture(ctx, x, y, cell, isLight, th, r * 11 + c * 7 + 3);

        ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + 1, y + cell - 1); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + cell - 1, y + 1);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.moveTo(x + cell - 1, y + 1); ctx.lineTo(x + cell - 1, y + cell - 1); ctx.lineTo(x + 1, y + cell - 1);
        ctx.stroke();
      }
    }

    // 4. Pantulan Cahaya Studio Hangat
    const sheen = ctx.createRadialGradient(padX + inner * 0.18, padY + inner * 0.15, 20, padX + inner * 0.45, padY + inner * 0.45, inner * 0.92);
    sheen.addColorStop(0, 'rgba(255,255,255,0.11)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.01)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = sheen;
    ctx.fillRect(padX, padY, inner, inner);

    // 5. Ukiran Koordinat a–h & 1–8
    ctx.save();
    ctx.font = '800 18px "Orbitron","Plus Jakarta Sans",sans-serif';
    ctx.fillStyle = th.coord;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 3;
    const files = ['a','b','c','d','e','f','g','h'];
    const botLabelY = padY + inner + (faceH - (padY + inner)) * 0.54;
    for (let i = 0; i < 8; i++) {
      const fChar = flip ? files[7 - i] : files[i];
      const rChar = flip ? String(i + 1) : String(8 - i);
      ctx.fillText(fChar, padX + i * cell + cell / 2, botLabelY);
      ctx.fillText(fChar, padX + i * cell + cell / 2, padY * 0.52);
      ctx.fillText(rChar, padX * 0.5, padY + i * cell + cell / 2);
      ctx.fillText(rChar, W - padX * 0.5, padY + i * cell + cell / 2);
    }
    ctx.restore();

    this._boardCache = off;
    this._boardCacheKey = key;
  },

  /* =========================================================
     BIDAK STAUNTON 3D REALISTIS (SHADING BUBUTAN + BAYANGAN 2 LAPIS)
     ========================================================= */
  drawPiece3D(ctx, cx, cy, piece, cell, isSel = false, lift = 0) {
    const isW = piece === piece.toUpperCase();
    const low = piece.toLowerCase();
    const sc = (cell / 92) * (isSel ? 1.07 : 1.0);
    const py = cy + cell * 0.04 - lift - (isSel ? 8 : 0);

    const heightMap = { p: 0.78, r: 0.92, n: 1.0, b: 1.08, q: 1.18, k: 1.28 };
    const hFactor = heightMap[low] || 1.0;

    ctx.save();
    ctx.translate(cx, py);

    if (isSel) {
      ctx.beginPath();
      ctx.ellipse(0, 24 * sc + (isSel ? 8 : 0), 33 * sc, 13 * sc, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253,224,71,0.34)';
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    const shadowAlpha = Math.max(0.18, 0.44 - lift * 0.005);
    ctx.save();
    ctx.translate((11 * hFactor + lift * 0.45) * sc, (26 + lift * 0.85) * sc);
    ctx.rotate(0.24);
    const csg = ctx.createRadialGradient(0, 0, 4 * sc, 0, 0, 32 * hFactor * sc);
    csg.addColorStop(0, `rgba(0,0,0,${shadowAlpha})`);
    csg.addColorStop(0.65, `rgba(0,0,0,${shadowAlpha * 0.55})`);
    csg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = csg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 30 * hFactor * sc, 12.5 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(0, (25.5 + lift * 0.65) * sc, 25 * sc, 8.8 * sc, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.22, 0.72 - lift * 0.01)})`;
    ctx.fill();

    ctx.scale(sc, sc);

    const cylGrad = ctx.createLinearGradient(-26, 0, 26, 0);
    if (isW) {
      cylGrad.addColorStop(0.00, '#e8dbc2');
      cylGrad.addColorStop(0.24, '#ffffff');
      cylGrad.addColorStop(0.46, '#f9f2e3');
      cylGrad.addColorStop(0.78, '#cbb792');
      cylGrad.addColorStop(0.94, '#9a825e');
      cylGrad.addColorStop(1.00, '#c4b08e');
    } else {
      cylGrad.addColorStop(0.00, '#2a3342');
      cylGrad.addColorStop(0.22, '#69788f');
      cylGrad.addColorStop(0.42, '#222b38');
      cylGrad.addColorStop(0.75, '#0c111a');
      cylGrad.addColorStop(0.93, '#03050a');
      cylGrad.addColorStop(1.00, '#3a475c');
    }

    const baseGrad = ctx.createLinearGradient(-26, 12, 26, 26);
    if (isW) {
      baseGrad.addColorStop(0, '#fffbf0');
      baseGrad.addColorStop(0.55, '#d5c19c');
      baseGrad.addColorStop(1, '#7c6543');
    } else {
      baseGrad.addColorStop(0, '#4d5b70');
      baseGrad.addColorStop(0.45, '#171f2b');
      baseGrad.addColorStop(1, '#020408');
    }

    const outlineCol = isW ? '#433018' : '#cbd5e1';
    const outlineW = isW ? 2.1 : 1.7;
    const goldAcc = isW ? '#b45309' : '#f59e0b';
    const goldHi = isW ? '#fde047' : '#fef08a';

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.fillStyle = '#064e3b';
    ctx.beginPath(); ctx.ellipse(0, 25.5, 24.5, 7.6, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = outlineW;
    ctx.beginPath(); ctx.ellipse(0, 23, 24.5, 7.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = cylGrad;
    ctx.beginPath();
    ctx.moveTo(-22.5, 21.5);
    ctx.quadraticCurveTo(-22, 14, -18.5, 12.5);
    ctx.lineTo(18.5, 12.5);
    ctx.quadraticCurveTo(22, 14, 22.5, 21.5);
    ctx.quadraticCurveTo(0, 26.5, -22.5, 21.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.beginPath(); ctx.ellipse(0, 13.2, 18.8, 5.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = cylGrad; ctx.fill(); ctx.stroke();

    ctx.fillStyle = cylGrad;
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = outlineW;

    if (low === 'p') {
      ctx.beginPath();
      ctx.moveTo(-15.5, 12.5);
      ctx.bezierCurveTo(-11, 2, -7.5, -5, -6.2, -11);
      ctx.lineTo(6.2, -11);
      ctx.bezierCurveTo(7.5, -5, 11, 2, 15.5, 12.5);
      ctx.quadraticCurveTo(0, 15.5, -15.5, 12.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.beginPath(); ctx.ellipse(0, -11, 11.5, 4.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      const headG = ctx.createRadialGradient(-4.5, -26, 2, 0, -22, 13.5);
      if (isW) {
        headG.addColorStop(0, '#ffffff');
        headG.addColorStop(0.55, '#f2e4c9');
        headG.addColorStop(1, '#987e59');
      } else {
        headG.addColorStop(0, '#8091ab');
        headG.addColorStop(0.4, '#242f3f');
        headG.addColorStop(1, '#04070d');
      }
      ctx.fillStyle = headG;
      ctx.beginPath(); ctx.arc(0, -22.5, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (low === 'r') {
      ctx.beginPath();
      ctx.moveTo(-16.5, 12.5);
      ctx.bezierCurveTo(-14.5, 0, -13.5, -8, -13, -17);
      ctx.lineTo(13, -17);
      ctx.bezierCurveTo(13.5, -8, 14.5, 0, 16.5, 12.5);
      ctx.quadraticCurveTo(0, 15.5, -16.5, 12.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = isW ? 'rgba(120,86,44,0.28)' : 'rgba(203,213,225,0.22)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-6, -15); ctx.lineTo(-7.5, 12);
      ctx.moveTo(6, -15); ctx.lineTo(7.5, 12);
      ctx.stroke();

      ctx.fillStyle = cylGrad; ctx.strokeStyle = outlineCol; ctx.lineWidth = outlineW;
      ctx.beginPath(); ctx.ellipse(0, -17, 16.5, 4.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-17, -17); ctx.lineTo(-17, -31.5); ctx.lineTo(-9.5, -31.5); ctx.lineTo(-9.5, -25);
      ctx.lineTo(-3.5, -25); ctx.lineTo(-3.5, -31.5); ctx.lineTo(3.5, -31.5); ctx.lineTo(3.5, -25);
      ctx.lineTo(9.5, -25); ctx.lineTo(9.5, -31.5); ctx.lineTo(17, -31.5); ctx.lineTo(17, -17);
      ctx.quadraticCurveTo(0, -14, -17, -17);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (low === 'n') {
      ctx.beginPath();
      ctx.moveTo(-16.5, 12.5);
      ctx.bezierCurveTo(-17.5, -1, -15, -12, -11.5, -20.5);
      ctx.lineTo(-14.5, -24);
      ctx.lineTo(-8.5, -27.5);
      ctx.lineTo(-11, -34.5);
      ctx.lineTo(-3.5, -31.5);
      ctx.lineTo(0.5, -36.5);
      ctx.lineTo(4.5, -30.5);
      ctx.bezierCurveTo(12, -26, 19.5, -17.5, 19, -11.5);
      ctx.bezierCurveTo(18.5, -7.5, 14.5, -5.5, 11.5, -7.5);
      ctx.lineTo(6.5, -9.5);
      ctx.bezierCurveTo(4, -5.5, 7.5, 1, 15.5, 12.5);
      ctx.quadraticCurveTo(0, 15.8, -16.5, 12.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = isW ? 'rgba(90,62,28,0.45)' : 'rgba(203,213,225,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -23); ctx.quadraticCurveTo(-12.5, -12, -11, 5);
      ctx.moveTo(4, -15); ctx.quadraticCurveTo(9, -13, 13.5, -10.5);
      ctx.stroke();

      ctx.fillStyle = goldHi;
      ctx.beginPath(); ctx.arc(5.2, -22, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isW ? '#291c0d' : '#020617';
      ctx.beginPath(); ctx.arc(5.6, -22, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(15.2, -11.2, 1.3, 0, Math.PI * 2); ctx.fill();
    } else if (low === 'b') {
      ctx.beginPath();
      ctx.moveTo(-16, 12.5);
      ctx.bezierCurveTo(-11.5, 0, -8, -8, -6.5, -14);
      ctx.lineTo(6.5, -14);
      ctx.bezierCurveTo(8, -8, 11.5, 0, 16, 12.5);
      ctx.quadraticCurveTo(0, 15.5, -16, 12.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.beginPath(); ctx.ellipse(0, -14, 11.5, 3.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -37);
      ctx.bezierCurveTo(15.5, -27, 14.5, -15.5, 8, -13);
      ctx.lineTo(-8, -13);
      ctx.bezierCurveTo(-14.5, -15.5, -15.5, -27, 0, -37);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = isW ? '#6b441a' : '#f59e0b';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-2.5, -27); ctx.lineTo(8.5, -18.5); ctx.stroke();

      ctx.fillStyle = cylGrad; ctx.strokeStyle = outlineCol; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, -40, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (low === 'q') {
      ctx.beginPath();
      ctx.moveTo(-17, 12.5);
      ctx.bezierCurveTo(-12.5, -1, -9, -10, -7.5, -17);
      ctx.lineTo(7.5, -17);
      ctx.bezierCurveTo(9, -10, 12.5, -1, 17, 12.5);
      ctx.quadraticCurveTo(0, 15.8, -17, 12.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.beginPath(); ctx.ellipse(0, -17, 12.8, 4.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -25, 8.5, Math.PI, 0); ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-12.5, -17);
      ctx.lineTo(-19.5, -33);
      ctx.lineTo(-9.5, -24);
      ctx.lineTo(-6, -38);
      ctx.lineTo(0, -25.5);
      ctx.lineTo(6, -38);
      ctx.lineTo(9.5, -24);
      ctx.lineTo(19.5, -33);
      ctx.lineTo(12.5, -17);
      ctx.quadraticCurveTo(0, -14.5, -12.5, -17);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      for (const [px, py] of [[-19.5,-34.5],[-6,-39.5],[0,-35.5],[6,-39.5],[19.5,-34.5]]) {
        ctx.fillStyle = goldHi;
        ctx.strokeStyle = goldAcc;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(px, py, 2.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    } else if (low === 'k') {
      ctx.beginPath();
      ctx.moveTo(-18, 12.5);
      ctx.bezierCurveTo(-13, -2, -9.5, -11, -8, -19);
      ctx.lineTo(8, -19);
      ctx.bezierCurveTo(9.5, -11, 13, -2, 18, 12.5);
      ctx.quadraticCurveTo(0, 16, -18, 12.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.beginPath(); ctx.ellipse(0, -19, 13.8, 4.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-11.5, -19.5);
      ctx.quadraticCurveTo(-16.5, -28, -12, -33);
      ctx.quadraticCurveTo(0, -37.5, 12, -33);
      ctx.quadraticCurveTo(16.5, -28, 11.5, -19.5);
      ctx.quadraticCurveTo(0, -17, -11.5, -19.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      const crossG = ctx.createLinearGradient(-9, -50, 9, -32);
      crossG.addColorStop(0, '#fef9c3');
      crossG.addColorStop(0.5, '#f59e0b');
      crossG.addColorStop(1, '#92400e');
      ctx.fillStyle = crossG;
      ctx.strokeStyle = isW ? '#78350f' : '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-2.9, -49.5, 5.8, 17); ctx.strokeRect(-2.9, -49.5, 5.8, 17);
      ctx.fillRect(-8.8, -44.2, 17.6, 5.4); ctx.strokeRect(-8.8, -44.2, 17.6, 5.4);
    }

    ctx.beginPath();
    ctx.ellipse(-6.5, -6, 2.5, 13, -0.14, 0, Math.PI * 2);
    ctx.fillStyle = isW ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.22)';
    ctx.fill();

    ctx.restore();
  },

  draw() {
    this.fitBoard();
    const cv = document.getElementById('chessCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);

    const { padX, padY, cell } = this.boardMetrics(W);
    const flip = this.isFlipped();
    const sqRect = (r, c) => [padX + (flip ? 7 - c : c) * cell, padY + (flip ? 7 - r : r) * cell];

    if (this._lastMove) {
      ctx.fillStyle = 'rgba(250,204,21,0.34)';
      const [fx, fy] = sqRect(this._lastMove.fr, this._lastMove.fc);
      const [tx, ty] = sqRect(this._lastMove.tr, this._lastMove.tc);
      ctx.fillRect(fx, fy, cell, cell);
      ctx.fillRect(tx, ty, cell, cell);
    }

    if (this.inCheck(this.board, this.turn)) {
      const kp = this.findKing(this.board, this.turn);
      if (kp) {
        const [kx, ky] = this.cellCenter(kp[0], kp[1], W);
        const rg = ctx.createRadialGradient(kx, ky, 8, kx, ky, cell * 0.62);
        rg.addColorStop(0, 'rgba(239,68,68,0.94)');
        rg.addColorStop(0.65, 'rgba(220,38,38,0.45)');
        rg.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = rg;
        const [rx, ry] = sqRect(kp[0], kp[1]);
        ctx.fillRect(rx, ry, cell, cell);
      }
    }

    for (const m of this.validMoves) {
      const [mx, my] = this.cellCenter(m.tr, m.tc, W);
      if (m.cap) {
        ctx.beginPath(); ctx.arc(mx, my, cell * 0.43, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(244,63,94,0.92)'; ctx.lineWidth = 7; ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(mx, my, cell * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15,23,42,0.42)'; ctx.fill();
        ctx.beginPath(); ctx.arc(mx, my, cell * 0.13, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.92)'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }

    const now = performance.now();
    for (const fx of this._fx) {
      const t = Math.min(1, (now - fx.start) / fx.dur);
      const [x, y] = this.cellCenter(fx.r, fx.c, W);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.arc(x, y, 18 + t * 50, 0, Math.PI * 2);
      ctx.strokeStyle = fx.color; ctx.lineWidth = 8 * (1 - t); ctx.stroke();
      ctx.restore();
    }

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flip ? 7 - vr : vr;
        const c = flip ? 7 - vc : vc;
        const p = this.board[r][c];
        if (!p) continue;
        if (this._anim && this._anim.tr === r && this._anim.tc === c) continue;
        const [x, y] = this.cellCenter(r, c, W);
        const isSel = this.selected && this.selected[0] === r && this.selected[1] === c;
        this.drawPiece3D(ctx, x, y, p, cell, isSel, 0);
      }
    }

    if (this._anim) {
      const t = Math.min(1, (now - this._anim.start) / this._anim.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const [x1, y1] = this.cellCenter(this._anim.fr, this._anim.fc, W);
      const [x2, y2] = this.cellCenter(this._anim.tr, this._anim.tc, W);
      const ax = x1 + (x2 - x1) * ease;
      const ay = y1 + (y2 - y1) * ease;
      const lift = Math.sin(t * Math.PI) * (this._anim.isKnight ? 46 : (this._anim.isCap ? 26 : 12));
      this.drawPiece3D(ctx, ax, ay, this._anim.piece, cell, false, lift);
    }
  },

  updateHud() {
    const flip = this.isFlipped();
    const topCol = flip ? 'w' : 'b';
    const botCol = flip ? 'b' : 'w';
    const inRoom = Boolean(this.online && State.roomCode);

    const rnd = document.getElementById('chRoundBadge');
    if (rnd) rnd.textContent = `Ronde ${State.roundNumber}`;

    const btnInv = document.getElementById('chBtnInvite');
    const btnShr = document.getElementById('chBtnShare');
    if (btnInv) btnInv.style.display = (inRoom && State.isHost) ? 'inline-flex' : 'none';
    if (btnShr) btnShr.style.display = inRoom ? 'inline-flex' : 'none';

    const botBar = document.getElementById('chBotBar');
    if (botBar) botBar.classList.toggle('in-room', inRoom);

    const sym = { p:'♟', n:'♞', b:'♝', r:'♜', q:'♛', P:'♙', N:'♘', B:'♗', R:'♖', Q:'♕' };
    const scoreSide = (list) => list.reduce((s, p) => s + Math.round((this.VAL[p.toLowerCase()] || 0) / 100), 0);
    const diffW = scoreSide(this.captured.w) - scoreSide(this.captured.b);

    const setBar = (prefix, col) => {
      const bar = document.getElementById(prefix + 'Bar');
      const dot = document.getElementById(prefix + 'Dot');
      const nm = document.getElementById(prefix + 'Name');
      const caps = document.getElementById(prefix + 'Caps');
      const mat = document.getElementById(prefix + 'Mat');
      if (bar) bar.classList.toggle('active-turn', !this.over && this.turn === col);
      if (dot) dot.className = 'chess-p-dot ' + col;
      if (nm) nm.textContent = this.playerName(col);
      if (caps) caps.textContent = this.captured[col].map(p => sym[p] || '').join('');
      const adv = col === 'w' ? diffW : -diffW;
      if (mat) {
        if (adv > 0) { mat.textContent = '+' + adv; mat.style.display = 'inline-block'; }
        else { mat.style.display = 'none'; }
      }
    };
    setBar('chTop', topCol);
    setBar('chBot', botCol);

    const isCheck = !this.over && this.inCheck(this.board, this.turn);
    const colDot = this.turn === 'w' ? '#f8fafc' : '#94a3b8';
    const turnHtml = `<span style="color:${colDot}">●</span> ${this.playerName(this.turn)}${isCheck ? ' • <b style="color:#fb7185">SKAK!</b>' : ''}`;
    const tbTurn = document.getElementById('chTopTurnTxt');
    if (tbTurn) tbTurn.innerHTML = turnHtml;
    const arenaTurn = document.getElementById('arenaTurnInfo');
    if (arenaTurn) arenaTurn.innerHTML = turnHtml;

    const note = document.getElementById('chStatusNote');
    const drawFloat = document.getElementById('chDrawFloat');
    const drawMsg = document.getElementById('chDrawMsg');
    const drawBtn = document.getElementById('chDrawNextBtn');
    const resBtn = document.getElementById('chResignBtn');
    if (resBtn) resBtn.disabled = this.over;

    if (this.drawText) {
      if (note) note.innerHTML = `<strong style="color:#fde047">${this.drawText}</strong>`;
      if (drawMsg) drawMsg.textContent = this.drawText;
      if (drawFloat) drawFloat.style.display = 'flex';
      if (drawBtn) drawBtn.style.display = (!this.online || State.isHost) ? 'inline-flex' : 'none';
    } else {
      if (drawFloat) drawFloat.style.display = 'none';
      if (note) {
        const chk = isCheck ? '<div style="color:#fb7185;font-weight:800;margin-top:3px">⚠️ RAJA DALAM ANCAMAN SKAK!</div>' : '';
        note.innerHTML = `${!this.online ? `🤖 AI: <b style="color:#fbbf24">${this.aiTierLabel()}</b><br>` : ''}Giliran: <b>${this.playerName(this.turn)}</b>${chk}`;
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
