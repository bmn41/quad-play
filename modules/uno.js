/* =========================================================
   MODUL GAME 5: UNO 3D HD ARENA
   - Tampilan Meja 3D Neon Dinamis mengikuti Warna Aktif
   - Kartu UNO 3D HD Glossy (0–9, Skip, Reverse, +2, Wild, +4)
   - Aturan Penuh: Tombol UNO!, Tangkap (+2), 2-Pemain Reverse=Skip
   - Terintegrasi Penuh dengan Room Online, Chat & Voice Chat
   ========================================================= */
const UnoGame = {
  title: 'UNO 3D',
  COLORS: ['red', 'blue', 'green', 'yellow'],
  COLOR_META: {
    red:    { name: 'Merah',  hex: '#ef4444', light: '#fca5a5', mid: '#dc2626', dark: '#7f1d1d', glow: 'rgba(239,68,68,.55)' },
    blue:   { name: 'Biru',   hex: '#3b82f6', light: '#93c5fd', mid: '#2563eb', dark: '#1e3a8a', glow: 'rgba(59,130,246,.55)' },
    green:  { name: 'Hijau',  hex: '#22c55e', light: '#86efac', mid: '#16a34a', dark: '#14532d', glow: 'rgba(34,197,94,.55)' },
    yellow: { name: 'Kuning', hex: '#eab308', light: '#fef08a', mid: '#ca8a04', dark: '#713f12', glow: 'rgba(234,179,8,.55)' }
  },

  players: [],
  drawPile: [],
  discard: [],
  turn: 0,
  dir: 1, // 1 = Searah Jarum Jam, -1 = Berlawanan
  activeColor: 'red',
  drewThisTurn: false,
  moveCount: 0,
  lastEvent: '',
  pendingWildCardId: null,
  over: false,
  online: false,
  drawCount: 0,
  _handScrollLeft: 0,
  _aiTimer: null,
  _catchTimer: null,

  destroy() {
    clearTimeout(this._aiTimer);
    clearTimeout(this._catchTimer);
    this.pendingWildCardId = null;
  },

  injectStyles() {
    if (document.getElementById('uno3dStyle')) return;
    const st = document.createElement('style');
    st.id = 'uno3dStyle';
    st.textContent = `
      .uno-arena{width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;border-radius:22px;padding:10px 10px 54px;position:relative;overflow:hidden;gap:8px;border:2.5px solid rgba(255,255,255,.22);box-shadow:inset 0 0 70px rgba(0,0,0,.72),0 18px 38px rgba(0,0,0,.6);transition:background .45s ease,border-color .45s ease}
      .uno-arena.col-red{background:radial-gradient(ellipse at 50% 42%,#7f1d1d 0%,#3b0a12 58%,#12040a 100%);border-color:rgba(248,113,113,.55)}
      .uno-arena.col-blue{background:radial-gradient(ellipse at 50% 42%,#1e3a8a 0%,#0f1e4d 58%,#050a1f 100%);border-color:rgba(96,165,250,.55)}
      .uno-arena.col-green{background:radial-gradient(ellipse at 50% 42%,#14532d 0%,#092e1b 58%,#03140c 100%);border-color:rgba(74,222,128,.55)}
      .uno-arena.col-yellow{background:radial-gradient(ellipse at 50% 42%,#713f12 0%,#3a1f06 58%,#140b02 100%);border-color:rgba(250,204,21,.58)}

      .uno-opps{display:flex;justify-content:space-around;gap:6px;flex-wrap:wrap;z-index:2}
      .uno-seat{background:rgba(7,12,28,.82);border:1.5px solid rgba(255,255,255,.16);border-radius:14px;padding:6px 10px;min-width:102px;text-align:center;backdrop-filter:blur(6px);transition:transform .2s,box-shadow .2s,border-color .2s;position:relative}
      .uno-seat.active{border-color:#fde047;box-shadow:0 0 18px rgba(253,224,71,.65);transform:scale(1.05)}
      .uno-seat-name{font-size:.76rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px}
      .uno-seat-cards{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:3px;font-size:.78rem;font-weight:800;color:#fbbf24}
      .uno-mini-fan{display:inline-flex;align-items:center}
      .uno-mini-back{width:12px;height:18px;border-radius:3px;background:linear-gradient(145deg,#1e293b,#020617);border:1px solid #f8fafc;margin-left:-6px;box-shadow:0 2px 4px rgba(0,0,0,.5)}
      .uno-mini-back:first-child{margin-left:0}
      .uno-badge-shout{position:absolute;top:-8px;right:-6px;background:linear-gradient(135deg,#ef4444,#f59e0b);color:#fff;font-family:var(--font-logo);font-size:.6rem;font-weight:900;padding:2px 6px;border-radius:999px;border:1.5px solid #fef08a;box-shadow:0 4px 10px rgba(239,68,68,.65);animation:unoPulse 1s infinite}

      .uno-center{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;position:relative;z-index:2}
      .uno-status-pill{display:inline-flex;align-items:center;gap:8px;padding:5px 14px;border-radius:999px;background:rgba(6,10,24,.78);border:1.5px solid rgba(255,255,255,.22);font-size:.76rem;font-weight:800;color:#f8fafc;box-shadow:0 6px 16px rgba(0,0,0,.4)}
      .uno-color-dot{width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 10px currentColor}

      .uno-table-stage{position:relative;display:flex;align-items:center;justify-content:center;gap:28px;padding:16px 26px;border-radius:999px;background:rgba(0,0,0,.28);border:2px dashed rgba(255,255,255,.2);box-shadow:inset 0 0 36px rgba(0,0,0,.45)}
      .uno-dir-ring{position:absolute;inset:-8px;border-radius:999px;border:2px solid rgba(255,255,255,.15);pointer-events:none}
      .uno-dir-badge{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:#0f172a;border:1.5px solid #fde047;color:#fde047;padding:2px 10px;border-radius:999px;font-size:.68rem;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.5)}

      /* 3D DRAW PILE */
      .uno-pile-wrap{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px}
      .uno-draw-deck{width:84px;height:122px;border-radius:14px;background:linear-gradient(155deg,#1e293b 0%,#020617 100%);border:3px solid #f8fafc;position:relative;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 0 #0f172a,0 10px 0 #1e293b,0 16px 26px rgba(0,0,0,.65);transition:transform .16s,box-shadow .16s}
      .uno-draw-deck:active{transform:translateY(4px)}
      .uno-draw-deck.pulse{border-color:#fde047;box-shadow:0 6px 0 #92400e,0 0 24px rgba(253,224,71,.85);animation:unoPulse 1.1s infinite}
      .uno-draw-deck.disabled{opacity:.72;cursor:default}
      .uno-deck-oval{width:64px;height:96px;border-radius:50%;background:linear-gradient(145deg,#ef4444,#b91c1c);transform:rotate(-22deg);display:flex;align-items:center;justify-content:center;border:2px solid #fef08a;box-shadow:inset 0 2px 6px rgba(255,255,255,.35)}
      .uno-deck-logo{font-family:var(--font-logo);font-size:1.05rem;font-weight:900;color:#fde047;letter-spacing:1px;text-shadow:0 3px 0 #7f1d1d,0 4px 8px rgba(0,0,0,.6);transform:rotate(12deg)}
      .uno-pile-cnt{font-size:.68rem;font-weight:800;color:#cbd5e1;background:rgba(6,10,24,.78);padding:2px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.15)}

      /* 3D DISCARD PILE */
      .uno-discard-stack{position:relative;width:88px;height:126px;display:flex;align-items:center;justify-content:center}
      .uno-discard-stack .ucard{position:absolute;margin:0!important;cursor:default}
      .uno-discard-stack .ucard.prev2{transform:rotate(-13deg) translate(-7px,4px) scale(.94);opacity:.72}
      .uno-discard-stack .ucard.prev1{transform:rotate(9deg) translate(6px,2px) scale(.97);opacity:.86}
      .uno-discard-stack .ucard.top{transform:rotate(-2deg) scale(1.03);z-index:5;animation:unoDropIn .38s cubic-bezier(.22,1,.36,1)}

      /* HD 3D UNO CARD */
      .ucard{width:76px;height:112px;border-radius:14px;border:3px solid #ffffff;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;cursor:pointer;margin-left:-16px;box-shadow:0 6px 0 rgba(0,0,0,.45),-3px 6px 14px rgba(0,0,0,.55),inset 0 2px 3px rgba(255,255,255,.45);transition:transform .16s cubic-bezier(.22,1,.36,1),box-shadow .16s,filter .16s}
      .ucard:first-child{margin-left:auto}
      .ucard:last-child{margin-right:auto}
      .ucard.c-red{background:linear-gradient(155deg,#f87171 0%,#dc2626 52%,#991b1b 100%)}
      .ucard.c-blue{background:linear-gradient(155deg,#60a5fa 0%,#2563eb 52%,#1e3a8a 100%)}
      .ucard.c-green{background:linear-gradient(155deg,#4ade80 0%,#16a34a 52%,#14532d 100%)}
      .ucard.c-yellow{background:linear-gradient(155deg,#fde047 0%,#eab308 52%,#a16207 100%)}
      .ucard.c-wild{background:linear-gradient(155deg,#334155 0%,#0f172a 55%,#020617 100%);border-color:#fde047}
      .ucard::before{content:'';position:absolute;width:82%;height:88%;border-radius:50%;background:rgba(255,255,255,.16);border:2.5px solid rgba(255,255,255,.78);transform:rotate(-24deg);pointer-events:none;box-shadow:inset 0 0 12px rgba(255,255,255,.22)}
      .ucard::after{content:'';position:absolute;top:-35%;left:-20%;width:140%;height:55%;background:linear-gradient(180deg,rgba(255,255,255,.32),transparent);transform:rotate(-12deg);pointer-events:none}
      .ucard .u-tl,.ucard .u-br{position:absolute;font-family:var(--font-logo);font-size:.76rem;font-weight:900;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.65);z-index:2;line-height:1}
      .ucard .u-tl{top:5px;left:6px}
      .ucard .u-br{bottom:5px;right:6px;transform:rotate(180deg)}
      .ucard .u-mid{position:relative;z-index:2;font-family:var(--font-logo);font-size:2rem;font-weight:900;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.5),0 6px 12px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}
      .ucard .u-mid.sym{font-size:1.7rem}
      .ucard.playable{transform:translateY(-10px);box-shadow:0 10px 0 rgba(0,0,0,.42),0 0 18px rgba(253,224,71,.75);z-index:4}
      .ucard.playable:hover,.ucard.playable:active{transform:translateY(-22px) scale(1.08);z-index:12}
      .ucard.dim{filter:brightness(.62) saturate(.75);transform:translateY(4px)}

      .uno-wild-orb{width:44px;height:44px;border-radius:50%;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;border:2.5px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,.6);transform:rotate(-15deg)}
      .uno-wild-orb span:nth-child(1){background:#ef4444}
      .uno-wild-orb span:nth-child(2){background:#3b82f6}
      .uno-wild-orb span:nth-child(3){background:#eab308}
      .uno-wild-orb span:nth-child(4){background:#22c55e}
      .uno-w4-label{position:absolute;font-family:var(--font-logo);font-size:1.2rem;font-weight:900;color:#fff;text-shadow:0 2px 4px #000,0 0 8px #000}

      .uno-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;z-index:3}
      .uno-shout-btn{background:linear-gradient(180deg,#facc15,#ef4444)!important;box-shadow:0 5px 0 #7f1d1d,0 0 20px rgba(239,68,68,.75)!important;animation:unoPulse .95s infinite}

      .uno-hand-wrap{z-index:3}
      .uno-hand-tray{display:flex;justify-content:flex-start;align-items:flex-end;overflow-x:auto;padding:24px 16px 8px;min-height:142px}

      /* 3D WILD COLOR PICKER OVERLAY */
      .uno-picker-bg{position:absolute;inset:0;background:rgba(3,7,18,.78);backdrop-filter:blur(6px);z-index:40;display:flex;align-items:center;justify-content:center;padding:16px}
      .uno-picker-card{background:linear-gradient(165deg,#1e293b,#090f24);border:2px solid #fde047;border-radius:22px;padding:18px;width:min(310px,92%);text-align:center;box-shadow:0 22px 50px rgba(0,0,0,.75)}
      .uno-picker-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}
      .uno-pick-btn{border:2.5px solid rgba(255,255,255,.75);border-radius:16px;padding:16px 10px;font-family:var(--font-logo);font-size:.9rem;font-weight:900;color:#fff;cursor:pointer;text-shadow:0 2px 3px rgba(0,0,0,.55);transition:transform .12s}
      .uno-pick-btn:active{transform:scale(.94)}
      .uno-pick-btn.red{background:linear-gradient(160deg,#f87171,#b91c1c);box-shadow:0 5px 0 #7f1d1d}
      .uno-pick-btn.blue{background:linear-gradient(160deg,#60a5fa,#1d4ed8);box-shadow:0 5px 0 #1e3a8a}
      .uno-pick-btn.green{background:linear-gradient(160deg,#4ade80,#15803d);box-shadow:0 5px 0 #14532d}
      .uno-pick-btn.yellow{background:linear-gradient(160deg,#fde047,#ca8a04);box-shadow:0 5px 0 #713f12;color:#1e1b09;text-shadow:none}

      @keyframes unoDropIn{from{transform:scale(1.22) translateY(-18px) rotate(12deg);opacity:.5}to{transform:rotate(-2deg) scale(1.03);opacity:1}}
      @keyframes unoPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
    `;
    document.head.appendChild(st);
  },

  shuffle(arr) {
    const a = arr.slice();
    const rand = n => {
      try { const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] % n; }
      catch (_) { return Math.floor(Math.random() * n); }
    };
    for (let pass = 0; pass < 4; pass++) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
    }
    return a;
  },

  buildDeck() {
    const deck = [];
    let uid = 0;
    const mk = (color, val) => ({ id: 'U' + (uid++), color, val });
    for (const c of this.COLORS) {
      deck.push(mk(c, '0'));
      for (let n = 1; n <= 9; n++) {
        deck.push(mk(c, String(n)));
        deck.push(mk(c, String(n)));
      }
      for (const act of ['skip', 'reverse', 'draw2']) {
        deck.push(mk(c, act));
        deck.push(mk(c, act));
      }
    }
    for (let i = 0; i < 4; i++) {
      deck.push(mk('wild', 'wild'));
      deck.push(mk('wild', 'wild4'));
    }
    return this.shuffle(deck);
  },

  cardPoints(c) {
    if (c.val === 'wild' || c.val === 'wild4') return 50;
    if (c.val === 'skip' || c.val === 'reverse' || c.val === 'draw2') return 20;
    return Number(c.val) || 0;
  },

  cardLabel(val) {
    if (val === 'skip') return '⊘';
    if (val === 'reverse') return '⇄';
    if (val === 'draw2') return '+2';
    if (val === 'wild') return '★';
    if (val === 'wild4') return '+4';
    return String(val);
  },

  sortHand(hand) {
    const cOrder = { red: 0, blue: 1, green: 2, yellow: 3, wild: 4 };
    const vOrder = v => ({ skip: 10, reverse: 11, draw2: 12, wild: 13, wild4: 14 }[v] ?? Number(v));
    hand.sort((a, b) => (cOrder[a.color] - cOrder[b.color]) || (vOrder(a.val) - vOrder(b.val)));
  },

  refillDrawPile() {
    if (this.drawPile.length > 0) return;
    if (this.discard.length <= 1) return;
    const top = this.discard.pop();
    this.drawPile = this.shuffle(this.discard);
    this.discard = [top];
  },

  drawOne() {
    this.refillDrawPile();
    const c = this.drawPile.pop() || null;
    this.drawCount = this.drawPile.length;
    return c;
  },

  init(opts = {}) {
    this.destroy();
    this.injectStyles();
    this.online = !!opts.online;
    const n = this.online
      ? Math.min(4, Math.max(2, State.roomPlayers.length || opts.maxPlayers || 2))
      : Math.min(4, Math.max(2, opts.maxPlayers || 4));

    this.drawPile = this.buildDeck();
    this.players = Array.from({ length: n }, (_, i) => ({
      name: this.online ? (State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`)) : (i === 0 ? (State.user?.nickname || 'Kamu') : `AI ${i}`),
      isAI: !this.online && i > 0,
      hand: [],
      calledUno: false
    }));

    for (let k = 0; k < 7; k++) {
      for (let i = 0; i < n; i++) {
        const c = this.drawPile.pop();
        if (c) this.players[i].hand.push(c);
      }
    }
    this.players.forEach(p => this.sortHand(p.hand));

    // Ambil kartu pembuka berupa kartu angka (0–9) agar ronde dimulai adil
    let startIdx = this.drawPile.findIndex(c => c.color !== 'wild' && /^\d$/.test(c.val));
    if (startIdx < 0) startIdx = this.drawPile.length - 1;
    const startCard = this.drawPile.splice(startIdx, 1)[0];
    this.discard = [startCard];
    this.activeColor = startCard.color === 'wild' ? 'red' : startCard.color;
    this.drawCount = this.drawPile.length;

    this.turn = State.roundNumber > 1 ? (State.lastWinnerIdx % n) : 0;
    this.dir = 1;
    this.drewThisTurn = false;
    this.moveCount = 0;
    this.pendingWildCardId = null;
    this.over = false;
    this.lastEvent = `🎴 Kartu pembuka: ${this.COLOR_META[this.activeColor].name} ${startCard.val}`;
    this._handScrollLeft = 0;

    this.render();
    this.syncIfHost();
    if (State.roundNumber > 1) {
      UI.toast(`🏆 Ronde ${State.roundNumber}: ${this.players[this.turn].name} mulai duluan!`);
    }
    this.triggerAIIfNeeded();
  },

  mySeat() {
    return this.online ? State.seatIndex : 0;
  },

  topCard() {
    return this.discard[this.discard.length - 1] || null;
  },

  canPlayCard(card) {
    const top = this.topCard();
    if (!card || !top) return false;
    if (card.color === 'wild') return true;
    if (card.color === this.activeColor) return true;
    if (card.val === top.val) return true;
    return false;
  },

  nextSeat(from, steps = 1) {
    const n = this.players.length;
    return (((from + this.dir * steps) % n) + n) % n;
  },

  /* --- AKSI PEMAIN LOKAL --- */
  onCardClick(cardId) {
    if (this.over) return;
    const seat = this.mySeat();
    if (this.online && State.roomPlayers.length < 2) return UI.toast('⏳ Menunggu teman masuk Room...');
    if (this.turn !== seat) return UI.toast('Tunggu giliranmu!');
    const me = this.players[seat];
    const card = me.hand.find(c => c.id === cardId);
    if (!card) return;
    if (!this.canPlayCard(card)) {
      SFX.err();
      return UI.toast(`⛔ Harus warna ${this.COLOR_META[this.activeColor].name}, simbol ${this.cardLabel(this.topCard().val)}, atau Wild!`);
    }
    if (card.color === 'wild') {
      this.pendingWildCardId = card.id;
      SFX.click();
      this.render();
      return;
    }
    this.dispatchPlay(seat, card.id, card.color);
  },

  pickWildColor(col) {
    const cardId = this.pendingWildCardId;
    this.pendingWildCardId = null;
    if (!cardId || !this.COLOR_META[col]) { this.render(); return; }
    this.dispatchPlay(this.mySeat(), cardId, col);
  },

  cancelWildPicker() {
    this.pendingWildCardId = null;
    this.render();
  },

  dispatchPlay(seat, cardId, chosenColor) {
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'PLAY', seat, cardId, chosenColor } });
      return;
    }
    this.execPlay(seat, cardId, chosenColor);
  },

  humanDraw() {
    if (this.over) return;
    const seat = this.mySeat();
    if (this.online && State.roomPlayers.length < 2) return UI.toast('⏳ Menunggu teman masuk Room...');
    if (this.turn !== seat) return UI.toast('Tunggu giliranmu!');
    if (this.drewThisTurn) return UI.toast('Kamu sudah ambil kartu! Mainkan kartu atau klik Lewat.');
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'DRAW', seat } });
      return;
    }
    this.execDraw(seat);
  },

  humanPass() {
    if (this.over) return;
    const seat = this.mySeat();
    if (this.turn !== seat || !this.drewThisTurn) return;
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'PASS', seat } });
      return;
    }
    this.execPass(seat);
  },

  humanShoutUno() {
    if (this.over) return;
    const seat = this.mySeat();
    const me = this.players[seat];
    if (!me || me.hand.length > 2) return;
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'UNO', seat } });
      return;
    }
    this.execShoutUno(seat);
  },

  humanCatchUno(targetSeat) {
    if (this.over) return;
    const bySeat = this.mySeat();
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'CATCH', targetSeat, bySeat } });
      return;
    }
    this.execCatchUno(targetSeat, bySeat);
  },

  /* --- LOGIKA EKSEKUSI (HOST / OFFLINE) --- */
  execShoutUno(seat) {
    const p = this.players[seat];
    if (!p || p.hand.length > 2) return;
    p.calledUno = true;
    SFX.win();
    this.lastEvent = `🔥 ${p.name} berteriak UNO!`;
    UI.toast(`🔥 ${p.name}: UNO!!`);
    this.render();
    this.syncIfHost();
  },

  execCatchUno(targetSeat, bySeat) {
    const t = this.players[targetSeat];
    const by = this.players[bySeat];
    if (!t || t.hand.length !== 1 || t.calledUno) return;
    for (let k = 0; k < 2; k++) {
      const c = this.drawOne();
      if (c) t.hand.push(c);
    }
    this.sortHand(t.hand);
    t.calledUno = false;
    SFX.err();
    this.lastEvent = `⚡ ${by?.name || 'Lawan'} menangkap ${t.name} lupa UNO (+2 kartu)!`;
    UI.toast(this.lastEvent);
    this.render();
    this.syncIfHost();
  },

  execDraw(seat) {
    if (this.over || this.turn !== seat || this.drewThisTurn) return;
    const p = this.players[seat];
    const c = this.drawOne();
    if (!c) {
      this.execPass(seat);
      return;
    }
    p.hand.push(c);
    this.sortHand(p.hand);
    p.calledUno = false;
    this.drewThisTurn = true;
    this.moveCount++;
    SFX.card();

    const playable = this.canPlayCard(c);
    this.lastEvent = `🃏 ${p.name} mengambil 1 kartu`;
    this.render();
    this.syncIfHost();

    if (!playable) {
      // Tidak ada kartu baru yang bisa dimainkan -> otomatis lanjut giliran
      if (seat === this.mySeat()) UI.toast('Kartu yang diambil belum cocok — giliran berpindah.');
      this._aiTimer = setTimeout(() => {
        if (!this.over && State.activeGame === 'uno' && this.turn === seat && this.drewThisTurn) {
          this.execPass(seat);
        }
      }, 1250);
    } else if (!this.online && p.isAI) {
      this._aiTimer = setTimeout(() => {
        if (!this.over && State.activeGame === 'uno' && this.turn === seat) {
          const col = c.color === 'wild' ? this.aiBestColor(p.hand) : c.color;
          this.execPlay(seat, c.id, col);
        }
      }, 1150);
    } else if (seat === this.mySeat()) {
      UI.toast('✨ Kartu cocok! Mainkan kartu menyala atau klik Lewat.');
    }
  },

  execPass(seat) {
    if (this.over || this.turn !== seat) return;
    this.drewThisTurn = false;
    this.turn = this.nextSeat(seat, 1);
    this.render();
    this.syncIfHost();
    this.triggerAIIfNeeded();
  },

  execPlay(seat, cardId, chosenColor) {
    if (this.over || this.turn !== seat) return;
    const p = this.players[seat];
    const idx = p.hand.findIndex(c => c.id === cardId);
    if (idx < 0) return;
    const card = p.hand[idx];
    if (!this.canPlayCard(card)) return;

    p.hand.splice(idx, 1);
    this.discard.push(card);
    if (this.discard.length > 40) {
      const keep = this.discard.splice(-12);
      this.drawPile = this.shuffle(this.drawPile.concat(this.discard));
      this.discard = keep;
      this.drawCount = this.drawPile.length;
    }

    this.activeColor = card.color === 'wild'
      ? (this.COLOR_META[chosenColor] ? chosenColor : 'red')
      : card.color;
    this.drewThisTurn = false;
    this.moveCount++;
    SFX.card();

    const colName = this.COLOR_META[this.activeColor].name;
    let step = 1;
    let msg = `${p.name} mainkan ${card.color === 'wild' ? '' : colName + ' '}${this.cardLabel(card.val)}`;

    if (card.val === 'reverse') {
      SFX.capture();
      if (this.players.length === 2) {
        step = 2; // Di 2 pemain, Reverse = Skip (giliran balik lagi)
        msg = `⇄ ${p.name} Reverse! Giliran kembali ke ${p.name}.`;
      } else {
        this.dir *= -1;
        msg = `⇄ ${p.name} membalik arah putaran!`;
      }
    } else if (card.val === 'skip') {
      SFX.capture();
      const victim = this.players[this.nextSeat(seat, 1)];
      step = 2;
      msg = `⊘ ${p.name} melewati giliran ${victim.name}!`;
    } else if (card.val === 'draw2') {
      SFX.capture();
      const vIdx = this.nextSeat(seat, 1);
      const victim = this.players[vIdx];
      for (let k = 0; k < 2; k++) {
        const dc = this.drawOne();
        if (dc) victim.hand.push(dc);
      }
      this.sortHand(victim.hand);
      victim.calledUno = false;
      step = 2;
      msg = `💥 ${victim.name} kena +2 kartu & dilewati!`;
    } else if (card.val === 'wild') {
      SFX.capture();
      msg = `🌈 ${p.name} ganti warna ke ${colName}!`;
    } else if (card.val === 'wild4') {
      SFX.capture();
      const vIdx = this.nextSeat(seat, 1);
      const victim = this.players[vIdx];
      for (let k = 0; k < 4; k++) {
        const dc = this.drawOne();
        if (dc) victim.hand.push(dc);
      }
      this.sortHand(victim.hand);
      victim.calledUno = false;
      step = 2;
      msg = `🔥 ${p.name} WILD +4 (${colName})! ${victim.name} ambil 4 kartu!`;
    }

    this.lastEvent = msg;

    // Cek Kemenangan!
    if (p.hand.length === 0) {
      this.over = true;
      State.lastWinnerIdx = seat;
      const scored = this.players.map((pl, sIdx) => ({
        seat: sIdx,
        name: pl.name,
        cards: pl.hand.length,
        pts: pl.hand.reduce((sum, c) => sum + this.cardPoints(c), 0)
      })).sort((a, b) => (a.cards - b.cards) || (a.pts - b.pts) || (a.seat === seat ? -1 : 1));
      const rankings = scored.map((x, i) => ({
        seat: x.seat,
        name: x.name,
        rank: i + 1,
        detail: x.cards === 0 ? 'Kartu habis! UNO Champion 🏆' : `Sisa ${x.cards} kartu (${x.pts} poin)`
      }));
      this.render();
      this.syncIfHost();
      App.declareWinner('uno', seat, `🏆 ${p.name} Menang UNO 3D!`, false, rankings);
      return;
    }

    // Cek status UNO (sisa 1 kartu)
    if (p.hand.length > 1) {
      p.calledUno = false;
    } else if (p.hand.length === 1 && !p.calledUno) {
      if (p.isAI) {
        const shoutChance = { mudah: 0.55, menengah: 0.78, sulit: 0.92, extrim: 0.98 }[State.aiLevel] || 0.78;
        if (Math.random() < shoutChance) {
          p.calledUno = true;
          UI.toast(`🔥 ${p.name}: UNO!!`);
        } else {
          UI.toast(`👀 ${p.name} lupa teriak UNO! Cepat klik ⚡ Tangkap (+2)!`);
        }
      } else {
        UI.toast(`⚠️ Sisa 1 kartu! Cepat klik 🔥 UNO sebelum ditangkap (+2)!`);
        // Di mode AI, AI punya peluang menangkap pemain jika pemain lambat teriak UNO
        if (!this.online) {
          const catchDelay = { mudah: 4200, menengah: 2800, sulit: 1900, extrim: 1300 }[State.aiLevel] || 2600;
          clearTimeout(this._catchTimer);
          this._catchTimer = setTimeout(() => {
            if (!this.over && State.activeGame === 'uno' && p.hand.length === 1 && !p.calledUno) {
              this.execCatchUno(seat, 1);
            }
          }, catchDelay);
        }
      }
    }

    this.turn = this.nextSeat(seat, step);
    this.render();
    this.syncIfHost();
    this.triggerAIIfNeeded();
  },

  /* --- AI ADAPTIF --- */
  aiBestColor(hand) {
    const cnt = { red: 0, blue: 0, green: 0, yellow: 0 };
    hand.forEach(c => { if (cnt[c.color] !== undefined) cnt[c.color]++; });
    let best = 'red', max = -1;
    for (const col of this.COLORS) {
      if (cnt[col] > max) { max = cnt[col]; best = col; }
    }
    return best;
  },

  triggerAIIfNeeded() {
    if (this.over || this.online) return;
    const cur = this.players[this.turn];
    if (cur && cur.isAI) {
      this._aiTimer = setTimeout(() => {
        if (!this.over && State.activeGame === 'uno') this.aiTurn();
      }, 1450);
    }
  },

  aiTurn() {
    const seat = this.turn;
    const p = this.players[seat];
    if (!p || !p.isAI || this.over) return;

    const playable = p.hand.filter(c => this.canPlayCard(c));
    if (!playable.length) {
      this.execDraw(seat);
      return;
    }

    let pick = playable[0];
    if (State.aiLevel === 'mudah') {
      pick = playable[Math.floor(Math.random() * playable.length)];
    } else {
      const nextP = this.players[this.nextSeat(seat, 1)];
      const nextDanger = nextP && nextP.hand.length <= 2;
      const scored = playable.map(c => {
        let sc = this.cardPoints(c);
        if (c.color === 'wild') sc -= (nextDanger && c.val === 'wild4') ? -55 : 42;
        if (nextDanger && (c.val === 'draw2' || c.val === 'skip' || c.val === 'reverse')) sc += 45;
        if (State.aiLevel === 'sulit' || State.aiLevel === 'extrim') {
          if (c.color === this.activeColor && /^\d$/.test(c.val)) sc += 8;
        }
        return { c, sc };
      }).sort((a, b) => b.sc - a.sc);
      pick = scored[0].c;
    }

    const chosenColor = pick.color === 'wild'
      ? (State.aiLevel === 'mudah' ? this.COLORS[Math.floor(Math.random() * 4)] : this.aiBestColor(p.hand.filter(x => x.id !== pick.id)))
      : pick.color;
    this.execPlay(seat, pick.id, chosenColor);
  },

  /* --- RENDER KARTU & ARENA 3D HD --- */
  cardHtml(c, clickable, extraCls = '') {
    const lbl = this.cardLabel(c.val);
    const isWild = c.color === 'wild';
    const isSym = !/^\d$/.test(c.val);
    const center = isWild
      ? `<div class="u-mid">
           <div class="uno-wild-orb"><span></span><span></span><span></span><span></span></div>
           ${c.val === 'wild4' ? '<span class="uno-w4-label">+4</span>' : ''}
         </div>`
      : `<div class="u-mid ${isSym ? 'sym' : ''}">${lbl}</div>`;
    const act = clickable ? `onclick="UnoGame.onCardClick('${c.id}')"` : '';
    return `
      <div class="ucard c-${c.color} ${extraCls}" ${act}>
        <span class="u-tl">${lbl}</span>
        ${center}
        <span class="u-br">${lbl}</span>
      </div>`;
  },

  render() {
    const ws = document.getElementById('gameWorkspace');
    if (!ws || !this.players.length) return;
    const prevTray = document.getElementById('unoHandTray');
    if (prevTray) this._handScrollLeft = prevTray.scrollLeft;

    const meIdx = this.mySeat();
    const n = this.players.length;
    const me = this.players[meIdx] || this.players[0];
    const isMyTurn = !this.over && this.turn === meIdx;
    const waitingGuest = this.online && State.roomPlayers.length < 2;
    const colMeta = this.COLOR_META[this.activeColor] || this.COLOR_META.red;

    const turnEl = document.getElementById('arenaTurnInfo');
    if (turnEl) {
      turnEl.innerHTML = `<span style="color:${colMeta.hex}">●</span> Giliran: ${this.players[this.turn]?.name || ''}`;
    }

    // Lawan-lawan di bagian atas
    const opps = [];
    for (let k = 1; k < n; k++) {
      const idx = (meIdx + k) % n;
      opps.push({ idx, p: this.players[idx] });
    }

    const oppsHtml = opps.map(({ idx, p }) => {
      const miniCnt = Math.min(5, p.hand.length);
      const backs = Array.from({ length: miniCnt }, () => '<span class="uno-mini-back"></span>').join('');
      const canCatch = !this.over && p.hand.length === 1 && !p.calledUno;
      const shoutBadge = (p.hand.length === 1 && p.calledUno) ? '<span class="uno-badge-shout">UNO!</span>' : '';
      return `
        <div class="uno-seat ${this.turn === idx && !this.over ? 'active' : ''}">
          ${shoutBadge}
          <div class="uno-seat-name">${p.name}</div>
          <div class="uno-seat-cards">
            <span class="uno-mini-fan">${backs}</span>
            <span>${p.hand.length}</span>
          </div>
          ${canCatch ? `<button type="button" class="btn3d rose sm" style="margin-top:4px;padding:3px 7px;font-size:.66rem" onclick="UnoGame.humanCatchUno(${idx})">⚡ Tangkap +2</button>` : ''}
        </div>`;
    }).join('');

    // Tumpukan buangan (hingga 3 kartu terakhir bertumpuk 3D)
    const recent = this.discard.slice(-3);
    const discardHtml = recent.map((c, i) => {
      const cls = i === recent.length - 1 ? 'top' : (i === recent.length - 2 ? 'prev1' : 'prev2');
      return this.cardHtml(c, false, cls);
    }).join('');

    // Cek kartu di tangan yang bisa dimainkan
    const hasPlayable = !waitingGuest && isMyTurn && me.hand.some(c => this.canPlayCard(c));
    const drawPulse = !waitingGuest && isMyTurn && !this.drewThisTurn && !hasPlayable;
    const canShoutUno = !this.over && !me.calledUno && (me.hand.length === 1 || (isMyTurn && me.hand.length === 2));

    const handHtml = me.hand.map(c => {
      const ok = !waitingGuest && isMyTurn && this.canPlayCard(c);
      const cls = isMyTurn && !waitingGuest ? (ok ? 'playable' : 'dim') : '';
      return this.cardHtml(c, true, cls);
    }).join('');

    // Popup 3D Pilih Warna Wild
    const pickerHtml = this.pendingWildCardId ? `
      <div class="uno-picker-bg">
        <div class="uno-picker-card">
          <strong style="font-family:var(--font-logo);font-size:1rem;color:#fde047">🌈 PILIH WARNA AKTIF</strong>
          <div class="uno-picker-grid">
            <button type="button" class="uno-pick-btn red" onclick="UnoGame.pickWildColor('red')">🔴 MERAH</button>
            <button type="button" class="uno-pick-btn blue" onclick="UnoGame.pickWildColor('blue')">🔵 BIRU</button>
            <button type="button" class="uno-pick-btn green" onclick="UnoGame.pickWildColor('green')">🟢 HIJAU</button>
            <button type="button" class="uno-pick-btn yellow" onclick="UnoGame.pickWildColor('yellow')">🟡 KUNING</button>
          </div>
          <button type="button" class="btn3d dark sm" onclick="UnoGame.cancelWildPicker()">Batal</button>
        </div>
      </div>` : '';

    ws.innerHTML = `
      <div class="uno-arena col-${this.activeColor}">
        <div class="uno-opps">${oppsHtml}</div>

        <div class="uno-center">
          <div class="uno-status-pill">
            <span class="uno-color-dot" style="background:${colMeta.hex};color:${colMeta.hex}"></span>
            <span>Warna: <strong style="color:${colMeta.light}">${colMeta.name}</strong></span>
            <span style="opacity:.5">•</span>
            <span>${waitingGuest ? '⏳ Menunggu teman masuk Room...' : this.lastEvent}</span>
          </div>

          <div class="uno-table-stage">
            <div class="uno-dir-ring"></div>
            <div class="uno-dir-badge">${this.dir === 1 ? '↻ Searah Jarum Jam' : '↺ Berlawanan Arah'}</div>

            <div class="uno-pile-wrap">
              <div class="uno-draw-deck ${drawPulse ? 'pulse' : ''} ${(!isMyTurn || this.drewThisTurn || waitingGuest) ? 'disabled' : ''}" onclick="UnoGame.humanDraw()" title="Ambil 1 Kartu">
                <div class="uno-deck-oval"><span class="uno-deck-logo">UNO</span></div>
              </div>
              <span class="uno-pile-cnt">Deck: ${this.drawCount}</span>
            </div>

            <div class="uno-pile-wrap">
              <div class="uno-discard-stack">${discardHtml}</div>
              <span class="uno-pile-cnt" style="border-color:${colMeta.hex};color:${colMeta.light}">${colMeta.name}</span>
            </div>
          </div>

          <div class="uno-actions">
            <button type="button" class="btn3d primary sm" onclick="UnoGame.humanDraw()" ${(!isMyTurn || this.drewThisTurn || waitingGuest) ? 'disabled' : ''}>🃏 Ambil Kartu</button>
            ${this.drewThisTurn && isMyTurn ? `<button type="button" class="btn3d rose sm" onclick="UnoGame.humanPass()">⏭️ Lewat</button>` : ''}
            ${canShoutUno ? `<button type="button" class="btn3d sm uno-shout-btn" onclick="UnoGame.humanShoutUno()">🔥 TERIAK UNO!</button>` : ''}
          </div>
        </div>

        <div class="uno-hand-wrap">
          <div class="flex-between" style="padding:0 6px">
            <strong style="font-size:.82rem;color:${isMyTurn ? '#fde047' : '#f1f5f9'}">
              ✋ Tanganmu (${me.hand.length} kartu)${me.calledUno && me.hand.length <= 2 ? ' • 🔥 UNO!' : ''}
            </strong>
            <span class="small-muted" style="color:#e2e8f0">
              ${isMyTurn && !waitingGuest ? (hasPlayable ? '✨ Tap kartu menyala' : '👆 Tap Deck untuk ambil kartu') : 'Menunggu giliran...'}
            </span>
          </div>
          <div class="uno-hand-tray" id="unoHandTray" onscroll="UnoGame._handScrollLeft=this.scrollLeft">${handHtml}</div>
        </div>

        ${pickerHtml}
      </div>`;

    const newTray = document.getElementById('unoHandTray');
    if (newTray) newTray.scrollLeft = this._handScrollLeft;
  },

  /* --- SINKRONISASI MULTIPLAYER ONLINE --- */
  handleRemoteAction(p) {
    if (!p || this.over) return;
    if (p.act === 'PLAY') this.execPlay(p.seat, p.cardId, p.chosenColor);
    else if (p.act === 'DRAW') this.execDraw(p.seat);
    else if (p.act === 'PASS') this.execPass(p.seat);
    else if (p.act === 'UNO') this.execShoutUno(p.seat);
    else if (p.act === 'CATCH') this.execCatchUno(p.targetSeat, p.bySeat);
  },

  snapshot() {
    return {
      players: this.players,
      discard: this.discard.slice(-4),
      drawCount: this.drawPile.length || this.drawCount,
      turn: this.turn,
      dir: this.dir,
      activeColor: this.activeColor,
      drewThisTurn: this.drewThisTurn,
      moveCount: this.moveCount,
      lastEvent: this.lastEvent,
      over: this.over
    };
  },

  syncIfHost() {
    if (this.online && State.isHost) {
      Net.broadcast({ type: 'STATE', payload: this.snapshot() });
    }
  },

  syncNames() {
    if (!this.online) return;
    const count = State.roomPlayers.length;
    if (State.isHost && count >= 2 && count <= 4 && count !== this.players.length && this.moveCount === 0) {
      UI.toast(`👥 ${count} pemain masuk Room UNO — kartu dibagikan ulang!`);
      this.init({ ...App.lastOpts, maxPlayers: count, online: true });
      return;
    }
    this.players.forEach((p, i) => {
      p.name = State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`);
    });
    this.render();
  },

  applySnapshot(s) {
    if (!s) return;
    this.players = s.players || this.players;
    this.discard = s.discard || this.discard;
    this.drawCount = Number(s.drawCount ?? this.drawCount);
    this.turn = s.turn;
    this.dir = s.dir;
    this.activeColor = s.activeColor;
    this.drewThisTurn = !!s.drewThisTurn;
    this.moveCount = Number(s.moveCount || 0);
    this.lastEvent = s.lastEvent || '';
    this.over = !!s.over;
    if (this.turn !== this.mySeat()) this.pendingWildCardId = null;
    this.render();
  }
};

