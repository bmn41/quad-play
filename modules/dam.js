/* =========================================================
   MODUL GAME 1: DAM STRATEGI 5x5
   (AI PROGRESIF + 12 WARNA + GILIRAN PEMENANG)
   ========================================================= */
const DamGame = {
  title: 'DAM 5×5',
  board: [], turn: 1, selected: null, validMoves: [], chainPiece: null, over: false, online: false,
  _aiTimer: null, _aiDeadline: 0, _sessionColorsReady: false,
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
    this.online = !!opts.online;
    this.selected = null; this.validMoves = []; this.chainPiece = null; this.over = false;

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
      <div class="board-stage"><canvas id="damCanvas" class="board3d" width="520" height="520"></canvas></div>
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
          ${!this.online ? `🤖 Kekuatan AI Ronde ${State.roundNumber}: <b style="color:#fbbf24">${this.aiTierLabel()}</b> • ` : ''}
          Bebas tidak makan (tapi bidak yang tidak makan langsung <b>tereliminasi 🔥</b>). Capai base lawan = <b>RAJA 👑</b>!
        </div>
        <button id="damStopChainBtn" class="btn3d gold sm" style="display:none" onclick="DamGame.requestFinishChain()">✅ Selesai Giliran</button>
      </div>`;
    const cv = document.getElementById('damCanvas');
    cv.addEventListener('pointerdown', e => this.onClick(e));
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
  getMovesFor(board, r, c, onlyCapture = false) {
    const p = board[r][c]; if (!p) return [];
    const owner = p > 0 ? 1 : -1;
    const isKing = Math.abs(p) === 2;
    const moves = [];
    for (const [dr, dc] of this.DIRS) {
      if (!this.canEdge(r, c, dr, dc)) continue;
      if (!isKing) {
        const forward = owner === 1 ? -1 : 1;
        const nr = r + dr, nc = c + dc;
        if (!onlyCapture && dr !== -forward && board[nr][nc] === 0) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc, cap: null });
        }
        if (board[nr][nc] * owner < 0 && this.canEdge(nr, nc, dr, dc)) {
          const jr = nr + dr, jc = nc + dc;
          if (board[jr][jc] === 0) moves.push({ fr: r, fc: c, tr: jr, tc: jc, cap: [nr, nc] });
        }
      } else {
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
      if (board[r][c] * side > 0) all.push(...this.getMovesFor(board, r, c, false));
    }
    return all;
  },
  onClick(e) {
    if (this.over) return;
    if (!this.online && this.turn === -1) return;
    if (this.online && ((State.seatIndex === 0 && this.turn !== 1) || (State.seatIndex === 1 && this.turn !== -1))) return;
    const cv = document.getElementById('damCanvas');
    const rect = cv.getBoundingClientRect();
    let x = (e.clientX - rect.left) * (cv.width / rect.width);
    let y = (e.clientY - rect.top) * (cv.height / rect.height);
    const pad = 55, step = (cv.width - pad * 2) / 4;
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
    if (this.chainPiece) return;
    if (this.board[r][c] * this.turn > 0) {
      this.selected = [r, c];
      this.validMoves = this.getMovesFor(this.board, r, c, false);
      SFX.click(); this.draw();
    }
  },
  requestFinishChain() {
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'FINISH_CHAIN' } });
      return;
    }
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
  getCapturingPieces(board, side) {
    const list = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (board[r][c] * side > 0 && this.getMovesFor(board, r, c, true).length > 0) {
          list.push([r, c]);
        }
      }
    }
    return list;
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
    if (!movedPieceBurned) {
      if (p === 1 && m.tr === 0) { this.board[m.tr][m.tc] = 2; UI.toast(`👑 Bidak ${colName} naik jadi RAJA!`); }
      if (p === -1 && m.tr === 4) { this.board[m.tr][m.tc] = -2; UI.toast(`👑 Bidak ${colName} naik jadi RAJA!`); }
    }

    if (!m.cap && capPieces.length > 0) {
      let burned = 0;
      for (const [br, bc] of capPieces) {
        if (br === m.fr && bc === m.fc) {
          this.board[m.tr][m.tc] = 0;
          burned++;
        } else if (this.board[br][bc] * side > 0) {
          this.board[br][bc] = 0;
          burned++;
        }
      }
      if (burned > 0) {
        SFX.err();
        UI.toast(`🔥 ${burned} bidak ${colName} tereliminasi karena tidak memakan bidak lawan!`);
      }
    }

    if (m.cap) {
      const moreCaps = this.getMovesFor(this.board, m.tr, m.tc, true);
      if (moreCaps.length > 0) {
        if (!this.online && this.turn === -1) {
          this.draw(); this.updateHud();
          this._aiTimer = setTimeout(() => {
            if (!this.over) this.execMove(this.pickBestChainMove(moreCaps));
          }, 380);
          return;
        }
        this.chainPiece = [m.tr, m.tc];
        this.selected = [m.tr, m.tc];
        this.validMoves = moreCaps;
        const btn = document.getElementById('damStopChainBtn');
        if (btn && (!this.online || this.turn === this.mySide())) btn.style.display = 'inline-flex';
        UI.toast('🔥 Bisa makan lagi! Klik lingkaran merah untuk makan berantai.');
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
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiMove(); }, 380);
    }
  },
  pickBestChainMove(caps) {
    const pw = this.aiPower();
    if (pw <= 1) return caps[Math.floor(Math.random() * caps.length)];
    let best = caps[0], bestScore = -999999;
    for (const m of caps) {
      const nb = this.simulateMove(this.board, m, []);
      const further = this.getMovesFor(nb, m.tr, m.tc, true).length;
      const sc = this.evalBoard(nb, pw) + further * 75;
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    return best;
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
          const ms = this.getMovesFor(b, r, c, false);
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
        const more = this.getMovesFor(nb, cr, cc, true);
        if (!more.length) break;
        const cm = more[0];
        const cp = nb[cr][cc];
        nb[cr][cc] = 0;
        nb[cm.cap[0]][cm.cap[1]] = 0;
        let np = cp;
        if (cp === -1 && cm.tr === 4) np = -2;
        else if (cp === 1 && cm.tr === 0) np = 2;
        nb[cm.tr][cm.tc] = np;
        cr = cm.tr; cc = cm.tc;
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
      App.declareWinner('dam', 0, `🏆 ${this.playerName(1)} Menang Dam 5×5!`, false, rankings);
    } else if (c1 === 0 || (this.turn === 1 && !mNext.length)) {
      this.over = true;
      const rankings = [
        { seat: 1, name: this.playerName(-1), rank: 1, detail: `Sisa ${c2} bidak` },
        { seat: 0, name: this.playerName(1), rank: 2, detail: `Sisa ${c1} bidak` }
      ];
      App.declareWinner('dam', 1, `🏆 ${this.playerName(-1)} Menang Dam 5×5!`, false, rankings);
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
  draw() {
    const cv = document.getElementById('damCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width, pad = 55, step = (W - pad * 2) / 4;
    const flip = this.online && State.seatIndex === 1;
    const pos = (r, c) => [pad + (flip ? 4 - c : c) * step, pad + (flip ? 4 - r : r) * step];

    const bg = ctx.createLinearGradient(0, 0, W, W);
    bg.addColorStop(0, '#5c2d0c'); bg.addColorStop(0.5, '#3b1c06'); bg.addColorStop(1, '#261003');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 6; ctx.strokeRect(12, 12, W - 24, W - 24);

    ctx.strokeStyle = 'rgba(253,224,71,0.75)'; ctx.lineWidth = 3;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const [x1, y1] = pos(r, c);
      for (const [dr, dc] of [[0,1],[1,0],[1,1],[1,-1]]) {
        if (this.canEdge(r, c, dr, dc)) {
          const [x2, y2] = pos(r + dr, c + dc);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
      }
    }
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const [x, y] = pos(r, c);
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fillStyle = '#fde68a'; ctx.fill();
    }
    for (const m of this.validMoves) {
      const [x, y] = pos(m.tr, m.tc);
      ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fillStyle = m.cap ? 'rgba(244,63,94,0.45)' : 'rgba(56,189,248,0.42)'; ctx.fill();
      ctx.strokeStyle = m.cap ? '#fb7185' : '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
    }
    const colP1 = this.colorObj(1);
    const colP2 = this.colorObj(-1);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const v = this.board[r][c]; if (!v) continue;
      const [x, y] = pos(r, c);
      const isSel = this.selected && this.selected[0] === r && this.selected[1] === c;
      const pal = v > 0 ? colP1 : colP2;
      ctx.beginPath(); ctx.arc(x, y + 5, 22, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
      const grad = ctx.createRadialGradient(x - 7, y - 8, 3, x, y, 22);
      grad.addColorStop(0, pal.light); grad.addColorStop(0.55, pal.mid); grad.addColorStop(1, pal.dark);
      ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
      ctx.lineWidth = isSel ? 4 : 2.2;
      ctx.strokeStyle = isSel ? '#fde047' : (pal.id === 'white' ? '#334155' : 'rgba(255,255,255,0.75)');
      ctx.stroke();
      if (Math.abs(v) === 2) {
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('👑', x, y + 1);
      }
    }
  },
  syncIfHost() { if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() }); },
  snapshot() { return { board: this.board, turn: this.turn, over: this.over, colors: this.colors, chainPiece: this.chainPiece }; },
  applySnapshot(s) {
    this.board = s.board; this.turn = s.turn; this.over = s.over;
    if (s.colors) this.colors = { ...this.colors, ...s.colors };
    this.chainPiece = s.chainPiece || null;
    if (this.chainPiece && this.turn === this.mySide()) {
      this.selected = this.chainPiece;
      this.validMoves = this.getMovesFor(this.board, this.chainPiece[0], this.chainPiece[1], true);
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
