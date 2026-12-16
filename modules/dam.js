/* =========================================================
   MODUL GAME 1: DAM 3D MODERN
   - Papan Kayu Mahoni 3D + Ukiran Emas + Animasi Lompat 3D
   - Aturan Makan Mundur:
     * Bidak biasa: makan pertama HANYA maju/samping (tak bisa mundur),
       makan ke-2 & seterusnya (rantai) BISA makan mundur!
     * Raja (👑): bebas berjalan & makan segala arah (termasuk mundur)
   - AI Progresif per Ronde + 12 Pilihan Warna + Pemenang Jalan Duluan
   ========================================================= */
const DamGame = {
  title: 'DAM',
  board: [], turn: 1, selected: null, validMoves: [], chainPiece: null, over: false, online: false,
  _aiTimer: null, _aiDeadline: 0, _sessionColorsReady: false,
  _boardCache: null, _raf: null, _anim: null, _fx: [], _lastMove: null, _lastMoveId: 0,
  colors: { 1: 'blue', '-1': 'red' },
  COLORS: [
    { id: 'blue',    name: 'Biru Langit',    light: '#bae6fd', mid: '#0284c7', dark: '#0c4a6e', hex: '#38bdf8' },
    { id: 'red',     name: 'Merah Rubi',     light: '#fecdd3', mid: '#e11d48', dark: '#881337', hex: '#f43f5e' },
    { id: 'emerald', name: 'Hijau Zamrud',   light: '#a7f3d0', mid: '#059669', dark: '#064e3b', hex: '#10b981' },
    { id: 'gold',    name: 'Emas Amber',     light: '#fef08a', mid: '#d97706', dark: '#78350f', hex: '#f59e0b' },
    { id: 'purple',  name: 'Ungu Amethyst',  light: '#e9d5ff', mid: '#9333ea', dark: '#4c1d95', hex: '#a855f7' },
    { id: 'pink',    name: 'Pink Fuchsia',   light: '#fbcfe8', mid: '#db2777', dark: '#831843', hex: '#ec4899' },
    { id: 'cyan',    name: 'Cyan Tosca',     light: '#a5f3fc', mid: '#0891b2', dark: '#164e63', hex: '#06b6d4' },
    { id: 'orange',  name: 'Oranye Api',     light: '#fed7aa', mid: '#ea580c', dark: '#7c2d12', hex: '#f97316' },
    { id: 'lime',    name: 'Hijau Limau',    light: '#d9f99d', mid: '#65a30d', dark: '#365314', hex: '#84cc16' },
    { id: 'indigo',  name: 'Indigo Royal',   light: '#c7d2fe', mid: '#4f46e5', dark: '#312e81', hex: '#6366f1' },
    { id: 'white',   name: 'Putih Mutiara',  light: '#ffffff', mid: '#cbd5e1', dark: '#475569', hex: '#f8fafc' },
    { id: 'black',   name: 'Hitam Obsidian', light: '#cbd5e1', mid: '#334155', dark: '#020617', hex: '#64748b' }
  ],
  DIRS: [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],
  hasDiag(r, c) { return (r + c) % 2 === 0; },
  inBounds(r, c) { return r >= 0 && r < 5 && c >= 0 && c < 5; },
  canEdge(r, c, dr, dc) {
    if (!this.inBounds(r + dr, c + dc)) return false;
    if (dr !== 0 && dc !== 0) return this.hasDiag(r, c);
    return true;
  },
  destroy() {
    clearTimeout(this._aiTimer);
    cancelAnimationFrame(this._raf);
    this._anim = null;
    this._fx = [];
    this._sessionColorsReady = false;
  },
  mySide() {
    return (this.online && State.seatIndex === 1) ? -1 : 1;
  },
  colorObj(side) {
    const id = this.colors[side] || (side === 1 ? 'blue' : 'red');
    return this.COLORS.find(c => c.id === id) || this.COLORS[side === 1 ? 0 : 1];
  },
  pickDistinctColor(excludeId) {
    const found = this.COLORS.find(c => c.id !== excludeId);
    return found ? found.id : 'red';
  },
  aiPower() {
    const base = { mudah: 1, menengah: 2, sulit: 3, extrim: 4 }[State.aiLevel] || 2;
    return base + Math.max(0, (State.roundNumber || 1) - 1);
  },
  aiTierLabel() {
    const pw = this.aiPower();
    if (pw <= 1) return 'Pemula';
    if (pw === 2) return 'Menengah';
    if (pw === 3) return 'Taktis';
    if (pw === 4) return 'Master';
    if (pw === 5) return 'Grandmaster 🔥';
    return `Super AI Lv.${pw} ⚡`;
  },
  init(opts = {}) {
    clearTimeout(this._aiTimer);
    cancelAnimationFrame(this._raf);
    this.online = !!opts.online;
    this.selected = null; this.validMoves = []; this.chainPiece = null; this.over = false;
    this._anim = null; this._fx = []; this._lastMove = null; this._lastMoveId = 0;

    if (State.roundNumber === 1 || !this._sessionColorsReady) {
      const savedCol = localStorage.getItem('qp_dam_color');
      const validSaved = this.COLORS.some(c => c.id === savedCol) ? savedCol : 'blue';
      const p1Col = (!this.online || State.isHost) ? validSaved : 'blue';
      const p2Col = p1Col === 'red' ? 'emerald' : 'red';
      this.colors = { 1: p1Col, '-1': p2Col };
      this._sessionColorsReady = true;
    }
    if (this.colors[1] === this.colors['-1']) {
      this.colors['-1'] = this.pickDistinctColor(this.colors[1]);
    }

    if (State.roundNumber > 1) {
      this.turn = State.lastWinnerIdx === 1 ? -1 : 1;
    } else {
      this.turn = 1;
    }

    this.board = Array.from({ length: 5 }, () => Array(5).fill(0));
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      if (r < 2 || (r === 2 && c < 2)) this.board[r][c] = -1;
      else if (r > 2 || (r === 2 && c > 2)) this.board[r][c] = 1;
    }
    this.board[2][2] = 0;

    const ws = document.getElementById('gameWorkspace');
    ws.innerHTML = `
      <div class="board-stage"><canvas id="damCanvas" class="board3d" width="720" height="720"></canvas></div>
      <div class="side-panel">
        <div class="flex-between">
          <strong><span id="damDot1">●</span> <span id="damP1Lbl">${this.playerName(1)}</span>: <span id="damCnt1">12</span></strong>
          <strong><span id="damDot2">●</span> <span id="damP2Lbl">${this.playerName(-1)}</span>: <span id="damCnt2">12</span></strong>
        </div>
        <div class="dam-color-bar">
          <span class="small-muted" style="font-weight:800;white-space:nowrap">🎨 Bidakmu:</span>
          <div id="damColorSwatches" class="dam-swatches"></div>
        </div>
        <div class="small-muted">
          ${!this.online ? `🤖 AI Ronde ${State.roundNumber}: <b style="color:#fbbf24">${this.aiTierLabel()}</b> • ` : ''}
          Bidak biasa: makan ke-1 <b>maju/samping</b>, makan berantai ke-2+ <b>bisa mundur &amp; tidak wajib</b> (makan 1 saja bebas berhenti). Tidak makan sama sekali saat ada peluang = <b>tereliminasi 🔥</b>. Base lawan = <b>RAJA 👑</b>.
        </div>
        <button id="damStopChainBtn" class="btn3d gold" style="display:none;width:100%" onclick="DamGame.requestFinishChain()">✅ Cukup Makan 1 • Selesai Giliran</button>
      </div>`;
    const cv = document.getElementById('damCanvas');
    cv.addEventListener('pointerdown', e => this.onClick(e));
    this.buildBoardCache(720);
    this.renderColorPicker();
    this.draw();
    this.updateHud();

    if (this.online && !State.isHost) {
      const savedGuest = localStorage.getItem('qp_dam_color');
      if (savedGuest && this.COLORS.some(c => c.id === savedGuest) && savedGuest !== this.colors[1] && savedGuest !== this.colors['-1']) {
        Net.broadcast({ type: 'ACTION', payload: { act: 'SET_COLOR', side: -1, colorId: savedGuest } });
      }
    }

    if (State.roundNumber > 1) {
      UI.toast(`🏆 Ronde ${State.roundNumber}: ${this.playerName(this.turn)} mulai duluan (Pemenang Ronde ${State.roundNumber - 1})!`);
    }
    if (!this.online && this.turn === -1) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiMove(); }, 700);
    }
  },
  renderColorPicker() {
    const box = document.getElementById('damColorSwatches');
    if (!box) return;
    const myS = this.mySide();
    const oppS = -myS;
    const myCol = this.colors[myS];
    const oppCol = this.colors[oppS];
    box.innerHTML = this.COLORS.map(c => {
      const isMine = c.id === myCol;
      const isOpp = this.online && c.id === oppCol;
      return `<button type="button" class="dam-swatch ${isMine ? 'active' : ''} ${isOpp ? 'taken' : ''}"
        style="background:radial-gradient(circle at 30% 30%, ${c.light}, ${c.mid} 60%, ${c.dark})"
        title="${c.name}${isOpp ? ' (Dipakai Lawan)' : ''}"
        ${isOpp ? 'disabled' : ''}
        onclick="DamGame.chooseColor('${c.id}')"></button>`;
    }).join('');
  },
  chooseColor(colorId) {
    if (!this.COLORS.some(c => c.id === colorId)) return;
    const myS = this.mySide();
    const oppS = -myS;
    if (this.colors[myS] === colorId) return;
    if (this.online && this.colors[oppS] === colorId) {
      SFX.err();
      return UI.toast('⛔ Warna ini sedang dipakai lawan! Pilih warna lain.');
    }
    localStorage.setItem('qp_dam_color', colorId);
    if (this.online && !State.isHost) {
      this.colors[myS] = colorId;
      SFX.click();
      this.renderColorPicker(); this.draw(); this.updateHud();
      Net.broadcast({ type: 'ACTION', payload: { act: 'SET_COLOR', side: myS, colorId } });
      return;
    }
    this.colors[myS] = colorId;
    if (!this.online && this.colors[oppS] === colorId) {
      this.colors[oppS] = this.pickDistinctColor(colorId);
    }
    SFX.click();
    this.renderColorPicker(); this.draw(); this.updateHud(); this.syncIfHost();
  },

  /* =========================================================
     ATURAN GERAK & MAKAN (allowBackCap = false pada makan ke-1,
     allowBackCap = true pada makan berantai ke-2 dan seterusnya)
     ========================================================= */
  getMovesFor(board, r, c, onlyCapture = false, allowBackCap = false) {
    const p = board[r][c]; if (!p) return [];
    const owner = p > 0 ? 1 : -1;
    const isKing = Math.abs(p) === 2;
    const moves = [];
    for (const [dr, dc] of this.DIRS) {
      if (!this.canEdge(r, c, dr, dc)) continue;
      if (!isKing) {
        const forward = owner === 1 ? -1 : 1;
        const nr = r + dr, nc = c + dc;
        // Langkah biasa: hanya maju atau samping (tidak boleh mundur)
        if (!onlyCapture && dr !== -forward && board[nr][nc] === 0) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc, cap: null });
        }
        // Langkah makan:
        // - Makan pertama (allowBackCap=false): TIDAK bisa mundur (dr !== -forward)
        // - Makan ke-2+ dalam rantai (allowBackCap=true): BISA mundur!
        if ((allowBackCap || dr !== -forward) && board[nr][nc] * owner < 0 && this.canEdge(nr, nc, dr, dc)) {
          const jr = nr + dr, jc = nc + dc;
          if (board[jr][jc] === 0) moves.push({ fr: r, fc: c, tr: jr, tc: jc, cap: [nr, nc] });
        }
      } else {
        // RAJA: bebas gerak & makan ke segala arah (maju, samping, mundur) jarak jauh
        let cr = r, cc = c, enemy = null;
        while (this.canEdge(cr, cc, dr, dc)) {
          cr += dr; cc += dc;
          const v = board[cr][cc];
          if (v === 0) {
            if (!enemy && !onlyCapture) moves.push({ fr: r, fc: c, tr: cr, tc: cc, cap: null });
            else if (enemy) moves.push({ fr: r, fc: c, tr: cr, tc: cc, cap: enemy });
          } else if (v * owner < 0) {
            if (enemy) break;
            enemy = [cr, cc];
          } else break;
        }
      }
    }
    return moves;
  },
  getAllMoves(board, side) {
    const all = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      if (board[r][c] * side > 0) all.push(...this.getMovesFor(board, r, c, false, false));
    }
    return all;
  },
  getCapturingPieces(board, side) {
    const list = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        // Hanya cek peluang makan pertama yang sah (non-Raja tidak termasuk makan mundur)
        if (board[r][c] * side > 0 && this.getMovesFor(board, r, c, true, false).length > 0) {
          list.push([r, c]);
        }
      }
    }
    return list;
  },
  boardPoint(r, c, W) {
    const pad = Math.round(W * 0.135);
    const step = (W - pad * 2) / 4;
    const flip = this.online && State.seatIndex === 1;
    return [pad + (flip ? 4 - c : c) * step, pad + (flip ? 4 - r : r) * step];
  },
  onClick(e) {
    if (this.over) return;
    if (!this.online && this.turn === -1) return;
    if (this.online && ((State.seatIndex === 0 && this.turn !== 1) || (State.seatIndex === 1 && this.turn !== -1))) return;
    const cv = document.getElementById('damCanvas');
    const rect = cv.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (cv.width / rect.width);
    const y = (e.clientY - rect.top) * (cv.height / rect.height);
    const pad = Math.round(cv.width * 0.135);
    const step = (cv.width - pad * 2) / 4;
    let c = Math.round((x - pad) / step), r = Math.round((y - pad) / step);
    if (this.online && State.seatIndex === 1) { r = 4 - r; c = 4 - c; }
    if (!this.inBounds(r, c)) return;

    const chosen = this.validMoves.find(m => m.tr === r && m.tc === c);
    if (chosen) {
      if (this.online && !State.isHost) {
        this.selected = null; this.validMoves = []; this.draw();
        Net.broadcast({ type: 'ACTION', payload: chosen });
        return;
      }
      this.execMove(chosen);
      return;
    }
    if (this.chainPiece) {
      // Klik ulang bidak yang baru makan = langsung selesai giliran (cukup makan 1)
      if (r === this.chainPiece[0] && c === this.chainPiece[1]) {
        this.requestFinishChain();
      }
      return;
    }
    if (this.board[r][c] * this.turn > 0) {
      this.selected = [r, c];
      this.validMoves = this.getMovesFor(this.board, r, c, false, false);
      SFX.click(); this.draw();
    }
  },
  requestFinishChain() {
    if (!this.chainPiece || this.over) return;
    if (this.online && !State.isHost) {
      this.chainPiece = null;
      this.selected = null;
      this.validMoves = [];
      const btn = document.getElementById('damStopChainBtn');
      if (btn) btn.style.display = 'none';
      SFX.click();
      this.draw();
      Net.broadcast({ type: 'ACTION', payload: { act: 'FINISH_CHAIN' } });
      return;
    }
    SFX.click();
    this.finishChain();
  },
  handleRemoteAction(p) {
    if (!p) return;
    if (p.act === 'SET_COLOR') {
      const side = p.side === -1 ? -1 : 1;
      if (this.COLORS.some(c => c.id === p.colorId) && this.colors[-side] !== p.colorId) {
        this.colors[side] = p.colorId;
        this.renderColorPicker(); this.draw(); this.updateHud(); this.syncIfHost();
      }
      return;
    }
    if (p.act === 'FINISH_CHAIN') {
      if (this.turn === -1 && this.chainPiece) this.finishChain();
      return;
    }
    if (typeof p.fr === 'number' && this.turn === -1 && !this.over) {
      this.execMove(p);
    }
  },

  /* --- ANIMASI GERAK & EFEK PARTIKEL 3D --- */
  triggerMoveAnim(m, pieceVal, burnedCells = []) {
    const now = performance.now();
    this._anim = {
      fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc,
      val: pieceVal, isCap: !!m.cap,
      start: now, dur: m.cap ? 250 : 175
    };
    if (m.cap) {
      this._fx.push({ r: m.cap[0], c: m.cap[1], color: '#fb7185', start: now, dur: 420 });
    }
    burnedCells.forEach(([br, bc]) => {
      this._fx.push({ r: br, c: bc, color: '#f97316', start: now, dur: 480 });
    });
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
    const p = this.board[m.fr][m.fc];
    if (!p) return;
    const side = p > 0 ? 1 : -1;
    const capPieces = !m.cap ? this.getCapturingPieces(this.board, side) : [];
    const movedPieceBurned = !m.cap && capPieces.some(([br, bc]) => br === m.fr && bc === m.fc);

    this.board[m.fr][m.fc] = 0;
    this.board[m.tr][m.tc] = p;
    if (m.cap) {
      this.board[m.cap[0]][m.cap[1]] = 0;
      SFX.capture();
    } else {
      SFX.move();
    }

    const colName = this.colorObj(side).name;
    let finalPiece = p;
    if (!movedPieceBurned) {
      if (p === 1 && m.tr === 0) { this.board[m.tr][m.tc] = 2; finalPiece = 2; UI.toast(`👑 Bidak ${colName} naik jadi RAJA!`); }
      if (p === -1 && m.tr === 4) { this.board[m.tr][m.tc] = -2; finalPiece = -2; UI.toast(`👑 Bidak ${colName} naik jadi RAJA!`); }
    }

    const burnedCells = [];
    if (!m.cap && capPieces.length > 0) {
      let burned = 0;
      for (const [br, bc] of capPieces) {
        if (br === m.fr && bc === m.fc) {
          this.board[m.tr][m.tc] = 0;
          burnedCells.push([m.tr, m.tc]);
          burned++;
        } else if (this.board[br][bc] * side > 0) {
          this.board[br][bc] = 0;
          burnedCells.push([br, bc]);
          burned++;
        }
      }
      if (burned > 0) {
        SFX.err();
        UI.toast(`🔥 ${burned} bidak ${colName} tereliminasi karena tidak memakan bidak lawan!`);
      }
    }

    this._lastMoveId++;
    this._lastMove = { id: this._lastMoveId, fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, cap: m.cap || null, val: finalPiece, burned: burnedCells };
    this.triggerMoveAnim(m, finalPiece, burnedCells);

    // Rantai makan beruntun bersifat OPSIONAL (tidak wajib makan 2+, cukup makan 1 bebas berhenti)
    if (m.cap) {
      const moreCaps = this.getMovesFor(this.board, m.tr, m.tc, true, true);
      if (moreCaps.length > 0) {
        if (!this.online && this.turn === -1) {
          const nextCap = this.pickBestChainMove(moreCaps);
          if (!nextCap) {
            this.finishChain();
            return;
          }
          this.draw(); this.updateHud();
          this._aiTimer = setTimeout(() => {
            if (!this.over) this.execMove(nextCap);
          }, 420);
          return;
        }
        this.chainPiece = [m.tr, m.tc];
        this.selected = [m.tr, m.tc];
        this.validMoves = moreCaps;
        const btn = document.getElementById('damStopChainBtn');
        if (btn && (!this.online || this.turn === this.mySide())) btn.style.display = 'inline-flex';
        UI.toast('🔥 Bisa makan lagi (tidak wajib)! Klik lingkaran merah untuk lanjut, atau klik bidakmu / Selesai Giliran untuk berhenti.');
        this.draw(); this.syncIfHost();
        return;
      }
    }
    this.finishChain();
     },
  finishChain() {
    clearTimeout(this._aiTimer);
    this.chainPiece = null; this.selected = null; this.validMoves = [];
    const btn = document.getElementById('damStopChainBtn');
    if (btn) btn.style.display = 'none';
    this.turn = -this.turn;
    this.checkWin(); this.draw(); this.updateHud(); this.syncIfHost();
    if (!this.over && !this.online && this.turn === -1) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiMove(); }, 420);
    }
  },

  /* =========================================================
     AI ADAPTIF PROGRESIF PER RONDE
     ========================================================= */
  pickBestChainMove(caps) {
    const pw = this.aiPower();
    if (pw <= 1) {
      // AI pemula kadang memilih berhenti setelah makan 1
      if (Math.random() < 0.35) return null;
      return caps[Math.floor(Math.random() * caps.length)];
    }
    this._aiDeadline = Date.now() + 220;
    const lookDepth = pw >= 3 ? 2 : 1;
    // Bandingkan skor jika berhenti setelah makan 1 vs lanjut makan ke-2+
    let bestScore = this.minimax(this.board, lookDepth, -999999, 999999, false, pw);
    let best = null;
    for (const m of caps) {
      const nb = this.simulateMove(this.board, m, []);
      const sc = this.minimax(nb, lookDepth, -999999, 999999, false, pw);
      if (sc > bestScore) {
        bestScore = sc;
        best = m;
      }
    }
    return best; // null = cukup makan 1, akhiri giliran
  },
  evalBoard(b, pw = 2) {
    let s = 0, c1 = 0, c2 = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const v = b[r][c];
        if (!v) continue;
        const centerBonus = (r === 2 && c === 2) ? 16 : ((r >= 1 && r <= 3 && c >= 1 && c <= 3) ? 8 : 0);
        const diagBonus = this.hasDiag(r, c) ? 6 : 0;
        if (v < 0) {
          c2++;
          if (v === -2) s += 330 + centerBonus * 1.4 + diagBonus;
          else s += 100 + r * 14 + centerBonus + diagBonus;
        } else {
          c1++;
          if (v === 2) s -= 330 + centerBonus * 1.4 + diagBonus;
          else s -= 100 + (4 - r) * 14 + centerBonus + diagBonus;
        }
      }
    }
    if (c1 === 0) return 50000;
    if (c2 === 0) return -50000;

    if (pw >= 3) {
      let aiCaps = 0, plCaps = 0, aiMob = 0, plMob = 0;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const v = b[r][c];
          if (!v) continue;
          const ms = this.getMovesFor(b, r, c, false, false);
          if (v < 0) {
            aiMob += ms.length;
            for (const m of ms) if (m.cap) aiCaps++;
          } else {
            plMob += ms.length;
            for (const m of ms) if (m.cap) plCaps++;
          }
        }
      }
      s += (aiMob - plMob) * (pw >= 4 ? 5 : 3);
      s += (aiCaps * 22) - (plCaps * 34);
    }
    return s;
  },
  simulateMove(b, m, capPieces) {
    const nb = b.map(r => r.slice());
    const p = nb[m.fr][m.fc];
    if (!p) return nb;
    const side = p > 0 ? 1 : -1;
    const burnedMoved = !m.cap && capPieces && capPieces.some(([br, bc]) => br === m.fr && bc === m.fc);
    nb[m.fr][m.fc] = 0;
    let nextP = p;
    if (!burnedMoved) {
      if (p === -1 && m.tr === 4) nextP = -2;
      else if (p === 1 && m.tr === 0) nextP = 2;
    }
    nb[m.tr][m.tc] = nextP;
    if (m.cap) {
      nb[m.cap[0]][m.cap[1]] = 0;
      let cr = m.tr, cc = m.tc, guard = 0;
      while (guard++ < 4) {
        // Rantai makan ke-2+ opsional (hanya lanjut jika lebih menguntungkan daripada berhenti)
        const more = this.getMovesFor(nb, cr, cc, true, true);
        if (!more.length) break;
        const sign = side === -1 ? 1 : -1;
        let bestScore = this.evalBoard(nb, 2) * sign;
        let bestCm = null, bestNextBoard = null;
        for (const cm of more) {
          const tb = nb.map(r => r.slice());
          const cp = tb[cr][cc];
          tb[cr][cc] = 0;
          tb[cm.cap[0]][cm.cap[1]] = 0;
          let np = cp;
          if (cp === -1 && cm.tr === 4) np = -2;
          else if (cp === 1 && cm.tr === 0) np = 2;
          tb[cm.tr][cm.tc] = np;
          const sc = this.evalBoard(tb, 2) * sign;
          if (sc > bestScore) {
            bestScore = sc;
            bestCm = cm;
            bestNextBoard = tb;
          }
        }
        if (!bestCm) break;
        for (let rr = 0; rr < 5; rr++) nb[rr] = bestNextBoard[rr];
        cr = bestCm.tr; cc = bestCm.tc;
      }
    } else if (capPieces && capPieces.length > 0) {
      for (const [br, bc] of capPieces) {
        if (br === m.fr && bc === m.fc) nb[m.tr][m.tc] = 0;
        else if (nb[br][bc] * side > 0) nb[br][bc] = 0;
      }
    }
    return nb;
  },
  orderMoves(b, moves, capPieces) {
    const hasCap = capPieces.length > 0;
    return moves.slice().sort((a, b2) => {
      const sa = (a.cap ? (Math.abs(b[a.cap[0]][a.cap[1]]) === 2 ? 200 : 120) : (hasCap ? -150 : 0))
        + (b[a.fr][a.fc] === -1 && a.tr === 4 ? 80 : 0)
        + (b[a.fr][a.fc] === 1 && a.tr === 0 ? 80 : 0)
        + (a.tr === 2 && a.tc === 2 ? 15 : 0);
      const sb = (b2.cap ? (Math.abs(b[b2.cap[0]][b2.cap[1]]) === 2 ? 200 : 120) : (hasCap ? -150 : 0))
        + (b[b2.fr][b2.fc] === -1 && b2.tr === 4 ? 80 : 0)
        + (b[b2.fr][b2.fc] === 1 && b2.tr === 0 ? 80 : 0)
        + (b2.tr === 2 && b2.tc === 2 ? 15 : 0);
      return sb - sa;
    });
  },
  minimax(b, depth, alpha, beta, maxing, pw) {
    const side = maxing ? -1 : 1;
    const moves = this.getAllMoves(b, side);
    if (!moves.length) return maxing ? (-45000 - depth * 100) : (45000 + depth * 100);
    if (depth === 0 || Date.now() > this._aiDeadline) return this.evalBoard(b, pw);
    const capPieces = this.getCapturingPieces(b, side);
    const ordered = this.orderMoves(b, moves, capPieces);
    if (maxing) {
      let best = -999999;
      for (const m of ordered) {
        const nb = this.simulateMove(b, m, capPieces);
        best = Math.max(best, this.minimax(nb, depth - 1, alpha, beta, false, pw));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = 999999;
      for (const m of ordered) {
        const nb = this.simulateMove(b, m, capPieces);
        best = Math.min(best, this.minimax(nb, depth - 1, alpha, beta, true, pw));
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
      return best;
    }
  },
  aiMove() {
    const moves = this.getAllMoves(this.board, -1);
    if (!moves.length) { this.checkWin(); return; }
    const pw = this.aiPower();
    const capPieces = this.getCapturingPieces(this.board, -1);
    const ordered = this.orderMoves(this.board, moves, capPieces);
    let pick = ordered[0];

    if (pw === 1 && Math.random() < 0.45) {
      const safe = capPieces.length ? moves.filter(m => m.cap) : moves;
      const pool = safe.length ? safe : moves;
      pick = pool[Math.floor(Math.random() * pool.length)];
    } else {
      let totalPieces = 0;
      this.board.forEach(row => row.forEach(v => { if (v) totalPieces++; }));
      let depth = pw === 1 ? 1 : (pw === 2 ? 2 : (pw === 3 ? 3 : (pw === 4 ? 4 : 5)));
      if (totalPieces <= 9 && pw >= 3) depth = Math.min(6, depth + 1);

      this._aiDeadline = Date.now() + Math.min(480, 160 + pw * 55);
      let best = -999999;
      for (const m of ordered) {
        const nb = this.simulateMove(this.board, m, capPieces);
        const jitter = pw <= 2 ? (Math.random() * 8) : 0;
        const sc = this.minimax(nb, depth - 1, -999999, 999999, false, pw) + jitter;
        if (sc > best) { best = sc; pick = m; }
      }
    }
    this.execMove(pick);
  },
  playerName(side) {
    if (this.online) {
      return side === 1
        ? (State.roomPlayers[0]?.nick || `Host (${this.colorObj(1).name})`)
        : (State.roomPlayers[1]?.nick || 'Menunggu Lawan...');
    }
    return side === 1 ? (State.user?.nickname || 'Kamu') : `AI (${this.aiTierLabel()})`;
  },
  syncNames() {
    this.renderColorPicker();
    this.updateHud();
  },
  checkWin() {
    let c1 = 0, c2 = 0;
    this.board.forEach(row => row.forEach(v => { if (v > 0) c1++; else if (v < 0) c2++; }));
    const e1 = document.getElementById('damCnt1');
    const e2 = document.getElementById('damCnt2');
    if (e1) e1.textContent = c1;
    if (e2) e2.textContent = c2;
    const mNext = this.getAllMoves(this.board, this.turn);
    if (c2 === 0 || (this.turn === -1 && !mNext.length)) {
      this.over = true;
      const rankings = [
        { seat: 0, name: this.playerName(1), rank: 1, detail: `Sisa ${c1} bidak` },
        { seat: 1, name: this.playerName(-1), rank: 2, detail: `Sisa ${c2} bidak` }
      ];
      App.declareWinner('dam', 0, `🏆 ${this.playerName(1)} Menang Dam!`, false, rankings);
    } else if (c1 === 0 || (this.turn === 1 && !mNext.length)) {
      this.over = true;
      const rankings = [
        { seat: 1, name: this.playerName(-1), rank: 1, detail: `Sisa ${c2} bidak` },
        { seat: 0, name: this.playerName(1), rank: 2, detail: `Sisa ${c1} bidak` }
      ];
      App.declareWinner('dam', 1, `🏆 ${this.playerName(-1)} Menang Dam!`, false, rankings);
    }
  },
  updateHud() {
    let c1 = 0, c2 = 0;
    this.board.forEach(row => row.forEach(v => { if (v > 0) c1++; else if (v < 0) c2++; }));
    const e1 = document.getElementById('damCnt1');
    const e2 = document.getElementById('damCnt2');
    if (e1) e1.textContent = c1;
    if (e2) e2.textContent = c2;
    const d1 = document.getElementById('damDot1');
    const d2 = document.getElementById('damDot2');
    if (d1) d1.style.color = this.colorObj(1).hex;
    if (d2) d2.style.color = this.colorObj(-1).hex;
    const p1 = document.getElementById('damP1Lbl');
    const p2 = document.getElementById('damP2Lbl');
    if (p1) p1.textContent = this.playerName(1);
    if (p2) p2.textContent = this.playerName(-1);
    const activeCol = this.colorObj(this.turn);
    document.getElementById('arenaTurnInfo').innerHTML =
      `<span style="color:${activeCol.hex}">●</span> Giliran ${this.playerName(this.turn)}`;
  },

  /* =========================================================
     RENDER PAPAN KAYU 3D MEWAH (CACHED) + BIDAK 3D + MAHKOTA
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
    const off = document.createElement('canvas');
    off.width = W; off.height = W;
    const ctx = off.getContext('2d');
    const pad = Math.round(W * 0.135);
    const step = (W - pad * 2) / 4;
    const pt = (r, c) => [pad + c * step, pad + r * step];

    // 1. Bingkai Luar Kayu Mahoni 3D Tebal
    const outerBg = ctx.createLinearGradient(0, 0, W, W);
    outerBg.addColorStop(0, '#5a280c');
    outerBg.addColorStop(0.5, '#3b1806');
    outerBg.addColorStop(1, '#1d0a02');
    ctx.fillStyle = outerBg;
    ctx.fillRect(0, 0, W, W);

    // Bevel kilap bingkai luar + garis emas metalik
    const goldGrad = ctx.createLinearGradient(0, 0, W, W);
    goldGrad.addColorStop(0, '#fef08a');
    goldGrad.addColorStop(0.28, '#d97706');
    goldGrad.addColorStop(0.55, '#fde047');
    goldGrad.addColorStop(0.82, '#92400e');
    goldGrad.addColorStop(1, '#fef08a');
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 8;
    this.rRect(ctx, 14, 14, W - 28, W - 28, 22);
    ctx.stroke();

    // 2. Permukaan Papan Dalam Kayu Jati 3D Cekung + Spotlight Hangat
    const innerM = 34;
    this.rRect(ctx, innerM, innerM, W - innerM * 2, W - innerM * 2, 16);
    const boardGrad = ctx.createRadialGradient(W * 0.48, W * 0.44, 30, W * 0.5, W * 0.5, W * 0.54);
    boardGrad.addColorStop(0, '#7c3a14');
    boardGrad.addColorStop(0.55, '#4c2109');
    boardGrad.addColorStop(1, '#291003');
    ctx.fillStyle = boardGrad;
    ctx.fill();

    // Tekstur serat kayu halus
    ctx.save();
    this.rRect(ctx, innerM, innerM, W - innerM * 2, W - innerM * 2, 16);
    ctx.clip();
    for (let y = innerM; y < W - innerM; y += 7) {
      ctx.strokeStyle = (y % 14 === 0) ? 'rgba(255,220,160,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(innerM, y);
      ctx.bezierCurveTo(W * 0.33, y + Math.sin(y * 0.05) * 4, W * 0.66, y - Math.cos(y * 0.04) * 4, W - innerM, y);
      ctx.stroke();
    }
    // Bayangan bevel dalam
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 10;
    this.rRect(ctx, innerM, innerM, W - innerM * 2, W - innerM * 2, 16);
    ctx.stroke();
    ctx.restore();

    // List bingkai emas tipis dalam
    ctx.strokeStyle = 'rgba(253,224,71,0.55)';
    ctx.lineWidth = 2.2;
    this.rRect(ctx, innerM, innerM, W - innerM * 2, W - innerM * 2, 16);
    ctx.stroke();

    // 4 Paku Kunigan / Ornamen Sudut 3D
    for (const [cx, cy] of [[24, 24], [W - 24, 24], [24, W - 24], [W - 24, W - 24]]) {
      ctx.beginPath(); ctx.arc(cx, cy + 2, 6.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
      const rg = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 6.5);
      rg.addColorStop(0, '#fef9c3'); rg.addColorStop(0.55, '#eab308'); rg.addColorStop(1, '#78350f');
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fillStyle = rg; ctx.fill();
    }

    // 3. Jalur Ukiran 3D + Inlay Emas 5x5
    ctx.lineCap = 'round';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const [x1, y1] = pt(r, c);
        for (const [dr, dc] of [[0,1],[1,0],[1,1],[1,-1]]) {
          if (!this.canEdge(r, c, dr, dc)) continue;
          const [x2, y2] = pt(r + dr, c + dc);
          // Alur gelap terukir
          ctx.strokeStyle = 'rgba(15,6,1,0.75)';
          ctx.lineWidth = 11;
          ctx.beginPath(); ctx.moveTo(x1, y1 + 2); ctx.lineTo(x2, y2 + 2); ctx.stroke();
          // Garis emas utama
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 5.5;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          // Kilau atas garis emas
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x1, y1 - 1); ctx.lineTo(x2, y2 - 1); ctx.stroke();
        }
      }
    }

    // 4. 25 Soket Titik Pertemuan 3D (Medali Pusat lebih mewah)
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const [x, y] = pt(r, c);
        const isCenter = (r === 2 && c === 2);
        const isBase = (r === 0 || r === 4);
        const outerR = isCenter ? 20 : 14;

        // Lubang soket gelap
        ctx.beginPath(); ctx.arc(x, y + 2, outerR + 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(12,4,1,0.7)'; ctx.fill();

        // Cincin kuningan 3D
        const ng = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, outerR);
        ng.addColorStop(0, '#fef9c3');
        ng.addColorStop(0.55, isCenter ? '#f59e0b' : '#b45309');
        ng.addColorStop(1, '#451a03');
        ctx.beginPath(); ctx.arc(x, y, outerR, 0, Math.PI * 2);
        ctx.fillStyle = ng; ctx.fill();
        ctx.strokeStyle = isBase ? 'rgba(254,240,138,0.85)' : 'rgba(253,224,71,0.5)';
        ctx.lineWidth = isCenter ? 2.4 : 1.5;
        ctx.stroke();

        // Inti gelap soket tempat dudukan bidak
        ctx.beginPath(); ctx.arc(x, y, outerR * 0.56, 0, Math.PI * 2);
        ctx.fillStyle = isCenter ? '#78350f' : '#2c1104'; ctx.fill();

        // Bintang kecil di titik pusat [2,2]
        if (isCenter) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? 8.5 : 3.5;
            const ang = (k * Math.PI) / 4;
            const sx = x + Math.cos(ang) * rad, sy = y + Math.sin(ang) * rad;
            if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.closePath(); ctx.fill();
        }
      }
    }

    // Label kecil zona RAJA di atas & bawah bingkai
    ctx.save();
    ctx.font = '800 13px "Orbitron","Plus Jakarta Sans",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(254,240,138,0.62)';
    ctx.fillText('👑 ZONA RAJA 👑', W / 2, 54);
    ctx.fillText('👑 ZONA RAJA 👑', W / 2, W - 54);
    ctx.restore();

    this._boardCache = off;
  },

  drawCrown3D(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(-14, 9);
    ctx.lineTo(-16, -7);
    ctx.lineTo(-7, 0);
    ctx.lineTo(0, -12);
    ctx.lineTo(7, 0);
    ctx.lineTo(16, -7);
    ctx.lineTo(14, 9);
    ctx.closePath();
    const cg = ctx.createLinearGradient(0, -12, 0, 10);
    cg.addColorStop(0, '#fef9c3');
    cg.addColorStop(0.5, '#fbbf24');
    cg.addColorStop(1, '#b45309');
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Permata di puncak mahkota
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -12, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(0, 3, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  drawPiece3D(ctx, x, y, v, isSel, lift = 0) {
    const pal = v > 0 ? this.colorObj(1) : this.colorObj(-1);
    const isKing = Math.abs(v) === 2;
    const rad = isSel ? 31 : 29;
    const py = y - lift - (isSel ? 5 : 0);

    // Halo pemilihan
    if (isSel) {
      ctx.save();
      ctx.beginPath(); ctx.arc(x, py, rad + 9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253,224,71,0.34)'; ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }

    // Bayangan jatuh lembut di papan
    ctx.beginPath();
    ctx.ellipse(x + 3 + lift * 0.25, y + 10, rad + 2, rad * 0.78, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fill();

    // Dinding silinder 3D bawah (ketebalan keping fisik)
    ctx.beginPath(); ctx.arc(x, py + 7, rad, 0, Math.PI * 2);
    ctx.fillStyle = pal.dark; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();

    // Kubah permukaan atas glossy
    const grad = ctx.createRadialGradient(x - rad * 0.36, py - rad * 0.38, 3, x, py, rad);
    grad.addColorStop(0, pal.light);
    grad.addColorStop(0.45, pal.mid);
    grad.addColorStop(1, pal.dark);
    ctx.beginPath(); ctx.arc(x, py, rad, 0, Math.PI * 2);
    ctx.fillStyle = grad; ctx.fill();

    // Bingkai tepi bidak (Emas tebal khusus RAJA)
    ctx.lineWidth = isKing ? 4 : (isSel ? 3.5 : 2.2);
    ctx.strokeStyle = isKing ? '#fde047' : (isSel ? '#fef08a' : (pal.id === 'white' ? '#334155' : 'rgba(255,255,255,0.78)'));
    ctx.stroke();

    // Cincin ukiran 3D di dalam bidak
    ctx.beginPath(); ctx.arc(x, py, rad * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = isKing ? 'rgba(254,240,138,0.72)' : 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Kilau cahaya lengkung atas
    ctx.beginPath();
    ctx.ellipse(x - rad * 0.24, py - rad * 0.34, rad * 0.38, rad * 0.18, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fill();

    if (isKing) {
      this.drawCrown3D(ctx, x, py + 1, 0.95);
    }
  },

  draw() {
    const cv = document.getElementById('damCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width;
    if (!this._boardCache) this.buildBoardCache(W);
    ctx.drawImage(this._boardCache, 0, 0);

    // 1. Jalur panduan putus-putus & lingkaran tujuan sah 3D
    if (this.selected && this.validMoves.length) {
      const [sx, sy] = this.boardPoint(this.selected[0], this.selected[1], W);
      for (const m of this.validMoves) {
        const [tx, ty] = this.boardPoint(m.tr, m.tc, W);
        ctx.save();
        ctx.setLineDash([8, 7]);
        ctx.strokeStyle = m.cap ? 'rgba(251,113,133,0.85)' : 'rgba(56,189,248,0.8)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.restore();

        ctx.beginPath(); ctx.arc(tx, ty, 30, 0, Math.PI * 2);
        ctx.fillStyle = m.cap ? 'rgba(244,63,94,0.38)' : 'rgba(56,189,248,0.34)';
        ctx.fill();
        ctx.strokeStyle = m.cap ? '#fb7185' : '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.beginPath(); ctx.arc(tx, ty, 11, 0, Math.PI * 2);
        ctx.fillStyle = m.cap ? '#fda4af' : '#bae6fd';
        ctx.fill();
      }
    }

    // 2. Efek cincin ledakan saat bidak dimakan / tereliminasi
    const now = performance.now();
    for (const fx of this._fx) {
      const t = Math.min(1, (now - fx.start) / fx.dur);
      const [fxX, fxY] = this.boardPoint(fx.r, fx.c, W);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(fxX, fxY, 16 + t * 38, 0, Math.PI * 2);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 6 * (1 - t);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Gambar semua bidak 3D statis
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const v = this.board[r][c];
        if (!v) continue;
        if (this._anim && this._anim.tr === r && this._anim.tc === c) continue;
        const [x, y] = this.boardPoint(r, c, W);
        const isSel = this.selected && this.selected[0] === r && this.selected[1] === c;
        this.drawPiece3D(ctx, x, y, v, isSel, 0);
      }
    }

    // 4. Gambar bidak yang sedang melompat/bergerak (di lapisan paling atas)
    if (this._anim) {
      const t = Math.min(1, (now - this._anim.start) / this._anim.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const [x1, y1] = this.boardPoint(this._anim.fr, this._anim.fc, W);
      const [x2, y2] = this.boardPoint(this._anim.tr, this._anim.tc, W);
      const ax = x1 + (x2 - x1) * ease;
      const ay = y1 + (y2 - y1) * ease;
      const lift = Math.sin(t * Math.PI) * (this._anim.isCap ? 28 : 11);
      this.drawPiece3D(ctx, ax, ay, this._anim.val, false, lift);
    }
  },
  syncIfHost() { if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() }); },
  snapshot() {
    return {
      board: this.board, turn: this.turn, over: this.over,
      colors: this.colors, chainPiece: this.chainPiece,
      lastMove: this._lastMove
    };
  },
  applySnapshot(s) {
    this.board = s.board; this.turn = s.turn; this.over = s.over;
    if (s.colors) this.colors = { ...this.colors, ...s.colors };
    if (s.lastMove && s.lastMove.id && s.lastMove.id !== this._lastMoveId) {
      this._lastMoveId = s.lastMove.id;
      this._lastMove = s.lastMove;
      this.triggerMoveAnim(s.lastMove, s.lastMove.val, s.lastMove.burned || []);
    }
    this.chainPiece = s.chainPiece || null;
    if (this.chainPiece && this.turn === this.mySide()) {
      this.selected = this.chainPiece;
      // Rantai makan ke-2+: allowBackCap = true
      this.validMoves = this.getMovesFor(this.board, this.chainPiece[0], this.chainPiece[1], true, true);
      const btn = document.getElementById('damStopChainBtn');
      if (btn) btn.style.display = 'inline-flex';
    } else {
      this.selected = null; this.validMoves = [];
      const btn = document.getElementById('damStopChainBtn');
      if (btn) btn.style.display = 'none';
    }
    this.renderColorPicker();
    this.draw();
    this.updateHud();
  }
};

window.DamGame = DamGame;
if (window.GameModules) GameModules.register('dam', DamGame);