/* QP_UPGRADE_V2_START */
Object.assign(UnoGame, {
  turnSeq: 1, _waitingNet: false, _netUnlockTimer: null,

  setWaitNetLock(ms = 4500) {
    this._waitingNet = true; this.render();
    clearTimeout(this._netUnlockTimer);
    this._netUnlockTimer = setTimeout(() => {
      if (this._waitingNet) { this._waitingNet = false; this.render(); if (State.roomCode) Net.forceResync(true); }
    }, ms);
  },

  toggleFullscreen() {
    SFX.click();
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => UI.toast('Gunakan layar penuh browser.'));
    else document.exitFullscreen?.().catch(() => {});
  },

  injectStyles() {
    const old = document.getElementById('uno3dStyle'); if (old) old.remove();
    const st = document.createElement('style'); st.id = 'uno3dStyle';
    st.textContent = `
      .uno-arena{width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:env(safe-area-inset-top,0px) 0 calc(46px + env(safe-area-inset-bottom,0px));position:relative;overflow:hidden;gap:6px;transition:background .45s ease}
      .uno-arena::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,rgba(255,255,255,.06),transparent 62%),repeating-linear-gradient(45deg,rgba(255,255,255,.012) 0 2px,transparent 2px 6px);pointer-events:none}
      .uno-arena.col-red{background:radial-gradient(ellipse at 50% 42%,#881337 0%,#3b0716 58%,#100308 100%)}
      .uno-arena.col-blue{background:radial-gradient(ellipse at 50% 42%,#1d4ed8 0%,#0f1e4d 58%,#04091b 100%)}
      .uno-arena.col-green{background:radial-gradient(ellipse at 50% 42%,#15803d 0%,#082f1b 58%,#02120a 100%)}
      .uno-arena.col-yellow{background:radial-gradient(ellipse at 50% 42%,#854d0e 0%,#3d2005 58%,#140a01 100%)}
      .uno-topbar{display:flex;align-items:center;justify-content:space-between;gap:5px;padding:6px 10px;background:rgba(6,10,24,.88);border-bottom:1px solid rgba(255,255,255,.16);z-index:10;flex-shrink:0}
      .uno-tb-l,.uno-tb-r{display:flex;align-items:center;gap:4px;flex-shrink:0}
      .uno-tb-turn{flex:1;min-width:0;text-align:center;font-size:.75rem;font-weight:800;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .uno-opps{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;padding:0 10px;z-index:2}
      .uno-seat{background:rgba(7,12,28,.85);border:1.5px solid rgba(255,255,255,.18);border-radius:14px;padding:6px 12px;min-width:106px;text-align:center;backdrop-filter:blur(8px);transition:.2s;position:relative;box-shadow:0 8px 18px rgba(0,0,0,.45)}
      .uno-seat.active{border-color:#fde047;box-shadow:0 0 20px rgba(253,224,71,.7);transform:scale(1.05)}
      .uno-seat-name{font-size:.78rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px}
      .uno-seat-cards{display:flex;align-items:center;justify-content:center;gap:5px;margin-top:3px;font-size:.8rem;font-weight:800;color:#fbbf24}
      .uno-mini-fan{display:inline-flex;align-items:center}
      .uno-mini-back{width:13px;height:19px;border-radius:3px;background:linear-gradient(145deg,#1e293b,#020617);border:1.2px solid #f8fafc;margin-left:-6px;box-shadow:0 2px 4px rgba(0,0,0,.55)}
      .uno-mini-back:first-child{margin-left:0}
      .uno-badge-shout{position:absolute;top:-8px;right:-6px;background:linear-gradient(135deg,#ef4444,#f59e0b);color:#fff;font-family:var(--font-logo);font-size:.6rem;font-weight:900;padding:2px 7px;border-radius:999px;border:1.5px solid #fef08a;animation:unoPulse 1s infinite}
      .uno-center{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:0 10px;position:relative;z-index:2}
      .uno-status-pill{display:inline-flex;align-items:center;gap:8px;padding:6px 15px;border-radius:999px;background:rgba(6,10,24,.82);border:1.5px solid rgba(255,255,255,.24);font-size:.78rem;font-weight:800;color:#f8fafc;box-shadow:0 8px 20px rgba(0,0,0,.45);max-width:96%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .uno-color-dot{width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 12px currentColor;flex-shrink:0}
      .uno-table-stage{position:relative;display:flex;align-items:center;justify-content:center;gap:clamp(22px,6vw,48px);padding:20px clamp(24px,6vw,44px);border-radius:999px;background:rgba(0,0,0,.32);border:2px solid rgba(255,255,255,.18);box-shadow:inset 0 0 42px rgba(0,0,0,.55),0 14px 32px rgba(0,0,0,.45)}
      .uno-dir-badge{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:#0f172a;border:1.5px solid #fde047;color:#fde047;padding:2px 12px;border-radius:999px;font-size:.7rem;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.6)}
      .uno-pile-wrap{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px}
      /* 3D PHYSICAL STACKED DECK */
      .uno-draw-deck{width:88px;height:130px;border-radius:14px;background:linear-gradient(155deg,#1e293b 0%,#090d1a 60%,#020617 100%);border:4px solid #f8fafc;position:relative;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #cbd5e1,0 6px 0 #1e293b,0 9px 0 #cbd5e1,0 12px 0 #0f172a,0 20px 30px rgba(0,0,0,.72);transition:transform .16s}
      .uno-draw-deck:active{transform:translateY(5px)}
      .uno-draw-deck.pulse{border-color:#fde047;box-shadow:0 3px 0 #fef08a,0 6px 0 #92400e,0 0 28px rgba(253,224,71,.9);animation:unoPulse 1.1s infinite}
      .uno-draw-deck.disabled{opacity:.72;cursor:default}
      .uno-deck-oval{width:66px;height:102px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff6b6b,#dc2626 55%,#7f1d1d);transform:rotate(-24deg);display:flex;align-items:center;justify-content:center;border:2.5px solid #fef08a;box-shadow:inset 0 3px 8px rgba(255,255,255,.4),0 4px 10px rgba(0,0,0,.5)}
      .uno-deck-logo{font-family:var(--font-logo);font-size:1.1rem;font-weight:900;color:#fde047;letter-spacing:1px;text-shadow:0 3px 0 #7f1d1d,0 5px 10px rgba(0,0,0,.75);transform:rotate(14deg)}
      .uno-pile-cnt{font-size:.7rem;font-weight:800;color:#e2e8f0;background:rgba(6,10,24,.82);padding:2px 9px;border-radius:999px;border:1px solid rgba(255,255,255,.18)}
      .uno-discard-stack{position:relative;width:94px;height:136px;display:flex;align-items:center;justify-content:center}
      .uno-discard-stack .ucard{position:absolute;margin:0!important;cursor:default}
      .uno-discard-stack .ucard.prev2{transform:rotate(-15deg) translate(-8px,4px) scale(.94);opacity:.72}
      .uno-discard-stack .ucard.prev1{transform:rotate(10deg) translate(7px,2px) scale(.97);opacity:.88}
      .uno-discard-stack .ucard.top{transform:rotate(-2deg) scale(1.04);z-index:5;animation:unoDropIn .38s cubic-bezier(.22,1,.36,1)}
      /* REALISTIC GLOSSY PHYSICAL 3D UNO CARD */
      .ucard{width:82px;height:122px;border-radius:14px;border:4px solid #fffdf9;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;cursor:pointer;margin-left:-16px;box-shadow:0 4px 0 #cbd5e1,0 8px 18px rgba(0,0,0,.62),inset 0 0 0 1.5px rgba(0,0,0,.18),inset 0 3px 6px rgba(255,255,255,.45);transition:transform .18s cubic-bezier(.22,1,.36,1),box-shadow .18s,filter .18s}
      .ucard:first-child{margin-left:auto}
      .ucard:last-child{margin-right:auto}
      .ucard.c-red{background:radial-gradient(circle at 28% 20%,#ff7b7b 0%,#e11d2e 48%,#880d1e 100%)}
      .ucard.c-blue{background:radial-gradient(circle at 28% 20%,#7cc4ff 0%,#1d63eb 48%,#112a78 100%)}
      .ucard.c-green{background:radial-gradient(circle at 28% 20%,#6ef09e 0%,#16a34a 48%,#0d4d26 100%)}
      .ucard.c-yellow{background:radial-gradient(circle at 28% 20%,#fff59d 0%,#eab308 48%,#8a5704 100%)}
      .ucard.c-wild{background:radial-gradient(circle at 30% 20%,#475569 0%,#0f172a 55%,#020617 100%);border-color:#fef08a}
      .ucard::before{content:'';position:absolute;width:86%;height:88%;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.26),rgba(255,255,255,.06));border:3px solid rgba(255,255,255,.88);transform:rotate(-26deg);pointer-events:none;box-shadow:inset 0 0 14px rgba(0,0,0,.22),0 2px 8px rgba(0,0,0,.35)}
      .ucard::after{content:'';position:absolute;top:-38%;left:-28%;width:155%;height:58%;background:linear-gradient(175deg,rgba(255,255,255,.42),rgba(255,255,255,.06) 65%,transparent);transform:rotate(-16deg);pointer-events:none}
      .ucard .u-tl,.ucard .u-br{position:absolute;font-family:var(--font-logo);font-size:.8rem;font-weight:900;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.7),0 3px 5px rgba(0,0,0,.45);z-index:2;line-height:1}
      .ucard .u-tl{top:5px;left:6px}
      .ucard .u-br{bottom:5px;right:6px;transform:rotate(180deg)}
      .ucard .u-mid{position:relative;z-index:2;font-family:var(--font-logo);font-size:2.2rem;font-weight:900;color:#fff;-webkit-text-stroke:1px rgba(0,0,0,.35);text-shadow:0 4px 0 rgba(0,0,0,.58),0 7px 14px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center}
      .ucard .u-mid.sym{font-size:1.85rem}
      .ucard.playable{transform:translateY(-12px);box-shadow:0 5px 0 #fef08a,0 0 22px rgba(253,224,71,.85),0 14px 24px rgba(0,0,0,.6);z-index:4}
      .ucard.playable:hover,.ucard.playable:active{transform:translateY(-26px) scale(1.1);z-index:15}
      .ucard.dim{filter:brightness(.58) saturate(.72);transform:translateY(4px)}
      .uno-w4-fan{position:relative;width:54px;height:52px;display:flex;align-items:center;justify-content:center}
      .uno-w4-mini{position:absolute;width:19px;height:29px;border-radius:4px;border:1.8px solid #fff;box-shadow:0 3px 6px rgba(0,0,0,.65)}
      .uno-w4-mini.m1{background:#ef4444;transform:translate(-14px,2px) rotate(-18deg)}
      .uno-w4-mini.m2{background:#3b82f6;transform:translate(-4px,-7px) rotate(-5deg)}
      .uno-w4-mini.m3{background:#22c55e;transform:translate(6px,-1px) rotate(8deg)}
      .uno-w4-mini.m4{background:#eab308;transform:translate(15px,6px) rotate(20deg)}
      .uno-wild-orb{width:48px;height:48px;border-radius:50%;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;border:2.8px solid #fff;box-shadow:0 5px 12px rgba(0,0,0,.65);transform:rotate(-18deg)}
      .uno-wild-orb span:nth-child(1){background:#ef4444}.uno-wild-orb span:nth-child(2){background:#3b82f6}.uno-wild-orb span:nth-child(3){background:#eab308}.uno-wild-orb span:nth-child(4){background:#22c55e}
      .uno-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;z-index:3}
      .uno-shout-btn{background:linear-gradient(180deg,#facc15,#ef4444)!important;box-shadow:0 5px 0 #7f1d1d,0 0 22px rgba(239,68,68,.85)!important;animation:unoPulse .95s infinite}
      .uno-hand-wrap{z-index:3;padding:0 8px}
      .uno-hand-tray{display:flex;justify-content:flex-start;align-items:flex-end;overflow-x:auto;padding:28px 18px 8px;min-height:158px}
      .uno-picker-bg{position:absolute;inset:0;background:rgba(3,7,18,.8);backdrop-filter:blur(7px);z-index:40;display:flex;align-items:center;justify-content:center;padding:16px}
      .uno-picker-card{background:linear-gradient(165deg,#1e293b,#090f24);border:2px solid #fde047;border-radius:22px;padding:18px;width:min(310px,92%);text-align:center;box-shadow:0 22px 50px rgba(0,0,0,.78)}
      .uno-picker-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}
      .uno-pick-btn{border:2.5px solid rgba(255,255,255,.78);border-radius:16px;padding:16px 10px;font-family:var(--font-logo);font-size:.9rem;font-weight:900;color:#fff;cursor:pointer;text-shadow:0 2px 3px rgba(0,0,0,.55)}
      .uno-pick-btn.red{background:linear-gradient(160deg,#f87171,#b91c1c);box-shadow:0 5px 0 #7f1d1d}
      .uno-pick-btn.blue{background:linear-gradient(160deg,#60a5fa,#1d4ed8);box-shadow:0 5px 0 #1e3a8a}
      .uno-pick-btn.green{background:linear-gradient(160deg,#4ade80,#15803d);box-shadow:0 5px 0 #14532d}
      .uno-pick-btn.yellow{background:linear-gradient(160deg,#fde047,#ca8a04);box-shadow:0 5px 0 #713f12;color:#1e1b09;text-shadow:none}
      @media (max-width:480px){.ucard{width:74px;height:110px;margin-left:-14px}.uno-draw-deck{width:78px;height:114px}.uno-discard-stack{width:84px;height:118px}.uno-hand-tray{min-height:142px}}
      @keyframes unoDropIn{from{transform:scale(1.24) translateY(-20px) rotate(14deg);opacity:.45}to{transform:rotate(-2deg) scale(1.04);opacity:1}}
      @keyframes unoPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
    `;
    document.head.appendChild(st);
  },

  cardHtml(c, clickable, extraCls = '') {
    const lbl = this.cardLabel(c.val), isWild = c.color === 'wild', isSym = !/^\d$/.test(c.val);
    let center = '';
    if (c.val === 'wild4') {
      center = `<div class="u-mid"><div class="uno-w4-fan"><span class="uno-w4-mini m1"></span><span class="uno-w4-mini m2"></span><span class="uno-w4-mini m3"></span><span class="uno-w4-mini m4"></span></div></div>`;
    } else if (isWild) {
      center = `<div class="u-mid"><div class="uno-wild-orb"><span></span><span></span><span></span><span></span></div></div>`;
    } else {
      center = `<div class="u-mid ${isSym ? 'sym' : ''}">${lbl}</div>`;
    }
    const act = clickable ? `onclick="UnoGame.onCardClick('${c.id}')"` : '';
    return `<div class="ucard c-${c.color} ${extraCls}" ${act}><span class="u-tl">${lbl}</span>${center}<span class="u-br">${lbl}</span></div>`;
  },

  dispatchPlay(seat, cardId, chosenColor) {
    if (this._waitingNet) return;
    if (this.online && !State.isHost) {
      this.setWaitNetLock(4500);
      Net.broadcast({ type: 'ACTION', payload: { act: 'PLAY', seat, cardId, chosenColor, turnSeq: this.turnSeq } });
      return;
    }
    this.execPlay(seat, cardId, chosenColor);
  },

  humanDraw() {
    if (this.over || this._waitingNet) return;
    const seat = this.mySeat();
    if (this.online && State.roomPlayers.length < 2) return UI.toast('⏳ Menunggu teman masuk Room...');
    if (this.turn !== seat) return UI.toast('Tunggu giliranmu!');
    if (this.drewThisTurn) return UI.toast('Sudah ambil kartu! Mainkan atau klik Lewat.');
    if (this.online && !State.isHost) {
      this.setWaitNetLock(4500);
      Net.broadcast({ type: 'ACTION', payload: { act: 'DRAW', seat, turnSeq: this.turnSeq } });
      return;
    }
    this.execDraw(seat);
  },

  humanPass() {
    if (this.over || this._waitingNet) return;
    const seat = this.mySeat();
    if (this.turn !== seat || !this.drewThisTurn) return;
    if (this.online && !State.isHost) {
      this.setWaitNetLock(4500);
      Net.broadcast({ type: 'ACTION', payload: { act: 'PASS', seat, turnSeq: this.turnSeq } });
      return;
    }
    this.execPass(seat);
  },

  handleRemoteAction(p) {
    if (!p || this.over) return;
    if ((p.act === 'PLAY' || p.act === 'DRAW' || p.act === 'PASS') && typeof p.turnSeq === 'number' && p.turnSeq !== this.turnSeq) return;
    if (p.act === 'PLAY') this.execPlay(p.seat, p.cardId, p.chosenColor);
    else if (p.act === 'DRAW') this.execDraw(p.seat);
    else if (p.act === 'PASS') this.execPass(p.seat);
    else if (p.act === 'UNO') this.execShoutUno(p.seat);
    else if (p.act === 'CATCH') this.execCatchUno(p.targetSeat, p.bySeat);
  },

  render() {
    const ws = document.getElementById('gameWorkspace');
    if (!ws || !this.players.length) return;
    const prevTray = document.getElementById('unoHandTray');
    if (prevTray) this._handScrollLeft = prevTray.scrollLeft;
    const meIdx = this.mySeat(), n = this.players.length, me = this.players[meIdx] || this.players[0];
    const isMyTurn = !this.over && this.turn === meIdx && !this._waitingNet;
    const waitingGuest = this.online && State.roomPlayers.length < 2;
    const colMeta = this.COLOR_META[this.activeColor] || this.COLOR_META.red;
    const inRoom = Boolean(this.online && State.roomCode);
    const q = window.Net?.netQuality || 'good';
    const syncIco = q === 'good' ? '🟢' : (q === 'slow' ? '🟡' : '🔴');

    const opps = [];
    for (let k = 1; k < n; k++) opps.push({ idx: (meIdx + k) % n, p: this.players[(meIdx + k) % n] });
    const oppsHtml = opps.map(({ idx, p }) => {
      const backs = Array.from({ length: Math.min(5, p.hand.length) }, () => '<span class="uno-mini-back"></span>').join('');
      const canCatch = !this.over && p.hand.length === 1 && !p.calledUno;
      const shout = (p.hand.length === 1 && p.calledUno) ? '<span class="uno-badge-shout">UNO!</span>' : '';
      return `<div class="uno-seat ${this.turn === idx && !this.over ? 'active' : ''}">${shout}<div class="uno-seat-name">${p.name}</div><div class="uno-seat-cards"><span class="uno-mini-fan">${backs}</span><span>${p.hand.length}</span></div>${canCatch ? `<button type="button" class="btn3d rose sm" style="margin-top:4px;padding:3px 7px;font-size:.66rem" onclick="UnoGame.humanCatchUno(${idx})">⚡ Tangkap +2</button>` : ''}</div>`;
    }).join('');

    const recent = this.discard.slice(-3);
    const discardHtml = recent.map((c, i) => this.cardHtml(c, false, i === recent.length - 1 ? 'top' : (i === recent.length - 2 ? 'prev1' : 'prev2'))).join('');
    const hasPlayable = !waitingGuest && isMyTurn && me.hand.some(c => this.canPlayCard(c));
    const drawPulse = !waitingGuest && isMyTurn && !this.drewThisTurn && !hasPlayable;
    const canShoutUno = !this.over && !me.calledUno && (me.hand.length === 1 || (isMyTurn && me.hand.length === 2));
    const handHtml = me.hand.map(c => {
      const ok = !waitingGuest && isMyTurn && this.canPlayCard(c);
      return this.cardHtml(c, true, isMyTurn && !waitingGuest ? (ok ? 'playable' : 'dim') : '');
    }).join('');

    const pickerHtml = this.pendingWildCardId ? `<div class="uno-picker-bg"><div class="uno-picker-card"><strong style="font-family:var(--font-logo);font-size:1rem;color:#fde047">🌈 PILIH WARNA AKTIF</strong><div class="uno-picker-grid"><button type="button" class="uno-pick-btn red" onclick="UnoGame.pickWildColor('red')">🔴 MERAH</button><button type="button" class="uno-pick-btn blue" onclick="UnoGame.pickWildColor('blue')">🔵 BIRU</button><button type="button" class="uno-pick-btn green" onclick="UnoGame.pickWildColor('green')">🟢 HIJAU</button><button type="button" class="uno-pick-btn yellow" onclick="UnoGame.pickWildColor('yellow')">🟡 KUNING</button></div><button type="button" class="btn3d dark sm" onclick="UnoGame.cancelWildPicker()">Batal</button></div></div>` : '';

    ws.innerHTML = `
      <div class="uno-arena col-${this.activeColor}">
        <div class="uno-topbar">
          <div class="uno-tb-l">
            <button type="button" class="btn3d dark sm" style="padding:5px 9px;font-size:.72rem" onclick="App.exitToLobby()">⬅ Lobby</button>
            <span class="pill" style="min-height:26px;padding:3px 8px;font-size:.66rem">Ronde ${State.roundNumber}</span>
          </div>
          <div class="uno-tb-turn"><span style="color:${colMeta.hex}">●</span> ${this._waitingNet ? '⏳ Mengirim...' : 'Giliran: ' + (this.players[this.turn]?.name || '')}</div>
          <div class="uno-tb-r">
            ${inRoom ? `<button type="button" id="unoBtnSync" class="btn3d dark sm" style="padding:5px 7px;font-size:.7rem" onclick="Net.forceResync()">${syncIco}</button>` : ''}
            ${inRoom && State.isHost ? `<button type="button" class="btn3d emerald sm" style="padding:5px 7px;font-size:.7rem" onclick="UI.openOnlineHub()">🤝</button>` : ''}
            ${inRoom ? `<button type="button" class="btn3d purple sm" style="padding:5px 7px;font-size:.7rem" onclick="Net.copyRoomCode()">📋</button>` : ''}
            <button type="button" class="btn3d primary sm" style="padding:5px 8px;font-size:.7rem" onclick="UnoGame.toggleFullscreen()">⛶</button>
          </div>
        </div>
        <div class="uno-opps">${oppsHtml}</div>
        <div class="uno-center">
          <div class="uno-status-pill">
            <span class="uno-color-dot" style="background:${colMeta.hex};color:${colMeta.hex}"></span>
            <span><strong style="color:${colMeta.light}">${colMeta.name}</strong> • ${waitingGuest ? '⏳ Menunggu teman...' : this.lastEvent}</span>
          </div>
          <div class="uno-table-stage">
            <div class="uno-dir-badge">${this.dir === 1 ? '↻ Searah Jarum Jam' : '↺ Berlawanan Arah'}</div>
            <div class="uno-pile-wrap">
              <div class="uno-draw-deck ${drawPulse ? 'pulse' : ''} ${(!isMyTurn || this.drewThisTurn || waitingGuest) ? 'disabled' : ''}" onclick="UnoGame.humanDraw()"><div class="uno-deck-oval"><span class="uno-deck-logo">UNO</span></div></div>
              <span class="uno-pile-cnt">Deck: ${this.drawCount}</span>
            </div>
            <div class="uno-pile-wrap">
              <div class="uno-discard-stack">${discardHtml}</div>
              <span class="uno-pile-cnt" style="border-color:${colMeta.hex};color:${colMeta.light}">${colMeta.name}</span>
            </div>
          </div>
          <div class="uno-actions">
            <button type="button" class="btn3d primary sm" onclick="UnoGame.humanDraw()" ${(!isMyTurn || this.drewThisTurn || waitingGuest) ? 'disabled' : ''}>🃏 Ambil Kartu</button>
            ${this.drewThisTurn && isMyTurn ? `<button type="button" class="btn3d rose sm" onclick="UnoGame.humanPass()">⏭️ Lewat</button>` : ''}
            ${canShoutUno ? `<button type="button" class="btn3d sm uno-shout-btn" onclick="UnoGame.humanShoutUno()">🔥 TERIAK UNO!</button>` : ''}
          </div>
        </div>
        <div class="uno-hand-wrap">
          <div class="flex-between" style="padding:0 6px">
            <strong style="font-size:.82rem;color:${isMyTurn ? '#fde047' : '#f1f5f9'}">✋ Tanganmu (${me.hand.length})${me.calledUno && me.hand.length <= 2 ? ' • 🔥 UNO!' : ''}</strong>
            <span class="small-muted" style="color:#e2e8f0">${isMyTurn && !waitingGuest ? (hasPlayable ? '✨ Ketuk kartu menyala' : '👆 Ketuk Deck ambil kartu') : 'Menunggu giliran...'}</span>
          </div>
          <div class="uno-hand-tray" id="unoHandTray" onscroll="UnoGame._handScrollLeft=this.scrollLeft">${handHtml}</div>
        </div>
        ${pickerHtml}
      </div>`;
    const nt = document.getElementById('unoHandTray'); if (nt) nt.scrollLeft = this._handScrollLeft;
  },

  _origInitUno: UnoGame.init,
  init(opts = {}) { this.turnSeq = 1; this._waitingNet = false; clearTimeout(this._netUnlockTimer); return this._origInitUno.call(this, opts); },
  _origExecPlayUno: UnoGame.execPlay,
  execPlay(seat, cardId, chosenColor) { this.turnSeq = (this.turnSeq || 1) + 1; return this._origExecPlayUno.call(this, seat, cardId, chosenColor); },
  _origExecDrawUno: UnoGame.execDraw,
  execDraw(seat) { this.turnSeq = (this.turnSeq || 1) + 1; return this._origExecDrawUno.call(this, seat); },
  _origExecPassUno: UnoGame.execPass,
  execPass(seat) { this.turnSeq = (this.turnSeq || 1) + 1; return this._origExecPassUno.call(this, seat); },

  snapshot() {
    return { players: this.players, discard: this.discard.slice(-4), drawCount: this.drawPile.length || this.drawCount, turn: this.turn, turnSeq: this.turnSeq, dir: this.dir, activeColor: this.activeColor, drewThisTurn: this.drewThisTurn, moveCount: this.moveCount, lastEvent: this.lastEvent, over: this.over };
  },

  applySnapshot(s) {
    if (!s) return;
    this._waitingNet = false; clearTimeout(this._netUnlockTimer);
    this.players = s.players || this.players; this.discard = s.discard || this.discard;
    this.drawCount = Number(s.drawCount ?? this.drawCount); this.turn = s.turn;
    this.turnSeq = Number(s.turnSeq || this.turnSeq); this.dir = s.dir;
    this.activeColor = s.activeColor; this.drewThisTurn = !!s.drewThisTurn;
    this.moveCount = Number(s.moveCount || 0); this.lastEvent = s.lastEvent || ''; this.over = !!s.over;
    if (this.turn !== this.mySeat()) this.pendingWildCardId = null;
    this.render();
  }
});
/* QP_UPGRADE_V2_END */

