/* =========================================================
   MODUL GAME 3: LUDO HEXA 3D (2–6 PEMAIN SECARA DINAMIS)
   ========================================================= */
const LudoGame = {
  title: 'LUDO HEXA',
  players: [], turn: 0, dice: 0, awaitingMove: false, over: false, online: false,
  _aiTimer: null,
  COLORS: ['#f43f5e', '#38bdf8', '#10b981', '#fbbf24', '#a855f7', '#06b6d4'],
  SEAT_MAP: { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] },
  SAFE: [0, 8, 12, 20, 24, 32, 36, 44, 48, 56, 60, 68],
  destroy() {
    clearTimeout(this._aiTimer);
  },
  init(opts = {}) {
    this.destroy();
    this.online = !!opts.online;
    const n = Math.min(6, Math.max(2, opts.maxPlayers || 4));
    const seats = this.SEAT_MAP[n];
    this.players = seats.map((sector, i) => ({
      sector, color: this.COLORS[sector],
      name: this.online ? (State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`)) : (i === 0 ? (State.user?.nickname || 'Kamu') : `AI ${i}`),
      isAI: !this.online && i > 0,
      tokens: [-1, -1, -1, -1]
    }));
    this.turn = 0; this.dice = 0; this.awaitingMove = false; this.over = false;
    document.getElementById('gameWorkspace').innerHTML = `
      <div class="board-stage"><canvas id="ludoCanvas" class="board3d" width="540" height="540"></canvas></div>
      <div class="side-panel">
        <div id="ludoDiceBox" style="font-size:2.2rem;text-align:center;font-family:var(--font-logo);color:#fbbf24">🎲 -</div>
        <button id="ludoRollBtn" class="btn3d gold" onclick="LudoGame.roll()">🎲 Kocok Dadu</button>
        <div class="small-muted">Klik pion menyala untuk melangkah. Dadu 6 keluar base &amp; bonus jalan!</div>
        <div id="ludoRoster"></div>
      </div>`;
    document.getElementById('ludoCanvas').addEventListener('pointerdown', e => this.onClick(e));
    this.draw(); this.updateHud();
  },
  trackXY(idx72, W) {
    const cx = W / 2, cy = W / 2, R = W * 0.41;
    const ang = (idx72 / 72) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(ang) * R, cy + Math.sin(ang) * R];
  },
  tokenXY(p, ti, W) {
    const cx = W / 2, cy = W / 2, step = p.tokens[ti];
    const baseAng = (p.sector / 6) * Math.PI * 2 - Math.PI / 2;
    if (step === -1) {
      const br = W * 0.28, a = baseAng + (ti - 1.5) * 0.17;
      return [cx + Math.cos(a) * br, cy + Math.sin(a) * br];
    }
    if (step >= 77) return [cx + Math.cos(baseAng) * 16, cy + Math.sin(baseAng) * 16];
    if (step >= 72) {
      const k = step - 72;
      const r = W * 0.34 - k * (W * 0.056);
      return [cx + Math.cos(baseAng) * r, cy + Math.sin(baseAng) * r];
    }
    const gIdx = (p.sector * 12 + step) % 72;
    return this.trackXY(gIdx, W);
  },
  validTokens(p, d) {
    return p.tokens.map((st, i) => {
      if (st === -1) return d === 6 ? i : -1;
      if (st + d <= 77) return i;
      return -1;
    }).filter(i => i >= 0);
  },
  roll() {
    if (this.awaitingMove || this.over) return;
    if (!this.online && this.players[this.turn].isAI) return;
    if (this.online && this.turn !== State.seatIndex) return UI.toast('Bukan giliranmu!');
    if (this.online && !State.isHost) { Net.broadcast({ type: 'ACTION', payload: { act: 'ROLL' } }); return; }
    this.execRoll();
  },
  handleRemoteAction(p) {
    if (!p || this.over) return;
    if (p.act === 'ROLL') this.execRoll();
    else if (p.act === 'MOVE' && typeof p.ti === 'number') this.execMove(p.ti);
  },
  execRoll() {
    SFX.dice();
    this.dice = 1 + Math.floor(Math.random() * 6);
    const box = document.getElementById('ludoDiceBox');
    if (box) box.textContent = '🎲 ' + this.dice;
    const p = this.players[this.turn];
    const valids = this.validTokens(p, this.dice);
    if (!valids.length) {
      UI.toast(`${p.name} dapat ${this.dice} (tidak ada pion bisa jalan).`);
      this.nextTurn(false); return;
    }
    this.awaitingMove = true; this.draw(); this.syncIfHost();
    if (!this.online && p.isAI) this._aiTimer = setTimeout(() => { if (!this.over) this.aiChoose(valids); }, 480);
    else if (valids.length === 1) this._aiTimer = setTimeout(() => { if (!this.over) this.execMove(valids[0]); }, 300);
  },
  onClick(e) {
    if (!this.awaitingMove || this.over) return;
    if (!this.online && this.players[this.turn].isAI) return;
    if (this.online && this.turn !== State.seatIndex) return;
    const cv = document.getElementById('ludoCanvas'), rect = cv.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (cv.width / rect.width), y = (e.clientY - rect.top) * (cv.height / rect.height);
    const p = this.players[this.turn], valids = this.validTokens(p, this.dice);
    for (const ti of valids) {
      const [tx, ty] = this.tokenXY(p, ti, cv.width);
      if (Math.hypot(x - tx, y - ty) <= 22) {
        if (this.online && !State.isHost) Net.broadcast({ type: 'ACTION', payload: { act: 'MOVE', ti } });
        else this.execMove(ti);
        return;
      }
    }
  },
  aiChoose(valids) {
    const p = this.players[this.turn];
    if (State.aiLevel === 'mudah') { this.execMove(valids[Math.floor(Math.random() * valids.length)]); return; }
    let bestTi = valids[0], bestScore = -999;
    for (const ti of valids) {
      const st = p.tokens[ti], nxt = st === -1 ? 0 : st + this.dice;
      let sc = nxt === 77 ? 120 : (st === -1 ? 60 : nxt);
      if (nxt < 72) {
        const gIdx = (p.sector * 12 + nxt) % 72;
        if (this.SAFE.includes(gIdx)) sc += 28;
        this.players.forEach((op, oi) => {
          if (oi === this.turn) return;
          op.tokens.forEach(ost => {
            if (ost >= 0 && ost < 72 && ((op.sector * 12 + ost) % 72) === gIdx && !this.SAFE.includes(gIdx)) sc += 95;
          });
        });
      }
      if (sc > bestScore) { bestScore = sc; bestTi = ti; }
    }
    this.execMove(bestTi);
  },
  execMove(ti) {
    const p = this.players[this.turn];
    const st = p.tokens[ti];
    p.tokens[ti] = st === -1 ? 0 : st + this.dice;
    let bonus = this.dice === 6;
    if (p.tokens[ti] === 77) { UI.toast(`⭐ Pion ${p.name} masuk FINISH!`); bonus = true; SFX.capture(); }
    else SFX.move();
    if (p.tokens[ti] >= 0 && p.tokens[ti] < 72) {
      const gIdx = (p.sector * 12 + p.tokens[ti]) % 72;
      if (!this.SAFE.includes(gIdx)) {
        this.players.forEach((op, oi) => {
          if (oi === this.turn) return;
          op.tokens.forEach((ost, oti) => {
            if (ost >= 0 && ost < 72 && ((op.sector * 12 + ost) % 72) === gIdx) {
              op.tokens[oti] = -1; bonus = true; SFX.capture();
              UI.toast(`💥 ${p.name} memulangkan pion ${op.name}!`);
            }
          });
        });
      }
    }
    this.awaitingMove = false;
    if (p.tokens.every(t => t === 77)) {
      this.over = true; this.draw(); this.updateHud(); this.syncIfHost();
      const sorted = this.players.map((pl, idx) => ({
        seat: idx,
        name: pl.name,
        fin: pl.tokens.filter(t => t === 77).length,
        prog: pl.tokens.reduce((s, t) => s + (t < 0 ? 0 : t + 1), 0)
      })).sort((a, b) => (b.fin - a.fin) || (b.prog - a.prog) || (a.seat === this.turn ? -1 : 1));
      const rankings = sorted.map((x, i) => ({
        seat: x.seat,
        name: x.name,
        rank: i + 1,
        detail: `${x.fin}/4 pion Finish`
      }));
      App.declareWinner('ludo', this.turn, `👑 ${p.name} Menang Ludo Hexa!`, false, rankings);
      return;
    }
    this.nextTurn(bonus);
  },
  nextTurn(bonus) {
    if (!bonus) this.turn = (this.turn + 1) % this.players.length;
    this.draw(); this.updateHud(); this.syncIfHost();
    if (!this.over && !this.online && this.players[this.turn].isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.execRoll(); }, 550);
    }
  },
  updateHud() {
    const cur = this.players[this.turn];
    document.getElementById('arenaTurnInfo').textContent = `Giliran: ${cur.name}`;
    const roster = document.getElementById('ludoRoster');
    if (roster) {
      roster.innerHTML = this.players.map((p, i) => `
        <div class="list-row" style="border-color:${i===this.turn?p.color:'var(--border)'}">
          <span><b style="color:${p.color}">●</b> ${p.name}</span>
          <strong>${p.tokens.filter(t => t === 77).length}/4 👑</strong>
        </div>`).join('');
    }
  },
  draw() {
    const cv = document.getElementById('ludoCanvas'); if (!cv) return;
    const ctx = cv.getContext('2d'), W = cv.width, cx = W / 2, cy = W / 2;
    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, W * 0.52);
    bg.addColorStop(0, '#1e293b'); bg.addColorStop(1, '#090f24');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);

    for (let i = 0; i < 72; i++) {
      const [x, y] = this.trackXY(i, W);
      const isStart = i % 12 === 0;
      const isSafe = this.SAFE.includes(i);
      ctx.beginPath(); ctx.arc(x, y, isStart ? 9.5 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = isStart ? this.COLORS[i / 12] : (isSafe ? '#fde047' : '#334155');
      ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2 - Math.PI / 2;
      for (let k = 0; k < 5; k++) {
        const r = W * 0.34 - k * (W * 0.056);
        ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 8, 0, Math.PI * 2);
        ctx.fillStyle = this.COLORS[s]; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fillStyle = '#d97706'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fde047'; ctx.stroke();
    ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👑', cx, cy + 1);

    const activeValids = this.awaitingMove ? this.validTokens(this.players[this.turn], this.dice) : [];
    this.players.forEach((p, pi) => {
      p.tokens.forEach((st, ti) => {
        const [x, y] = this.tokenXY(p, ti, W);
        const hi = pi === this.turn && activeValids.includes(ti);
        ctx.beginPath(); ctx.arc(x, y + 3, 11, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, hi ? 13 : 10, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill();
        ctx.lineWidth = hi ? 3.5 : 2; ctx.strokeStyle = hi ? '#fde047' : '#fff'; ctx.stroke();
      });
    });
  },
  syncNames() {
    if (!this.online) return;
    this.players.forEach((p, i) => { p.name = State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`); });
    this.updateHud();
  },
  snapshot() { return { players: this.players, turn: this.turn, dice: this.dice, awaitingMove: this.awaitingMove, over: this.over }; },
  syncIfHost() { if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() }); },
  applySnapshot(s) {
    this.players = s.players; this.turn = s.turn; this.dice = s.dice; this.awaitingMove = s.awaitingMove; this.over = s.over;
    const box = document.getElementById('ludoDiceBox');
    if (box) box.textContent = '🎲 ' + (s.dice || '-');
    this.draw(); this.updateHud();
  }
};

window.LudoGame = LudoGame;
if (window.GameModules) GameModules.register('ludo', LudoGame);
