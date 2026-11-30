/* =========================================================
   MODUL GAME 2: ULAR TANGGA 3D (100 PETAK + TAKTIK DADU)
   ========================================================= */
const SnakeGame = {
  title: 'ULAR TANGGA 3D',
  players: [], turn: 0, dice: 1, rolling: false, over: false, online: false,
  _rollIv: null, _aiTimer: null,
  LADDERS: { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 },
  SNAKES: { 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 97: 78 },
  COLORS: ['#38bdf8', '#f43f5e', '#10b981', '#fbbf24'],
  destroy() {
    clearInterval(this._rollIv);
    clearTimeout(this._aiTimer);
    this.rolling = false;
  },
  init(opts = {}) {
    this.destroy();
    this.online = !!opts.online;
    const n = opts.maxPlayers || 4;
    this.players = Array.from({ length: n }, (_, i) => ({
      name: this.online ? (State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`)) : (i === 0 ? (State.user?.nickname || 'Kamu') : `AI ${i}`),
      pos: 1, color: this.COLORS[i], isAI: !this.online && i > 0, reroll: 2
    }));
    this.turn = 0; this.dice = 1; this.rolling = false; this.over = false;
    document.getElementById('gameWorkspace').innerHTML = `
      <div class="board-stage"><canvas id="snakeCanvas" class="board3d" width="540" height="540"></canvas></div>
      <div class="side-panel">
        <div id="snakeDiceBox" style="font-size:2.4rem;text-align:center;font-family:var(--font-logo);color:#fbbf24">🎲 1</div>
        <button id="snakeRollBtn" class="btn3d gold" onclick="SnakeGame.roll(false)">🎲 Kocok Dadu</button>
        <button id="snakeRerollBtn" class="btn3d purple sm" onclick="SnakeGame.roll(true)">⚡ Dadu Taktik (<span id="snakeReCnt">2</span>)</button>
        <div id="snakeRoster"></div>
      </div>`;
    this.draw(); this.updateHud();
  },
  cellXY(num, W) {
    const s = W / 10, idx = num - 1, row = Math.floor(idx / 10);
    const col = row % 2 === 0 ? (idx % 10) : (9 - (idx % 10));
    return [col * s + s / 2, W - (row * s + s / 2)];
  },
  roll(tactical) {
    if (this.rolling || this.over) return;
    const p = this.players[this.turn];
    if (!this.online && p.isAI) return;
    if (this.online && this.turn !== State.seatIndex) return UI.toast('Tunggu giliranmu!');
    if (tactical && p.reroll <= 0) return UI.toast('Kesempatan Dadu Taktik habis!');
    if (this.online && !State.isHost) { Net.broadcast({ type: 'ACTION', payload: { tactical } }); return; }
    this.execRoll(tactical);
  },
  handleRemoteAction(p) {
    if (!p || this.rolling || this.over) return;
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
      if (box) box.textContent = '🎲 ' + (1 + Math.floor(Math.random() * 6));
      if (++ticks >= 7) {
        clearInterval(this._rollIv);
        this.dice = val;
        if (box) box.textContent = '🎲 ' + val;
        this.movePlayer(val);
      }
    }, 65);
  },
  movePlayer(val) {
    const p = this.players[this.turn];
    let nxt = p.pos + val;
    if (nxt > 100) nxt = 100 - (nxt - 100);
    p.pos = nxt; SFX.move();
    if (this.LADDERS[p.pos]) {
      UI.toast(`🪜 ${p.name} naik tangga ${p.pos} → ${this.LADDERS[p.pos]}!`);
      p.pos = this.LADDERS[p.pos]; SFX.capture();
    } else if (this.SNAKES[p.pos]) {
      UI.toast(`🐍 ${p.name} digigit ular ${p.pos} → ${this.SNAKES[p.pos]}!`);
      p.pos = this.SNAKES[p.pos]; SFX.err();
    }
    this.rolling = false;
    if (p.pos === 100) {
      this.over = true; this.draw(); this.updateHud(); this.syncIfHost();
      const sorted = this.players.map((pl, idx) => ({ seat: idx, name: pl.name, pos: pl.pos }))
        .sort((a, b) => (b.pos - a.pos) || (a.seat === this.turn ? -1 : 1));
      const rankings = sorted.map((x, i) => ({
        seat: x.seat,
        name: x.name,
        rank: i + 1,
        detail: x.pos === 100 ? 'Mencapai Petak 100 👑' : `Berhenti di Petak ${x.pos}`
      }));
      App.declareWinner('ular', this.turn, `🏆 ${p.name} Menang Ular Tangga 3D!`, false, rankings);
      return;
    }
    if (val !== 6) this.turn = (this.turn + 1) % this.players.length;
    else UI.toast(`🎲 ${p.name} dapat 6! Jalan lagi!`);
    this.draw(); this.updateHud(); this.syncIfHost();
    if (!this.over && !this.online && this.players[this.turn].isAI) {
      this._aiTimer = setTimeout(() => {
        if (this.over) return;
        const ai = this.players[this.turn];
        const useTac = (State.aiLevel === 'sulit' || State.aiLevel === 'extrim') && ai.reroll > 0 && Math.random() < 0.45;
        this.execRoll(useTac);
      }, 650);
    }
  },
  updateHud() {
    const cur = this.players[this.turn];
    document.getElementById('arenaTurnInfo').textContent = `Giliran: ${cur.name}`;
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
    const ctx = cv.getContext('2d'), W = cv.width, s = W / 10;
    for (let i = 1; i <= 100; i++) {
      const [cx, cy] = this.cellXY(i, W);
      const x = cx - s / 2, y = cy - s / 2;
      const alt = (Math.floor((i - 1) / 10) + ((i - 1) % 10)) % 2;
      ctx.fillStyle = i === 100 ? '#ca8a04' : (alt ? '#1e293b' : '#0f172a');
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.strokeRect(x, y, s, s);
      ctx.fillStyle = i === 100 ? '#fff' : 'rgba(226,232,240,0.55)';
      ctx.font = 'bold 11px sans-serif'; ctx.fillText(i === 100 ? '👑100' : i, x + 4, y + 13);
    }
    Object.entries(this.LADDERS).forEach(([a, b]) => {
      const [x1, y1] = this.cellXY(+a, W), [x2, y2] = this.cellXY(+b, W);
      const ang = Math.atan2(y2 - y1, x2 - x1), dx = Math.cos(ang + Math.PI / 2) * 8, dy = Math.sin(ang + Math.PI / 2) * 8;
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x1 + dx, y1 + dy); ctx.lineTo(x2 + dx, y2 + dy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1 - dx, y1 - dy); ctx.lineTo(x2 - dx, y2 - dy); ctx.stroke();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.5;
      for (let t = 0.15; t < 0.9; t += 0.18) {
        const rx = x1 + (x2 - x1) * t, ry = y1 + (y2 - y1) * t;
        ctx.beginPath(); ctx.moveTo(rx + dx, ry + dy); ctx.lineTo(rx - dx, ry - dy); ctx.stroke();
      }
    });
    Object.entries(this.SNAKES).forEach(([a, b]) => {
      const [x1, y1] = this.cellXY(+a, W), [x2, y2] = this.cellXY(+b, W);
      const mx = (x1 + x2) / 2 + 24, my = (y1 + y2) / 2 - 18;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1 + 4); ctx.quadraticCurveTo(mx, my + 4, x2, y2 + 4); ctx.stroke();
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(x1, y1, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x1 - 3, y1 - 2, 2, 0, Math.PI * 2); ctx.arc(x1 + 3, y1 - 2, 2, 0, Math.PI * 2); ctx.fill();
    });
    this.players.forEach((p, idx) => {
      const [cx, cy] = this.cellXY(p.pos, W);
      const ox = (idx % 2 === 0 ? -9 : 9), oy = (idx < 2 ? -8 : 8);
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy + 3, 10, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 10, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    });
  },
  syncNames() {
    if (!this.online) return;
    this.players.forEach((p, i) => { p.name = State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`); });
    this.updateHud();
  },
  snapshot() { return { players: this.players, turn: this.turn, dice: this.dice, over: this.over }; },
  syncIfHost() { if (this.online && State.isHost) Net.broadcast({ type: 'STATE', payload: this.snapshot() }); },
  applySnapshot(s) {
    this.players = s.players; this.turn = s.turn; this.dice = s.dice; this.over = s.over;
    const box = document.getElementById('snakeDiceBox');
    if (box) box.textContent = '🎲 ' + s.dice;
    this.draw(); this.updateHud();
  }
};

window.SnakeGame = SnakeGame;
if (window.GameModules) GameModules.register('ular', SnakeGame);