/* QP_TURBO_V4_START */
Object.assign(UnoGame, {
  dispatchPlay(seat, cardId, chosenColor) {
    if (this._waitingNet) return;
    if (this.online && !State.isHost) {
      const me = this.players[seat];
      const idx = me?.hand?.findIndex(c => c.id === cardId) ?? -1;
      if (idx >= 0) {
        const card = me.hand.splice(idx, 1)[0];
        this.discard.push(card);
        this.activeColor = card.color === 'wild' ? chosenColor : card.color;
        SFX.card();
      }
      this.setWaitNetLock(3800);
      Net.broadcast({ type: 'ACTION', payload: { act: 'PLAY', seat, cardId, chosenColor, turnSeq: this.turnSeq } });
      return;
    }
    this.execPlay(seat, cardId, chosenColor);
  },

  triggerAIIfNeeded() {
    if (this.over || this.online) return;
    const cur = this.players[this.turn];
    if (cur && cur.isAI) {
      // Tempo AI wajar & jelas diikuti (950ms)
      this._aiTimer = setTimeout(() => { if (!this.over && State.activeGame === 'uno') this.aiTurn(); }, 950);
    }
  }
});
/* QP_TURBO_V4_END */

window.UnoGame = UnoGame;
if (window.GameModules) GameModules.register('uno', UnoGame);
