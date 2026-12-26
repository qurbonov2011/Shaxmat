/* ============================================================
   ROYAL CHESS — Game Controller
  Handles the 2D board, local/bot modes, hints, and PGN
   ============================================================ */
const RoyalGame = (() => {
  const PIECES = {
    k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'
  };

  let engine, boardEl, moveListEl, turnEl, resultEl;
  let selected = null, legalTargets = [], lastMove = null;
  let mode = 'local'; // 'local' | 'bot'
  let botLevel = 'medium';
  let playerColor = 'w';
  let gameOver = false;
  let pendingPromotion = null;
  let hintFrom = null, hintTo = null;
  let autoPlayBot = false;
  const BOT_RESPONSE_DELAY = 80;

  function init(opts = {}) {
    mode = opts.mode || new URLSearchParams(location.search).get('mode') || 'local';
    engine = new ChessEngine();

    boardEl = document.getElementById('board2d');
    moveListEl = document.getElementById('moveList');
    turnEl = document.getElementById('turnIndicator');
    resultEl = document.getElementById('resultOverlay');

    renderBoard();
    bindControls();
    updateTurnIndicator();

    if (mode === 'bot') {
      playerColor = opts.playerColor || 'w';
      botLevel = opts.botLevel || 'medium';
      if (playerColor === 'b' && engine.turn === 'w') {
        botMove();
      }
    }
  }

  function renderBoard() {
    if (!boardEl) return;
    boardEl.innerHTML = '';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = document.createElement('div');
        sq.className = 'square ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        sq.dataset.r = r; sq.dataset.c = c;
        const p = engine.board[r][c];
        if (p) {
          const span = document.createElement('span');
          span.className = 'piece ' + (p.color === 'w' ? 'white' : 'black');
          span.textContent = PIECES[p.type];
          sq.appendChild(span);
        }
        sq.addEventListener('click', () => handleSquareClick(r, c));
        boardEl.appendChild(sq);
      }
    }
    applyHighlights();
  }

  function applyHighlights() {
    if (!boardEl) return;
    document.querySelectorAll('.square').forEach(sq => {
      sq.classList.remove('selected', 'legal', 'capture', 'last-move', 'check', 'hint-from', 'hint-to');
    });
    if (selected) {
      const sq = boardEl.querySelector(`[data-r="${selected.r}"][data-c="${selected.c}"]`);
      sq?.classList.add('selected');
      if (RoyalDB.settings.get().showLegal) {
        legalTargets.forEach(m => {
          const t = boardEl.querySelector(`[data-r="${m.to.r}"][data-c="${m.to.c}"]`);
          if (!t) return;
          t.classList.add('legal');
          if (engine.board[m.to.r][m.to.c]) t.classList.add('capture');
        });
      }
    }
    if (lastMove) {
      const f = boardEl.querySelector(`[data-r="${lastMove.from.r}"][data-c="${lastMove.from.c}"]`);
      const t = boardEl.querySelector(`[data-r="${lastMove.to.r}"][data-c="${lastMove.to.c}"]`);
      f?.classList.add('last-move'); t?.classList.add('last-move');
    }
    if (engine.inCheck()) {
      const k = engine.findKing(engine.turn);
      if (k) {
        const sq = boardEl.querySelector(`[data-r="${k.r}"][data-c="${k.c}"]`);
        sq?.classList.add('check');
      }
    }
    if (hintFrom && hintTo) {
      const f = boardEl.querySelector(`[data-r="${hintFrom.r}"][data-c="${hintFrom.c}"]`);
      const t = boardEl.querySelector(`[data-r="${hintTo.r}"][data-c="${hintTo.c}"]`);
      f?.classList.add('hint-from'); t?.classList.add('hint-to');
    }
  }

  function handleSquareClick(r, c) {
    if (gameOver) return;
    if (mode === 'bot' && engine.turn !== playerColor) return;

    const p = engine.board[r][c];
    // select / move
    if (selected) {
      const target = legalTargets.find(m => m.to.r === r && m.to.c === c);
      if (target) {
        attemptMove(selected, { r, c });
        return;
      }
    }
    if (p && p.color === engine.turn) {
      selected = { r, c };
      legalTargets = engine.legalMoves(r, c);
      applyHighlights();
    } else {
      selected = null; legalTargets = [];
      applyHighlights();
    }
  }

  function attemptMove(from, to) {
    const piece = engine.board[from.r][from.c];
    if (!piece) return;
    const legal = engine.legalMoves(from.r, from.c);
    const found = legal.find(m => m.to.r === to.r && m.to.c === to.c);
    if (!found) return;

    // promotion check
    if (piece.type === 'p' && (to.r === 0 || to.r === 7)) {
      pendingPromotion = { from, to };
      showPromotionModal(piece.color);
      return;
    }
    performMove(from, to, null);
  }

  function showPromotionModal(color) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay show';
    overlay.innerHTML = `
      <div class="modal" style="text-align:center">
        <h2>Farzinga aylantirish</h2>
        <p style="color:var(--text-dim)">Qaysi donaga aylantirmoqchisiz?</p>
        <div class="promo-choices">
          <button data-p="q">♛</button>
          <button data-p="r">♜</button>
          <button data-p="b">♝</button>
          <button data-p="n">♞</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        const promo = b.dataset.p;
        overlay.remove();
        const { from, to } = pendingPromotion;
        pendingPromotion = null;
        performMove(from, to, promo);
      };
    });
  }

  function performMove(from, to, promotion) {
    const res = engine.move({ from, to, promotion });
    if (!res) return;
    selected = null; legalTargets = [];
    lastMove = { from, to };
    hintFrom = hintTo = null;
    playMoveSound(res.capture ? 'capture' : 'move');
    renderBoard();
    updateMoveList();
    updateTurnIndicator();
    checkGameOver();

    if (mode === 'bot' && !gameOver && engine.turn !== playerColor) {
      botMove();
    }
  }

  function botMove() {
    if (gameOver) return;
    if (engine.turn === playerColor) return;
    setTurnText('Bot o‘ylayapti...');
    setTimeout(() => {
      const move = RoyalBot.pickMove(engine, botLevel);
      if (!move) return;
      performMove(move.from, move.to, move.promotion || null);
    }, BOT_RESPONSE_DELAY);
  }

  function updateTurnIndicator() {
    if (!turnEl) return;
    if (gameOver) return;
    const isWhite = engine.turn === 'w';
    turnEl.innerHTML = `
      <span class="turn-dot ${isWhite ? 'white' : 'black'}"></span>
      <span>${isWhite ? 'OQ' : 'QORA'} DONALAR NAVBATI</span>`;
  }
  function setTurnText(t) {
    if (turnEl) turnEl.innerHTML = `<span class="turn-dot"></span><span>${t}</span>`;
  }

  function updateMoveList() {
    if (!moveListEl) return;
    moveListEl.innerHTML = '';
    const hist = engine.history;
    for (let i = 0; i < hist.length; i += 2) {
      const row = document.createElement('div');
      row.className = 'move-row';
      const num = Math.floor(i / 2) + 1;
      const w = hist[i]?.san || '';
      const b = hist[i + 1]?.san || '';
      row.innerHTML = `
        <span class="move-num">${num}.</span>
        <span class="move-san">${w}</span>
        <span class="move-san">${b}</span>`;
      moveListEl.appendChild(row);
    }
    moveListEl.scrollTop = moveListEl.scrollHeight;
  }

  function checkGameOver() {
    const result = engine.result();
    if (!result) return;
    gameOver = true;
    let title, winnerText;
    if (result === 'draw') {
      title = 'DURANG';
      winnerText = 'O‘yin durang bilan tugadi';
    } else {
      const winner = result === 'w' ? 'OQ DONALAR' : 'QORA DONALAR';
      title = `${winner} G‘ALABA QOZONDI!`;
      winnerText = result === 'w' ? '1-o‘yinchi (Oq)' : '2-o‘yinchi (Qora)';
    }
    showResult(title, winnerText, result);
    saveGame(result);
  }

  function showResult(title, winnerText, result) {
    if (!resultEl) return;
    resultEl.innerHTML = `
      <h2>${title}</h2>
      <div class="winner">${winnerText}</div>
      <div class="meta">Yurishlar soni: ${engine.history.length}</div>
      <div class="meta">Natija: ${result === 'draw' ? '1/2-1/2' : result === 'w' ? '1-0' : '0-1'}</div>
      <div class="actions">
        <button class="btn btn-gold" id="rematchBtn">Qayta o‘ynash</button>
        <a href="../index.html" class="btn btn-outline">Bosh sahifa</a>
        <button class="btn btn-outline" id="exportPgnBtn">PGN eksport</button>
      </div>`;
    resultEl.classList.add('show');
    resultEl.querySelector('#rematchBtn').onclick = () => restart();
    resultEl.querySelector('#exportPgnBtn').onclick = () => {
      const pgn = engine.toPGN();
      const blob = new Blob([pgn], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'royal-chess-game.pgn'; a.click();
      URL.revokeObjectURL(url);
    };
  }

  function saveGame(result) {
    const u = RoyalAuth.current();
    const rec = {
      userId: u?.id || null,
      mode, botLevel: mode === 'bot' ? botLevel : null,
      result, moves: engine.history.map(h => h.san),
      pgn: engine.toPGN(), fen: engine.getFEN(),
      date: new Date().toISOString()
    };
    RoyalDB.games.save(rec);
    if (u) {
      if (result === 'draw') RoyalDB.users.recordResult(u.id, 'draw');
      else if (mode === 'local') RoyalDB.users.recordResult(u.id, 'win');
      else {
        const userWon = (result === playerColor);
        RoyalDB.users.recordResult(u.id, userWon ? 'win' : 'loss');
      }
    }
  }

  function restart() {
    engine = new ChessEngine();
    selected = null; legalTargets = []; lastMove = null; gameOver = false;
    hintFrom = hintTo = null;
    resultEl?.classList.remove('show');
    renderBoard();
    updateMoveList();
    updateTurnIndicator();
    if (mode === 'bot' && playerColor === 'b') botMove();
  }

  function resign() {
    if (gameOver) return;
    gameOver = true;
    const resignColor = mode === 'bot' ? playerColor : engine.turn;
    const winner = resignColor === 'w' ? 'b' : 'w';
    const title = winner === 'w' ? 'OQ DONALAR G‘ALABA QOZONDI!' : 'QORA DONALAR G‘ALABA QOZONDI!';
    showResult(title, 'Taslim bo‘lish orqali', winner);
    saveGame(winner);
  }

  // ---- HINTS ----
  function showLegalForSelected() {
    if (!selected) {
      const moves = engine.allLegalMoves();
      if (!moves.length) { window.showToast?.('Yurish yo‘q'); return; }
    }
    const s = RoyalDB.settings.get(); s.showLegal = true; RoyalDB.settings.set(s);
    selected = selected || null;
    applyHighlights();
    window.showToast?.('Yurishlar ko‘rsatildi');
  }

  function bestMoveHint() {
    if (gameOver) return;
    const move = RoyalBot.pickMove(engine, mode === 'bot' ? botLevel : 'medium');
    if (!move) { window.showToast?.('Yurish topilmadi'); return; }
    hintFrom = move.from; hintTo = move.to;
    applyHighlights();
    const alg = engine.posToAlg(move.from.r, move.from.c) + ' → ' + engine.posToAlg(move.to.r, move.to.c);
    const box = document.getElementById('hintBox');
    if (box) {
      box.textContent = `💡 Eng yaxshi yurish: ${alg}`;
      box.classList.add('show');
    }
  }

  function undoMove() {
    if (engine.history.length === 0) return;
    if (gameOver) { gameOver = false; resultEl?.classList.remove('show'); }
    // rebuild from history minus 1 or 2 moves
    const remove = mode === 'bot' ? 2 : 1;
    const hist = engine.history.slice(0, Math.max(0, engine.history.length - remove));
    // rebuild via replay from FEN start
    const replay = new ChessEngine();
    replay.history = [];
    for (const h of hist) {
      replay.move({ from: h.from, to: h.to, promotion: h.promotion });
    }
    engine = replay;
    engine.history = hist;
    lastMove = hist.length ? { from: hist[hist.length - 1].from, to: hist[hist.length - 1].to } : null;
    selected = null; legalTargets = [];
    hintFrom = hintTo = null;
    renderBoard();
    updateMoveList();
    updateTurnIndicator();
  }

  function bindControls() {
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    bind('btnRestart', restart);
    bind('btnResign', resign);
    bind('btnUndo', undoMove);
    bind('btnShowMoves', showLegalForSelected);
    bind('btnBestMove', bestMoveHint);
    bind('btnRules', () => {
      const box = document.getElementById('hintBox');
      if (box) {
        box.innerHTML = '♟ Piyoda: 1 oldinga (birinchi yurishda 2). Yeyish — diagonalda.<br>♞ Ot: L-shaklida.<br>♝ Fil: diagonal.<br>♜ Rux: to‘g‘ri chiziq.<br>♛ Farzin: har tomonga.<br>♚ Shoh: 1 katak.';
        box.classList.add('show');
      }
    });
    bind('btnHint', () => {
      const box = document.getElementById('hintBox');
      if (!box) return;
      let text = '';
      if (engine.inCheck()) text = '⚠️ Shohingiz shah ostida! Himoya qiling.';
      else if (engine.allLegalMoves().length < 10) text = 'Vaziyat qiyin. Donalarni himoya qiling.';
      else text = 'Markazni egallang va donalarni rivojlantiring.';
      box.textContent = text;
      box.classList.add('show');
    });
    // bot level
    document.querySelectorAll('[data-bot-level]').forEach(b => {
      b.onclick = () => {
        document.querySelectorAll('[data-bot-level]').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        botLevel = b.dataset.botLevel;
      };
    });
    // color choice
    document.querySelectorAll('[data-color]').forEach(b => {
      b.onclick = () => {
        document.querySelectorAll('[data-color]').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        playerColor = b.dataset.color;
        restart();
      };
    });
  }

  // ---- SOUND ----
  let audioCtx;
  function playMoveSound(kind) {
    if (!RoyalDB.settings.get().sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = kind === 'capture' ? 220 : 440;
      g.gain.value = 0.06;
      o.connect(g); g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + 0.12);
    } catch (e) {}
  }

  return { init, restart, undoMove, showLegalForSelected, bestMoveHint };
})();

window.RoyalGame = RoyalGame;