/* =========================================================
   MODUL GAME 4: KARTU JENDERAL (2–4 PEMAIN, FULL PERINGKAT 1–4)
   ========================================================= */
const JenderalGame = {
  title: 'KARTU JENDERAL',
  SUITS: ['♣', '♦', '♥', '♠'],
  SINGLE_RANK: { 3:1, 4:2, 5:3, 6:4, 7:5, 8:6, 9:7, 10:8, 11:9, 12:10, 13:11, 14:12, 2:13, 98:14, 99:14 },
  TRIS_RANK:   { 2:1, 3:2, 4:3, 5:4, 6:5, 7:6, 8:7, 9:8, 10:9, 11:10, 12:11, 13:12, 14:13 },
  players: [], turn: 0, phase: 'PLAY',
  openingDecided: [], openingDrops: [],
  finishOrder: [], jokerDropperSeat: -1,
  tableCombo: null, tableHistory: [], lastPlayIdx: -1, passedCount: 0,
  jenderalWinPending: false,
  selectedIds: [], hintIds: [], mustPlayCardId: null,
  _activeRecType: '', _cycleMap: {}, _gandengOptions: [],
  _handScrollLeft: 0, _lastHistoryLen: 0, _aiTimer: null,
  over: false, online: false, cardCount: 15,

  destroy() {
    clearTimeout(this._aiTimer);
    const m = document.getElementById('modalPickGandeng');
    if (m && m.classList.contains('open')) UI.closeModal('modalPickGandeng');
  },
  lbl(v) { return v === 98 ? 'JK' : v === 99 ? 'JK' : ({ 11:'J', 12:'Q', 13:'K', 14:'A' }[v] || String(v)); },
  fmtId(id) {
    if (!id) return '';
    if (id === 'JB') return 'Joker Hitam';
    if (id === 'JR') return 'Joker Merah';
    const m = String(id).match(/^(\d+)(.+)$/);
    return m ? (this.lbl(Number(m[1])) + m[2]) : id;
  },
  isRed(c) { return c.val === 99 || c.suit === '♥' || c.suit === '♦'; },
  isJoker(c) { return c.val === 98 || c.val === 99; },
  isFinished(seat) { return this.finishOrder.includes(seat); },
  activeSeats() {
    const arr = [];
    for (let i = 0; i < this.players.length; i++) if (!this.isFinished(i)) arr.push(i);
    return arr;
  },
  nextActiveSeat(fromSeat) {
    const n = this.players.length;
    for (let step = 1; step <= n; step++) {
      const idx = (fromSeat + step) % n;
      if (!this.isFinished(idx)) return idx;
    }
    return fromSeat;
  },

  /* --- HITUNG SKOR PELUANG KEMENANGAN (UNTUK PERINGKAT 2 & 3 SAAT JENDERAL VS JOKER) --- */
  calcWinChanceScore(p) {
    const hand = p.hand || [];
    if (hand.length === 0) return 1000;
    // Semakin sedikit sisa kartu -> semakin besar peluang menang
    let score = Math.max(10, (18 - hand.length) * 18);
    // Tambahan kekuatan kombo di tangan (mengurangi jumlah langkah)
    score += this.findCombos(hand, 'TANGGA').length * 14;
    score += this.findCombos(hand, 'TRIS').length * 12;
    if (State.roundNumber >= 2) score += Math.min(2, this.findCombos(hand, 'TRIS_GANDENG').length) * 8;
    if (!p.ownsJoker) score += this.findCombos(hand, 'JENDERAL').length * 20;
    // Tambahan kartu kontrol tinggi
    hand.forEach(c => {
      if (this.isJoker(c)) score += 16;
      else if (c.val === 2) score += 10;
      else if (c.val === 14) score += 5;
      else if (c.val === 13) score += 3;
      else if (c.val === 12) score += 2;
    });
    return Math.max(1, Math.round(score));
  },

  finishMatchWithRankings(rankings, msg) {
    this.over = true;
    State.lastWinnerIdx = rankings[0].seat;
    this.jenderalWinPending = false;
    this.render();
    this.syncIfHost();
    App.declareWinner('jenderal', rankings[0].seat, msg, false, rankings);
  },

  buildJenderalVictoryRankings(jenderalSeat) {
    const n = this.players.length;
    const jokerSeat = (this.jokerDropperSeat >= 0 && this.jokerDropperSeat !== jenderalSeat)
      ? this.jokerDropperSeat : -1;

    // Peringkat 1 = Pemilik Kartu Jenderal, Peringkat terakhir (#N) = Penjatuh Joker
    const middleSeats = [];
    for (let i = 0; i < n; i++) {
      if (i !== jenderalSeat && i !== jokerSeat) middleSeats.push(i);
    }
    const scored = middleSeats.map(s => ({
      seat: s,
      alreadyRank: this.finishOrder.indexOf(s),
      score: this.calcWinChanceScore(this.players[s]),
      cardsLeft: this.players[s].hand.length
    }));
    // Urutkan pemain tengah berdasarkan peluang kemenangan tertinggi (jika sudah selesai lebih dulu, tetap unggul)
    scored.sort((a, b) => {
      if (a.alreadyRank !== -1 && b.alreadyRank === -1) return -1;
      if (b.alreadyRank !== -1 && a.alreadyRank === -1) return 1;
      if (a.alreadyRank !== -1 && b.alreadyRank !== -1) return a.alreadyRank - b.alreadyRank;
      return (b.score - a.score) || (a.cardsLeft - b.cardsLeft);
    });
    const totalScore = scored.reduce((sum, x) => sum + x.score, 0) || 1;

    const rankings = [];
    rankings.push({
      seat: jenderalSeat,
      name: this.players[jenderalSeat].name,
      rank: 1,
      detail: '👑 Menjatuhkan Kartu Jenderal!'
    });
    scored.forEach((x, idx) => {
      const pct = Math.round((x.score / totalScore) * 100);
      rankings.push({
        seat: x.seat,
        name: this.players[x.seat].name,
        rank: idx + 2,
        detail: x.cardsLeft === 0
          ? 'Kartu sudah habis lebih dulu'
          : `📊 Peluang menang ${pct}% • Sisa ${x.cardsLeft} kartu`
      });
    });
    if (jokerSeat !== -1) {
      rankings.push({
        seat: jokerSeat,
        name: this.players[jokerSeat].name,
        rank: n,
        detail: '🃏 Menjatuhkan Joker & dikalahkan Jenderal'
      });
    }
    return rankings;
  },

  ultraShuffle(arr) {
    const a = arr.slice();
    const rand = n => {
      try { const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] % n; }
      catch (_) { return Math.floor(Math.random() * n); }
    };
    for (let pass = 0; pass < 5; pass++) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
    }
    return a;
  },
  buildDeck() {
    const d = [];
    for (const s of this.SUITS) for (let v = 2; v <= 14; v++) d.push({ id: `${v}${s}`, val: v, suit: s });
    d.push({ id: 'JB', val: 98, suit: '♠♣' });
    d.push({ id: 'JR', val: 99, suit: '♥♦' });
    return this.ultraShuffle(d);
  },
  init(opts = {}) {
    clearTimeout(this._aiTimer);
    this.online = !!opts.online;
    const n = this.online
      ? Math.min(4, Math.max(2, State.roomPlayers.length || opts.maxPlayers || 2))
      : Math.min(4, Math.max(2, opts.maxPlayers || 4));
    this.cardCount = n < 4 ? 15 : 13;
    const deck = this.buildDeck();
    this.players = Array.from({ length: n }, (_, i) => ({
      name: this.online ? (State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`)) : (i === 0 ? (State.user?.nickname || 'Kamu') : `AI ${i}`),
      isAI: !this.online && i > 0,
      hand: [],
      ownsJoker: false
    }));
    const dealTotal = n === 4 ? deck.length : Math.min(deck.length, n * 15);
    for (let i = 0; i < dealTotal; i++) this.players[i % n].hand.push(deck[i]);
    this.players.forEach(p => {
      this.sortHand(p.hand);
      p.ownsJoker = p.hand.some(c => this.isJoker(c));
    });

    this.finishOrder = [];
    this.jokerDropperSeat = -1;
    this.tableCombo = null; this.tableHistory = []; this.lastPlayIdx = -1; this.passedCount = 0;
    this.jenderalWinPending = false;
    this.selectedIds = []; this.hintIds = []; this.mustPlayCardId = null;
    this._activeRecType = ''; this._cycleMap = {};
    this._handScrollLeft = 0; this._lastHistoryLen = 0;
    this.over = false;

    if (State.roundNumber === 1) {
      this.phase = 'OPENING_TRIS';
      this.openingDecided = Array(n).fill(false);
      this.openingDrops = [];
      this.turn = 0;
      this.render();
      this.processOpeningAI();
    } else {
      this.phase = 'PLAY';
      this.turn = State.lastWinnerIdx % n;
      this.render();
      UI.toast(`🏆 Ronde ${State.roundNumber}: ${this.players[this.turn].name} bebas menjatuhkan kartu pembuka!`);
      this.syncIfHost();
      this.triggerAIIfNeeded();
    }
  },
  sortHand(hand) {
    hand.sort((a, b) => (this.SINGLE_RANK[a.val] - this.SINGLE_RANK[b.val]) || a.suit.localeCompare(b.suit));
  },
  classify(cards) {
    if (!cards.length) return null;
    if (cards.length === 1) {
      const c = cards[0];
      if (this.isJoker(c)) {
        return { type: 'JOKER', cards, rank: 14, color: this.isRed(c) ? 'red' : 'black' };
      }
      return { type: 'SINGLE', cards, rank: this.SINGLE_RANK[c.val], suit: c.suit, color: this.isRed(c) ? 'red' : 'black' };
    }
    const noJoker = cards.every(c => !this.isJoker(c));
    if (cards.length === 3 && noJoker && cards.every(c => c.val === cards[0].val)) {
      return { type: 'TRIS', cards, rank: this.TRIS_RANK[cards[0].val] };
    }
    if (cards.length === 4 && noJoker && cards.every(c => c.val === cards[0].val)) {
      return { type: 'JENDERAL', cards, rank: this.TRIS_RANK[cards[0].val] };
    }
    if (cards.length === 5 && noJoker) {
      const byVal = {};
      cards.forEach(c => { (byVal[c.val] = byVal[c.val] || []).push(c); });
      const groups = Object.values(byVal);
      if (groups.length === 2) {
        const tris = groups.find(g => g.length === 3);
        const pair = groups.find(g => g.length === 2);
        if (tris && pair) {
          const tVal = tris[0].val;
          const pVal = pair[0].val;
          let validPair = false;
          if (tVal === 3) validPair = tris.some(c => c.id === '3♣');
          else if (tVal >= 4 && tVal <= 14) validPair = (pVal >= 3 && pVal < tVal);
          if (validPair) {
            return {
              type: 'TRIS_GANDENG',
              cards: [...tris, ...pair],
              rank: this.TRIS_RANK[tVal],
              trisVal: tVal,
              pairVal: pVal
            };
          }
        }
      }
    }
    if (cards.length >= 3 && cards.length <= 13 && noJoker && cards.every(c => c.suit === cards[0].suit)) {
      const sorted = cards.slice().sort((a, b) => a.val - b.val);
      let ok = true;
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].val !== sorted[i - 1].val + 1) { ok = false; break; }
      }
      if (ok) {
        return { type: 'TANGGA', cards: sorted, len: sorted.length, rank: sorted[sorted.length - 1].val, suit: sorted[0].suit };
      }
    }
    return null;
  },
  canBeat(combo, table, player) {
    if (!combo) return false;
    if (combo.type === 'TRIS_GANDENG' && State.roundNumber < 2) return false;
    if (combo.type === 'JENDERAL' && (player?.ownsJoker || player?.hand?.some(c => this.isJoker(c)))) {
      return false;
    }
    if (!table) return combo.type !== 'JENDERAL';
    if (table.type === 'JOKER') return combo.type === 'JENDERAL';
    if (table.type === 'JENDERAL') return combo.type === 'JENDERAL' && combo.rank > table.rank;
    if (table.type === 'SINGLE' && table.cards[0].val === 2) {
      return combo.type === 'JOKER' && combo.color === table.color;
    }
    if (table.type === 'SINGLE') {
      if (combo.type === 'JOKER') return combo.color === table.color;
      return combo.type === 'SINGLE' && combo.suit === table.suit && combo.rank > table.rank;
    }
    if (table.type === 'TRIS') return combo.type === 'TRIS' && combo.rank > table.rank;
    if (table.type === 'TRIS_GANDENG') return combo.type === 'TRIS_GANDENG' && combo.rank > table.rank;
    if (table.type === 'TANGGA') return combo.type === 'TANGGA' && combo.len === table.len && combo.rank > table.rank;
    return false;
  },
  findCombos(hand, targetType, exactLen = 0) {
    const res = [];
    const byVal = {};
    hand.forEach(c => { if (!this.isJoker(c)) (byVal[c.val] = byVal[c.val] || []).push(c); });
    if (targetType === 'TRIS') {
      Object.values(byVal).forEach(g => { if (g.length >= 3) res.push(g.slice(0, 3)); });
      res.sort((a, b) => this.TRIS_RANK[a[0].val] - this.TRIS_RANK[b[0].val]);
    } else if (targetType === 'TRIS_GANDENG') {
      const vals = Object.keys(byVal).map(Number).sort((a, b) => this.TRIS_RANK[a] - this.TRIS_RANK[b]);
      for (const tVal of vals) {
        const tg = byVal[tVal];
        if (!tg || tg.length < 3 || tVal === 2) continue;
        let tris3 = tg.slice(0, 3);
        if (tVal === 3) {
          const c3 = tg.find(c => c.id === '3♣');
          if (!c3) continue;
          tris3 = [c3, ...tg.filter(c => c.id !== '3♣').slice(0, 2)];
        }
        const pairVals = vals.filter(pVal => {
          if (pVal === tVal || !byVal[pVal] || byVal[pVal].length < 2) return false;
          if (tVal === 3) return true;
          return pVal >= 3 && pVal < tVal;
        });
        pairVals.sort((a, b) => this.SINGLE_RANK[a] - this.SINGLE_RANK[b]);
        for (const pVal of pairVals) res.push([...tris3, ...byVal[pVal].slice(0, 2)]);
      }
    } else if (targetType === 'JENDERAL') {
      Object.values(byVal).forEach(g => { if (g.length === 4) res.push(g); });
      res.sort((a, b) => this.TRIS_RANK[a[0].val] - this.TRIS_RANK[b[0].val]);
    } else if (targetType === 'TANGGA') {
      this.SUITS.forEach(s => {
        const sc = hand.filter(c => c.suit === s && !this.isJoker(c)).sort((a, b) => a.val - b.val);
        const runs = [];
        let run = [];
        for (const c of sc) {
          if (!run.length || c.val === run[run.length - 1].val + 1) run.push(c);
          else { if (run.length >= 3) runs.push(run); run = [c]; }
        }
        if (run.length >= 3) runs.push(run);
        for (const r of runs) {
          if (exactLen >= 3) {
            if (r.length >= exactLen) {
              for (let i = 0; i <= r.length - exactLen; i++) res.push(r.slice(i, i + exactLen));
            }
          } else {
            res.push(r);
          }
        }
      });
      res.sort((a, b) => (a[a.length - 1].val - b[b.length - 1].val) || (b.length - a.length));
    }
    return res;
  },
  identify(type) {
    if (this.isFinished(this.mySeat())) return;
    if (this._activeRecType === type && this.selectedIds.length > 0) {
      this.selectedIds = [];
      this.hintIds = [];
      this._activeRecType = '';
      this._cycleMap[type] = (this._cycleMap[type] || 0) + 1;
      SFX.click();
      this.render();
      return;
    }
    const me = this.players[this.mySeat()];
    if (type === 'TRIS_GANDENG' && State.roundNumber < 2) {
      SFX.err();
      return UI.toast('⛔ Tris Gandeng hanya berlaku di Ronde 2 dan seterusnya!');
    }
    if (type === 'JENDERAL' && me.ownsJoker) {
      SFX.err();
      return UI.toast('⛔ Kamu pemilik Joker — Kartu Jenderalmu hangus! Bongkar jadi Tris, Tangga, atau Tunggal.');
    }
    const wantLen = (type === 'TANGGA' && this.tableCombo?.type === 'TANGGA') ? this.tableCombo.len : 0;
    let found = this.findCombos(me.hand, type, wantLen);

    if (type === 'TRIS_GANDENG' && this.phase === 'PLAY' && this.tableCombo?.type === 'TRIS_GANDENG') {
      found = found.filter(g => this.canBeat(this.classify(g), this.tableCombo, me));
      if (!found.length) {
        SFX.err();
        return UI.toast(`⛔ Tidak ada Tris Gandeng yang lebih tinggi dari Tris ${this.lbl(this.tableCombo.trisVal)}.`);
      }
    } else if (this.tableCombo && this.phase === 'PLAY') {
      const beatable = found.filter(g => this.canBeat(this.classify(g), this.tableCombo, me));
      if (beatable.length) found = beatable;
    }

    if (!found.length) {
      SFX.err();
      const nm = type === 'TRIS_GANDENG' ? 'Tris Gandeng' : type;
      return UI.toast(wantLen ? `Tidak ada Tangga ${wantLen} kartu di tanganmu.` : `Tidak ada ${nm} di tanganmu.`);
    }

    if (type === 'TRIS_GANDENG' && found.length > 1) {
      this.openGandengPicker(found);
      return;
    }

    const idx = (this._cycleMap[type] || 0) % found.length;
    const pick = found[idx];
    this.selectedIds = pick.map(c => c.id);
    this.hintIds = this.selectedIds.slice();
    this._activeRecType = type;
    SFX.card();
    const nm = type === 'TRIS_GANDENG'
      ? `Tris ${this.lbl(pick[0].val)} Gandeng ${this.lbl(pick[3].val)}`
      : `${type} (${idx + 1}/${found.length})`;
    UI.toast(`🔍 ${nm} dipilih — klik tombol lagi untuk batal pilih.`);
    this.render();
  },
  openGandengPicker(combos) {
    this._gandengOptions = combos;
    const byTris = {};
    combos.forEach((cards, idx) => {
      const tv = cards[0].val;
      if (!byTris[tv]) byTris[tv] = { tv, trisCards: cards.slice(0, 3), items: [] };
      byTris[tv].items.push({ idx, pv: cards[3].val, pairCards: cards.slice(3, 5) });
    });
    const body = document.getElementById('gandengPickerBody');
    if (!body) return;
    body.innerHTML = Object.values(byTris).map(grp => `
      <div style="background:rgba(15,23,42,.8);border:1px solid var(--border);border-radius:12px;padding:10px">
        <div style="font-size:.82rem;font-weight:800;color:#fde047;margin-bottom:8px">
          Tris ${this.lbl(grp.tv)} (${grp.trisCards.map(c => this.lbl(c.val) + c.suit).join(' ')})
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${grp.items.map(it => `
            <button type="button" class="btn3d primary sm" onclick="JenderalGame.pickGandengCombo(${it.idx})">
              Gandeng ${this.lbl(it.pv)} (${it.pairCards.map(c => this.lbl(c.val) + c.suit).join(' ')})
            </button>
          `).join('')}
        </div>
      </div>
    `).join('');
    UI.openModal('modalPickGandeng');
  },
  pickGandengCombo(idx) {
    const pick = this._gandengOptions?.[idx];
    UI.closeModal('modalPickGandeng');
    if (!pick) return;
    this.selectedIds = pick.map(c => c.id);
    this.hintIds = this.selectedIds.slice();
    this._activeRecType = 'TRIS_GANDENG';
    SFX.card();
    UI.toast(`🔍 Tris ${this.lbl(pick[0].val)} Gandeng ${this.lbl(pick[3].val)} dipilih — klik tombol lagi untuk batal pilih.`);
    this.render();
  },
  mySeat() { return this.online ? State.seatIndex : 0; },

  processOpeningAI() {
    this.players.forEach((p, idx) => {
      if (!p.isAI) return;
      this.openingDecided[idx] = true;
      let trises = this.findCombos(p.hand, 'TRIS');
      while (trises.length && (State.aiLevel !== 'mudah' || Math.random() < 0.65)) {
        trises.sort((a, b) => this.TRIS_RANK[b[0].val] - this.TRIS_RANK[a[0].val]);
        const drop = trises[0];
        const ids = new Set(drop.map(c => c.id));
        p.hand = p.hand.filter(c => !ids.has(c.id));
        this.openingDrops.push({ idx, rank: this.TRIS_RANK[drop[0].val], cards: drop });
        this.tableHistory.push({ player: p.name, type: 'TRIS Pembuka', cards: drop.slice() });
        if (State.aiLevel === 'mudah') break;
        trises = this.findCombos(p.hand, 'TRIS');
      }
    });
    this.checkOpeningDone();
  },
  humanOpeningAction(dropTris) {
    const seat = this.mySeat();
    if (this.openingDecided[seat]) return;
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'OPEN_TRIS', seat, dropTris, cardIds: this.selectedIds.slice() } });
      return;
    }
    this.execOpeningAction(seat, dropTris, this.selectedIds.slice());
  },
  execOpeningAction(seat, dropTris, cardIds) {
    if (this.openingDecided[seat]) return;
    const p = this.players[seat];
    if (dropTris) {
      const chosen = p.hand.filter(c => cardIds.includes(c.id));
      const cl = this.classify(chosen);
      if (!cl || cl.type !== 'TRIS') {
        if (seat === this.mySeat()) UI.toast('Pilih tepat 3 kartu angka sama (Tris) atau klik tombol 🔍 Tris!');
        return;
      }
      const ids = new Set(chosen.map(c => c.id));
      p.hand = p.hand.filter(c => !ids.has(c.id));
      this.openingDrops.push({ idx: seat, rank: cl.rank, cards: chosen });
      this.tableHistory.push({ player: p.name, type: 'TRIS Pembuka', cards: chosen.slice() });
      if (seat === this.mySeat()) { this.selectedIds = []; this.hintIds = []; }
      SFX.card();
      if (this.findCombos(p.hand, 'TRIS').length > 0) {
        if (seat === this.mySeat()) UI.toast('🔥 Tris dijatuhkan! Masih ada Tris lain — jatuhkan lagi atau klik Selesai / Lewat.');
        this.render(); this.syncIfHost();
        return;
      }
    }
    this.openingDecided[seat] = true;
    this.checkOpeningDone();
  },
  checkOpeningDone() {
    if (!this.openingDecided.every(Boolean)) { this.render(); this.syncIfHost(); return; }
    this.phase = 'PLAY';
    if (this.openingDrops.length > 0) {
      this.openingDrops.sort((a, b) => b.rank - a.rank);
      const win = this.openingDrops[0];
      this.turn = win.idx;
      this.tableCombo = null;
      const msg = this.openingDrops.length === 1
        ? `🔥 ${this.players[win.idx].name} satu-satunya penjatuh Tris! Bebas jatuhkan kartu pembuka.`
        : `🔥 Tris tertinggi: ${this.players[win.idx].name}! Bebas jatuhkan kartu pembuka.`;
      UI.toast(msg);
    } else {
      const clubOrder = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 2];
      let starter = -1, cardId = '3♣';
      for (const v of clubOrder) {
        const tid = `${v}♣`;
        const idx = this.players.findIndex(p => p.hand.some(c => c.id === tid));
        if (idx >= 0) { starter = idx; cardId = tid; break; }
      }
      if (starter === -1) {
        let lowRank = 99;
        this.players.forEach((p, i) => p.hand.forEach(c => {
          if (this.SINGLE_RANK[c.val] < lowRank) { lowRank = this.SINGLE_RANK[c.val]; starter = i; cardId = c.id; }
        }));
      }
      this.turn = starter;
      this.mustPlayCardId = cardId;
      UI.toast(`♣ Tidak ada Tris! ${this.players[starter].name} WAJIB membuka dengan kartu ${this.fmtId(cardId)}.`);
    }
    this.render(); this.syncIfHost(); this.triggerAIIfNeeded();
  },

  toggleSelect(id) {
    if (this.isFinished(this.mySeat())) return;
    this._activeRecType = '';
    this.hintIds = [];
    if (this.selectedIds.length === 1 && this.selectedIds[0] === id) {
      this.selectedIds = [];
    } else {
      this.selectedIds = [id];
    }
    SFX.click();
    this.render();
  },
  humanPlay() {
    if (this.over || this.phase !== 'PLAY') return;
    const seat = this.mySeat();
    if (this.isFinished(seat) || this.turn !== seat) return UI.toast('Tunggu giliranmu!');
    const p = this.players[seat];
    const chosen = p.hand.filter(c => this.selectedIds.includes(c.id));
    if (!chosen.length) return UI.toast('Pilih kartu yang ingin dijatuhkan.');
    if (this.mustPlayCardId && (chosen.length !== 1 || chosen[0].id !== this.mustPlayCardId)) {
      SFX.err();
      return UI.toast(`⛔ Tidak ada Tris: wajib menjatuhkan kartu tunggal ${this.fmtId(this.mustPlayCardId)}!`);
    }
    const combo = this.classify(chosen);
    if (!combo) return UI.toast('Kombinasi tidak sah! Gunakan Tunggal, Tris (3 sama), Tangga (min. 3 kartu urut 1 lambang), atau Jenderal (4 sama).');
    if (combo.type === 'JENDERAL' && p.ownsJoker) {
      SFX.err();
      return UI.toast('⛔ Pemilik kartu Joker tidak boleh menjatuhkan Kartu Jenderal (hangus! Bongkar jadi Tris/Tangga/Tunggal).');
    }
    if (!this.canBeat(combo, this.tableCombo, p)) {
      SFX.err();
      if (!this.tableCombo && combo.type === 'JENDERAL') {
        return UI.toast('⛔ Kartu Jenderal hanya untuk mengalahkan JOKER atau Jenderal lebih rendah!');
      }
      if (this.tableCombo?.type === 'SINGLE' && this.tableCombo.cards[0].val === 2) {
        const colName = this.tableCombo.color === 'red' ? 'Joker Merah (♥♦)' : 'Joker Hitam (♠♣)';
        return UI.toast(`⛔ Kartu 2 hanya bisa dikalahkan ${colName}!`);
      }
      if (this.tableCombo?.type === 'SINGLE') {
        const jkName = this.tableCombo.color === 'red' ? 'Joker Merah (♥♦)' : 'Joker Hitam (♠♣)';
        return UI.toast(`⛔ Lawan kartu tunggal wajib sama lambang (${this.tableCombo.suit}) lebih tinggi, atau ${jkName}!`);
      }
      if (this.tableCombo?.type === 'TRIS_GANDENG') {
        return UI.toast(`⛔ Harus Tris Gandeng dengan nilai Tris lebih tinggi dari ${this.lbl(this.tableCombo.trisVal)} (gandeng bebas)!`);
      }
      if (this.tableCombo?.type === 'TANGGA') {
        return UI.toast(`⛔ Harus Tangga ${this.tableCombo.len} kartu (lambang bebas) yang lebih tinggi!`);
      }
      return UI.toast('⛔ Kartu tidak cukup kuat atau jenis tidak cocok!');
    }
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'PLAY', seat, cardIds: chosen.map(c => c.id) } });
      return;
    }
    this.execPlay(seat, chosen, combo);
  },
  humanPass() {
    if (this.over || this.phase !== 'PLAY') return;
    const seat = this.mySeat();
    if (this.isFinished(seat) || this.turn !== seat) return;
    if (!this.tableCombo) return UI.toast('Kamu sedang bebas jalan, tidak bisa Lewat!');
    if (this.online && !State.isHost) {
      Net.broadcast({ type: 'ACTION', payload: { act: 'PASS', seat } });
      return;
    }
    this.execPass(seat);
  },
  execPlay(seat, cards, combo) {
    const p = this.players[seat];
    const prevTable = this.tableCombo;
    const ids = new Set(cards.map(c => c.id));
    p.hand = p.hand.filter(c => !ids.has(c.id));
    this.tableCombo = combo;
    this.tableHistory.push({ player: p.name, type: combo.type, cards: combo.cards.slice() });
    this.lastPlayIdx = seat;
    this.passedCount = 0;
    this.mustPlayCardId = null;
    if (seat === this.mySeat()) { this.selectedIds = []; this.hintIds = []; this._activeRecType = ''; }
    SFX.card();

    if (combo.type === 'JOKER') {
      this.jokerDropperSeat = seat;
      this.jenderalWinPending = false;
    } else if (combo.type === 'JENDERAL') {
      SFX.capture();
      if (State.roundNumber >= 2 && (prevTable?.type === 'JOKER' || this.jenderalWinPending)) {
        this.jenderalWinPending = true;
        UI.toast(`👑 ${p.name} jatuhkan JENDERAL ${this.lbl(combo.cards[0].val)}! Jika tak ada Jenderal lebih tinggi, ${p.name} Peringkat #1!`);
      } else {
        UI.toast(`💥 ${p.name} jatuhkan JENDERAL ${this.lbl(combo.cards[0].val)}! (Ronde 1: cek Jenderal lebih tinggi, lalu pemegang tertinggi jalan bebas)`);
      }
    } else {
      this.jenderalWinPending = false;
      this.jokerDropperSeat = -1;
    }

    // Jika kartu habis (dan tidak sedang adu Jenderal di Ronde 2+) -> Catat peringkat & lanjutkan jika masih ≥ 2 pemain aktif
    if (p.hand.length === 0 && !this.jenderalWinPending) {
      if (!this.finishOrder.includes(seat)) this.finishOrder.push(seat);
      const rankPos = this.finishOrder.length;
      const remaining = this.activeSeats();

      if (remaining.length <= 1) {
        if (remaining.length === 1) this.finishOrder.push(remaining[0]);
        const n = this.players.length;
        const rankings = this.finishOrder.map((sIdx, i) => ({
          seat: sIdx,
          name: this.players[sIdx].name,
          rank: i + 1,
          detail: i === 0 ? 'Kartu habis paling cepat!' : (i === n - 1 ? `Sisa ${this.players[sIdx].hand.length} kartu` : `Selesai urutan #${i + 1}`)
        }));
        const winName = this.players[this.finishOrder[0]].name;
        this.finishMatchWithRankings(rankings, `🏆 ${winName} Peringkat #1 Kartu Jenderal!`);
        return;
      }

      // Masih ada ≥ 2 pemain aktif -> lanjut bermain menentukan Peringkat 2, 3, 4!
      SFX.win();
      UI.toast(`🏆 ${p.name} mengamankan Peringkat #${rankPos}! Permainan lanjut mencari Peringkat #${rankPos + 1}...`);
      this.turn = this.nextActiveSeat(seat);
      this.render(); this.syncIfHost(); this.triggerAIIfNeeded();
      return;
    }

    this.turn = this.nextActiveSeat(seat);
    this.render(); this.syncIfHost(); this.triggerAIIfNeeded();
  },
  execPass(seat) {
    this.passedCount++;
    UI.toast(`⏭️ ${this.players[seat].name} Lewat`);
    const active = this.activeSeats();
    const next = this.nextActiveSeat(seat);
    const ownerFinished = this.isFinished(this.lastPlayIdx);
    const neededPasses = ownerFinished ? active.length : Math.max(1, active.length - 1);

    if ((!ownerFinished && next === this.lastPlayIdx) || this.passedCount >= neededPasses) {
      // Ronde 2+ Adu Jenderal selesai tanpa ada Jenderal lebih tinggi -> Pemenang #1 = Jenderal, Terakhir = Penjatuh Joker, Tengah = Peluang Menang
      if (this.jenderalWinPending && State.roundNumber >= 2) {
        const jendSeat = this.lastPlayIdx;
        const rankings = this.buildJenderalVictoryRankings(jendSeat);
        const msg = `👑 JENDERAL di Ronde ${State.roundNumber}! ${this.players[jendSeat].name} Peringkat #1!`;
        this.finishMatchWithRankings(rankings, msg);
        return;
      }

      this.tableCombo = null;
      this.passedCount = 0;
      this.jenderalWinPending = false;
      this.jokerDropperSeat = -1;

      if (ownerFinished) {
        this.turn = this.nextActiveSeat(this.lastPlayIdx);
        UI.toast(`✨ Semua lewat! ${this.players[this.turn].name} bebas jalan.`);
      } else {
        this.turn = this.lastPlayIdx;
        UI.toast(`✨ Semua lewat! ${this.players[this.turn].name} bebas jalan (Tris/Tangga/Tunggal).`);
      }
    } else {
      this.turn = next;
    }
    this.render(); this.syncIfHost(); this.triggerAIIfNeeded();
  },
  triggerAIIfNeeded() {
    if (this.over || this.online) return;
    if (!this.isFinished(this.turn) && this.players[this.turn]?.isAI) {
      this._aiTimer = setTimeout(() => { if (!this.over) this.aiTurn(); }, 1450);
    }
  },
  aiTurn() {
    const seat = this.turn, p = this.players[seat];
    if (!p || this.isFinished(seat)) return;
    if (this.mustPlayCardId) {
      const c = p.hand.find(x => x.id === this.mustPlayCardId) || p.hand[0];
      this.execPlay(seat, [c], this.classify([c])); return;
    }
    const candidates = [];
    if (!p.ownsJoker) {
      this.findCombos(p.hand, 'JENDERAL').forEach(g => {
        const cl = this.classify(g);
        if (this.canBeat(cl, this.tableCombo, p)) candidates.push({ cards: g, combo: cl });
      });
    }
    const tLen = this.tableCombo?.type === 'TANGGA' ? this.tableCombo.len : 0;
    this.findCombos(p.hand, 'TANGGA', tLen).forEach(g => {
      const cl = this.classify(g);
      if (this.canBeat(cl, this.tableCombo, p)) candidates.push({ cards: g, combo: cl });
    });
    if (State.roundNumber >= 2) {
      this.findCombos(p.hand, 'TRIS_GANDENG').forEach(g => {
        const cl = this.classify(g);
        if (this.canBeat(cl, this.tableCombo, p)) candidates.push({ cards: g, combo: cl });
      });
    }
    this.findCombos(p.hand, 'TRIS').forEach(g => {
      const cl = this.classify(g);
      if (this.canBeat(cl, this.tableCombo, p)) candidates.push({ cards: g, combo: cl });
    });
    p.hand.forEach(c => {
      const cl = this.classify([c]);
      if (this.canBeat(cl, this.tableCombo, p)) candidates.push({ cards: [c], combo: cl });
    });

    if (!candidates.length) { this.execPass(seat); return; }
    const jend = candidates.find(x => x.combo.type === 'JENDERAL');
    if (jend && (State.roundNumber >= 2 || State.aiLevel !== 'mudah')) {
      this.execPlay(seat, jend.cards, jend.combo); return;
    }
    if (State.aiLevel === 'mudah') {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      this.execPlay(seat, pick.cards, pick.combo); return;
    }
    candidates.sort((a, b) => {
      if (!this.tableCombo && (State.aiLevel === 'sulit' || State.aiLevel === 'extrim')) {
        if (b.cards.length !== a.cards.length) return b.cards.length - a.cards.length;
      }
      return a.combo.rank - b.combo.rank;
    });
    const pick = candidates[0];
    this.execPlay(seat, pick.cards, pick.combo);
  },
  _artCache: {},
  getCardImageUri(c) {
    const isRed = this.isRed(c);
    const key = `${c.val}_${isRed ? 'R' : 'B'}_${c.suit}`;
    if (this._artCache[key]) return this._artCache[key];

    const mainCol = isRed ? '#dc2626' : '#1e293b';
    const robeCol = isRed ? '#b91c1c' : '#1e3a8a';
    const bg1 = isRed ? '#fff1f2' : '#f1f5f9';
    const bg2 = isRed ? '#ffe4e6' : '#e2e8f0';
    let svg = '';

    if (c.val === 11) {
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 106">
        <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
        <rect x="2" y="2" width="76" height="102" rx="7" fill="url(#g)" stroke="#d97706" stroke-width="2.5"/>
        <path d="M58 14 C72 10 73 24 62 27" fill="none" stroke="${mainCol}" stroke-width="4" stroke-linecap="round"/>
        <path d="M22 30 Q40 12 58 30 Z" fill="${robeCol}" stroke="#f59e0b" stroke-width="2"/>
        <rect x="21" y="29" width="38" height="6" rx="3" fill="#f59e0b"/>
        <circle cx="40" cy="46" r="13" fill="#fde68a" stroke="#92400e" stroke-width="1.5"/>
        <circle cx="35" cy="44" r="1.8" fill="#1e293b"/><circle cx="45" cy="44" r="1.8" fill="#1e293b"/>
        <path d="M36 51 Q40 54 44 51" fill="none" stroke="#92400e" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M16 86 C18 62 28 58 40 58 C52 58 62 62 64 86 Z" fill="${robeCol}" stroke="#f59e0b" stroke-width="2"/>
        <path d="M32 59 L40 72 L48 59" fill="#fbbf24"/>
        <line x1="65" y1="18" x2="65" y2="86" stroke="#78350f" stroke-width="3"/>
        <polygon points="65,10 59,23 71,23" fill="#94a3b8" stroke="#334155" stroke-width="1.2"/>
        <text x="15" y="23" font-size="14" fill="${mainCol}" font-family="serif">${c.suit}</text>
        <rect x="10" y="84" width="60" height="15" rx="4" fill="${mainCol}"/>
        <text x="40" y="95" text-anchor="middle" font-size="10" font-weight="bold" fill="#fff" font-family="sans-serif">JACK</text>
      </svg>`;
    } else if (c.val === 12) {
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 106">
        <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
        <rect x="2" y="2" width="76" height="102" rx="7" fill="url(#g)" stroke="#d97706" stroke-width="2.5"/>
        <path d="M22 45 C18 62 22 72 28 74 L52 74 C58 72 62 62 58 45 C56 30 24 30 22 45 Z" fill="#78350f"/>
        <polygon points="24,31 28,15 35,25 40,12 45,25 52,15 56,31" fill="#fbbf24" stroke="#b45309" stroke-width="1.6"/>
        <circle cx="40" cy="14" r="2.2" fill="${mainCol}"/>
        <circle cx="40" cy="46" r="12.5" fill="#fef3c7" stroke="#92400e" stroke-width="1.4"/>
        <circle cx="35.5" cy="44" r="1.7" fill="#1e293b"/><circle cx="44.5" cy="44" r="1.7" fill="#1e293b"/>
        <path d="M36 51 Q40 54.5 44 51" fill="none" stroke="#e11d48" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M16 86 C18 63 29 58 40 58 C51 58 62 63 64 86 Z" fill="${robeCol}" stroke="#fbbf24" stroke-width="2"/>
        <path d="M30 61 Q40 68 50 61" fill="none" stroke="#fde047" stroke-width="2.4"/>
        <circle cx="61" cy="58" r="7" fill="#f43f5e" stroke="#881337" stroke-width="1.4"/>
        <circle cx="61" cy="58" r="3" fill="#fda4af"/>
        <line x1="61" y1="65" x2="58" y2="82" stroke="#16a34a" stroke-width="2.5"/>
        <text x="14" y="23" font-size="14" fill="${mainCol}" font-family="serif">${c.suit}</text>
        <rect x="10" y="84" width="60" height="15" rx="4" fill="${mainCol}"/>
        <text x="40" y="95" text-anchor="middle" font-size="10" font-weight="bold" fill="#fff" font-family="sans-serif">QUEEN</text>
      </svg>`;
    } else if (c.val === 13) {
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 106">
        <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
        <rect x="2" y="2" width="76" height="102" rx="7" fill="url(#g)" stroke="#d97706" stroke-width="2.5"/>
        <polygon points="21,31 24,13 33,23 40,10 47,23 56,13 59,31" fill="#f59e0b" stroke="#92400e" stroke-width="1.8"/>
        <rect x="21" y="28" width="38" height="5" fill="#fde047" stroke="#92400e" stroke-width="1.2"/>
        <circle cx="40" cy="45" r="13" fill="#fde68a" stroke="#92400e" stroke-width="1.4"/>
        <path d="M28 48 C29 61 51 61 52 48 C48 53 32 53 28 48 Z" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
        <path d="M33 49 Q40 46 47 49" fill="none" stroke="#475569" stroke-width="2"/>
        <circle cx="35" cy="42" r="1.8" fill="#0f172a"/><circle cx="45" cy="42" r="1.8" fill="#0f172a"/>
        <path d="M14 86 C16 61 28 57 40 57 C52 57 64 61 66 86 Z" fill="${robeCol}" stroke="#fbbf24" stroke-width="2.2"/>
        <rect x="35" y="58" width="10" height="26" fill="#f8fafc"/>
        <line x1="65" y1="16" x2="65" y2="78" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/>
        <line x1="57" y1="64" x2="73" y2="64" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
        <circle cx="65" cy="79" r="3.5" fill="#fbbf24"/>
        <text x="13" y="23" font-size="14" fill="${mainCol}" font-family="serif">${c.suit}</text>
        <rect x="10" y="84" width="60" height="15" rx="4" fill="${mainCol}"/>
        <text x="40" y="95" text-anchor="middle" font-size="10" font-weight="bold" fill="#fff" font-family="sans-serif">KING</text>
      </svg>`;
    } else if (c.val === 98 || c.val === 99) {
      const jBg1 = c.val === 99 ? '#7f1d1d' : '#1e293b';
      const jBg2 = c.val === 99 ? '#450a0a' : '#020617';
      const hatL = c.val === 99 ? '#ef4444' : '#334155';
      const hatM = c.val === 99 ? '#fbbf24' : '#38bdf8';
      const hatR = c.val === 99 ? '#f97316' : '#6366f1';
      const bell = c.val === 99 ? '#fde047' : '#e2e8f0';
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 106">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${jBg1}"/><stop offset="100%" stop-color="${jBg2}"/></linearGradient></defs>
        <rect x="2" y="2" width="76" height="102" rx="7" fill="url(#g)" stroke="${bell}" stroke-width="2.5"/>
        <path d="M40 34 C28 16 14 14 10 26 C18 26 24 31 28 38 Z" fill="${hatL}" stroke="${bell}" stroke-width="1.4"/>
        <path d="M40 34 C34 14 40 8 40 8 C40 8 46 14 40 34 Z" fill="${hatM}" stroke="${bell}" stroke-width="1.4"/>
        <path d="M40 34 C52 16 66 14 70 26 C62 26 56 31 52 38 Z" fill="${hatR}" stroke="${bell}" stroke-width="1.4"/>
        <circle cx="10" cy="27" r="4" fill="${bell}"/><circle cx="40" cy="10" r="4" fill="${bell}"/><circle cx="70" cy="27" r="4" fill="${bell}"/>
        <circle cx="40" cy="48" r="14" fill="#f8fafc" stroke="${bell}" stroke-width="1.6"/>
        <polygon points="33,43 37,46 33,49" fill="${hatL}"/><polygon points="47,43 43,46 47,49" fill="${hatR}"/>
        <path d="M31 53 Q40 61 49 53" fill="none" stroke="${c.val===99?'#dc2626':'#0f172a'}" stroke-width="2.5" stroke-linecap="round"/>
        <polygon points="16,74 28,62 40,74 52,62 64,74 58,84 22,84" fill="${hatM}" stroke="${bell}" stroke-width="1.5"/>
        <rect x="8" y="84" width="64" height="16" rx="4" fill="${bell}"/>
        <text x="40" y="95.5" text-anchor="middle" font-size="10" font-weight="900" fill="${jBg2}" font-family="sans-serif">JOKER</text>
      </svg>`;
    }

    const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    this._artCache[key] = uri;
    return uri;
  },
  cardHtml(c, clickable, mini = false) {
    const isCourt = c.val >= 11 && c.val <= 13;
    const isJk = this.isJoker(c);
    const cls = [
      'pcard', mini ? 'mini' : '',
      this.isRed(c) ? 'red' : '',
      isCourt ? 'court-card' : '',
      c.val === 98 ? 'joker-b' : '',
      c.val === 99 ? 'joker-r' : '',
      !mini && this.selectedIds.includes(c.id) ? 'selected' : '',
      !mini && (this.hintIds.includes(c.id) || (this.turn === this.mySeat() && this.mustPlayCardId === c.id)) ? 'hint' : ''
    ].join(' ');
    const act = clickable ? `onclick="JenderalGame.toggleSelect('${c.id}')"` : '';
    const cornerLbl = isJk ? 'JK' : this.lbl(c.val);
    const cornerSuit = isJk ? (c.val === 99 ? '♥♦' : '♠♣') : c.suit;

    let centerHtml = '';
    if (isCourt || isJk) {
      const altName = isJk ? (c.val === 99 ? 'Joker Merah' : 'Joker Hitam') : ({ 11: 'Jack', 12: 'Queen', 13: 'King' }[c.val]);
      centerHtml = `<div class="card-art-wrap"><img class="card-art-img" src="${this.getCardImageUri(c)}" alt="${altName}" draggable="false"></div>`;
    } else {
      const sz = mini ? (c.val === 14 ? '1.35rem' : '1.15rem') : (c.val === 14 ? '1.9rem' : '1.55rem');
      centerHtml = `<div class="card-art-wrap" style="font-size:${sz};line-height:1">${c.suit}</div>`;
    }

    return `<div class="${cls}" ${act}>
      <div class="c-top"><span>${cornerLbl}</span><span>${cornerSuit}</span></div>
      ${centerHtml}
      <div class="c-bot">${cornerLbl}${isJk ? '' : cornerSuit}</div>
    </div>`;
  },
  render() {
    const prevTray = document.getElementById('jendHandTray');
    if (prevTray) this._handScrollLeft = prevTray.scrollLeft;
    const prevTbl = document.getElementById('jendTableAll');
    const prevTblScroll = prevTbl ? prevTbl.scrollTop : 0;

    const meIdx = this.mySeat(), n = this.players.length;
    document.getElementById('arenaTurnInfo').textContent = this.phase === 'OPENING_TRIS'
      ? '🔥 Fase Tris Pembuka (Opsional)' : `➡️ Giliran: ${this.players[this.turn]?.name || ''}`;
    const opps = [];
    for (let k = 1; k < n; k++) opps.push({ idx: (meIdx + k) % n, p: this.players[(meIdx + k) % n], dir: k === 1 ? '➡️ Kanan' : '' });
    const me = this.players[meIdx] || this.players[0];
    const myFinishRank = this.finishOrder.indexOf(meIdx) + 1;
    const waitingGuest = this.online && State.roomPlayers.length < 2;

    const totalDropped = this.tableHistory.reduce((sum, g) => sum + g.cards.length, 0);
    const historyHtml = this.tableHistory.length
      ? this.tableHistory.map((g, i) => {
          const isActiveTarget = (i === this.tableHistory.length - 1) && this.tableCombo !== null;
          const lblType = g.type === 'TRIS_GANDENG' ? 'TRIS GANDENG' : g.type;
          return `
            <div class="drop-group ${isActiveTarget ? 'latest' : ''}">
              <div class="drop-meta">${isActiveTarget ? '🔥 ' : ''}${g.player} • ${lblType}</div>
              <div class="drop-cards">${g.cards.map(c => this.cardHtml(c, false, true)).join('')}</div>
            </div>`;
        }).join('')
      : `<span class="small-muted" style="align-self:center">${waitingGuest ? '⏳ Menunggu teman masuk Room... Klik 🤝 Undang di kanan atas.' : (this.phase === 'OPENING_TRIS' ? 'Jatuhkan Tris (opsional) atau klik Lewat / Selesai' : 'Meja Kosong — Bebas Jatuhkan Kartu (Tunggal / Tris / Tangga)!')}</span>`;

    let tableStatus = this.mustPlayCardId
      ? `♣ Wajib buka dengan kartu: ${this.fmtId(this.mustPlayCardId)} (${this.players[this.turn]?.name || ''})`
      : '✨ Meja Terbuka — Arah ➔ Kanan';
    if (this.tableCombo) {
      const owner = this.players[this.lastPlayIdx]?.name || '';
      if (this.tableCombo.type === 'SINGLE' && this.tableCombo.cards[0].val === 2) {
        tableStatus = `🔥 Truf 2${this.tableCombo.suit} (${owner}) → Lawan: Joker ${this.tableCombo.color === 'red' ? 'Merah' : 'Hitam'}`;
      } else if (this.tableCombo.type === 'SINGLE') {
        const jkName = this.tableCombo.color === 'red' ? 'Joker Merah' : 'Joker Hitam';
        tableStatus = `🔥 Tunggal ${this.tableCombo.suit} (${owner}) → Lawan ${this.tableCombo.suit} lebih tinggi / ${jkName}`;
      } else if (this.tableCombo.type === 'TRIS_GANDENG') {
        tableStatus = `🔥 Tris ${this.lbl(this.tableCombo.trisVal)} Gandeng ${this.lbl(this.tableCombo.pairVal)} (${owner}) → Lawan Tris lebih tinggi (gandeng bebas)`;
      } else if (this.tableCombo.type === 'TANGGA') {
        tableStatus = `🔥 Tangga ${this.tableCombo.len} Kartu (${owner}) → Lawan ${this.tableCombo.len} kartu lebih tinggi`;
      } else if (this.tableCombo.type === 'JOKER') {
        tableStatus = `🃏 JOKER (${owner}) → Hanya bisa dilawan JENDERAL!`;
      } else if (this.tableCombo.type === 'JENDERAL') {
        tableStatus = `👑 JENDERAL (${owner}) → Lawan Jenderal lebih tinggi${this.jenderalWinPending ? ' (Atau Langsung Peringkat #1!)' : ''}`;
      } else {
        tableStatus = `🔥 Lawan: ${this.tableCombo.type} (${owner})`;
      }
    }

    const disOpen = waitingGuest || this.openingDecided[meIdx];
    const openingBtns = this.phase === 'OPENING_TRIS'
      ? `<button class="btn3d gold sm" onclick="JenderalGame.humanOpeningAction(true)" ${disOpen?'disabled':''}>🔥 Jatuhkan Tris</button>
         <button class="btn3d dark sm" onclick="JenderalGame.humanOpeningAction(false)" ${disOpen?'disabled':''}>${this.openingDecided[meIdx]?'⏳ Menunggu Lawan...':'⏭️ Lewat / Selesai'}</button>`
      : `<button class="btn3d emerald sm" onclick="JenderalGame.humanPlay()" ${waitingGuest||myFinishRank>0||this.turn!==meIdx?'disabled':''}>🃏 Jatuhkan</button>
         <button class="btn3d rose sm" onclick="JenderalGame.humanPass()" ${waitingGuest||myFinishRank>0||this.turn!==meIdx||!this.tableCombo?'disabled':''}>⏭️ Lewat</button>`;

    const recMark = t => this._activeRecType === t ? '✓ ' : '🔍 ';
    const allTg = State.roundNumber >= 2 ? this.findCombos(me.hand, 'TRIS_GANDENG') : [];
    const usableTg = (this.phase === 'PLAY' && this.tableCombo?.type === 'TRIS_GANDENG')
      ? allTg.filter(g => this.canBeat(this.classify(g), this.tableCombo, me))
      : allTg;
    const tgDisabled = myFinishRank > 0 || usableTg.length === 0;
    const tgBtn = State.roundNumber >= 2
      ? `<button class="btn3d primary sm" onclick="JenderalGame.identify('TRIS_GANDENG')" ${tgDisabled?'disabled':''}>${recMark('TRIS_GANDENG')}Tris Gandeng</button>`
      : '';
    const jokerWarn = me.ownsJoker ? ' • 🃏 Pemilik Joker (Jenderal Hangus)' : '';
    const handContent = myFinishRank > 0
      ? `<div style="margin:auto;padding:14px;text-align:center;color:#fde047;font-weight:800;font-size:.9rem">🏆 Kamu sudah selesai di Peringkat #${myFinishRank}! Menunggu peringkat lainnya selesai...</div>`
      : me.hand.map(c => this.cardHtml(c, true, false)).join('');

    document.getElementById('gameWorkspace').innerHTML = `
      <div class="jend-arena">
        <div class="jend-opps">
          ${opps.map(o => {
            const fRank = this.finishOrder.indexOf(o.idx) + 1;
            const seatInfo = fRank > 0
              ? `<div style="color:#34d399;font-weight:800;font-size:.82rem">🏆 Peringkat #${fRank}</div>`
              : `<div style="color:#fbbf24;font-weight:800;font-size:.82rem">🂠 ${o.p.hand.length} Kartu</div>`;
            return `
              <div class="jend-seat ${this.turn===o.idx && this.phase==='PLAY' && fRank===0?'active-turn':''}">
                <div style="font-size:.78rem;font-weight:800">${o.p.name} ${o.dir}</div>
                ${seatInfo}
              </div>`;
          }).join('')}
        </div>
        <div class="jend-center">
          <div class="flex-between" style="padding:0 4px;flex-wrap:wrap">
            <span class="small-muted" style="color:#fde68a;font-weight:700">${tableStatus}</span>
            <span class="small-muted" style="color:#6ee7b7;font-weight:700">Di Meja: ${totalDropped} Kartu</span>
          </div>
          <div class="table-all-cards" id="jendTableAll">${historyHtml}</div>
          <div class="jend-controls">
            <button class="btn3d primary sm" onclick="JenderalGame.identify('TRIS')" ${myFinishRank>0?'disabled':''}>${recMark('TRIS')}Tris</button>
            ${tgBtn}
            <button class="btn3d purple sm" onclick="JenderalGame.identify('TANGGA')" ${myFinishRank>0?'disabled':''}>${recMark('TANGGA')}Tangga</button>
            <button class="btn3d gold sm" onclick="JenderalGame.identify('JENDERAL')" ${myFinishRank>0?'disabled':''}>${recMark('JENDERAL')}Jenderal</button>
            ${openingBtns}
          </div>
        </div>
        <div>
          <div class="flex-between" style="padding:0 6px;flex-wrap:wrap">
            <strong style="font-size:.82rem;color:${this.turn===meIdx?'#fde047':'#fff'}">${myFinishRank>0 ? `🏆 Selesai: Peringkat #${myFinishRank}` : `✋ Tanganmu (${me.hand.length} kartu)${jokerWarn}`}</strong>
            <span class="small-muted" style="color:#a7f3d0">${State.roundNumber>=2?'⚡ Ronde 2+: Tris Gandeng Aktif & Jenderal vs Joker = Menang!':'Ronde 1: Jenderal vs Joker = Lanjut'}</span>
          </div>
          <div class="hand-tray" id="jendHandTray" onscroll="JenderalGame._handScrollLeft=this.scrollLeft">${handContent}</div>
        </div>
      </div>`;

    const newTray = document.getElementById('jendHandTray');
    if (newTray) newTray.scrollLeft = this._handScrollLeft;

    const tbl = document.getElementById('jendTableAll');
    if (tbl) {
      if (this.tableHistory.length !== this._lastHistoryLen) {
        tbl.scrollTop = tbl.scrollHeight;
        this._lastHistoryLen = this.tableHistory.length;
      } else {
        tbl.scrollTop = prevTblScroll;
      }
    }
  },
  handleRemoteAction(p) {
    if (!p) return;
    if (p.act === 'OPEN_TRIS') {
      if (this.phase === 'OPENING_TRIS') this.execOpeningAction(p.seat, p.dropTris, p.cardIds || []);
    } else if (p.act === 'PASS') {
      if (this.phase === 'PLAY' && this.turn === p.seat && !this.isFinished(p.seat)) this.execPass(p.seat);
    } else if (p.act === 'PLAY') {
      if (this.phase !== 'PLAY' || this.turn !== p.seat || this.isFinished(p.seat)) return;
      const pl = this.players[p.seat]; if (!pl) return;
      const chosen = pl.hand.filter(c => (p.cardIds || []).includes(c.id));
      if (!chosen.length) return;
      if (this.mustPlayCardId && (chosen.length !== 1 || chosen[0].id !== this.mustPlayCardId)) return;
      const combo = this.classify(chosen);
      if (combo && this.canBeat(combo, this.tableCombo, pl)) this.execPlay(p.seat, chosen, combo);
    }
  },
  snapshot() {
    return {
      players: this.players, turn: this.turn, phase: this.phase,
      openingDecided: this.openingDecided, openingDrops: this.openingDrops,
      finishOrder: this.finishOrder, jokerDropperSeat: this.jokerDropperSeat,
      tableCombo: this.tableCombo, tableHistory: this.tableHistory,
      lastPlayIdx: this.lastPlayIdx, passedCount: this.passedCount,
      jenderalWinPending: this.jenderalWinPending, mustPlayCardId: this.mustPlayCardId,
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
    if (State.isHost && count >= 2 && count <= 4 && count !== this.players.length) {
      UI.toast(`👥 ${count} pemain di Room — kartu dibagikan (${count < 4 ? '15 kartu/orang' : '54 kartu penuh'})!`);
      this.init({ ...App.lastOpts, maxPlayers: count, cardCount: 15, online: true });
      return;
    }
    this.players.forEach((p, i) => { p.name = State.roomPlayers[i]?.nick || (i === 0 ? 'Host' : `Menunggu P${i+1}`); });
    this.render();
  },
  applySnapshot(s) {
    Object.assign(this, s);
    if (this.phase === 'PLAY' && this.turn !== this.mySeat()) {
      this.selectedIds = [];
      this.hintIds = [];
    }
    this.render();
  }
};

window.JenderalGame = JenderalGame;
if (window.GameModules) GameModules.register('jenderal', JenderalGame);
