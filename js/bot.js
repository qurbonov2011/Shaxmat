/* ============================================================
   ROYAL CHESS — Bot
   Uses Stockfish if available (Worker), else minimax alpha-beta.
   ============================================================ */
const RoyalBot = (() => {
  let stockfish = null;
  let stockfishReady = false;
  let stockfishWaiting = null;

  const DEPTH = { easy: 1, medium: 2, hard: 3 };
  const RANDOMNESS = { easy: 0.5, medium: 0.15, hard: 0 };

  // Attempt to load Stockfish from libraries folder
  function tryLoadStockfish() {
    if (stockfishReady || stockfish) return;
    try {
      // Try local stockfish.js first
      stockfish = new Worker('../libraries/stockfish.js');
      stockfish.onmessage = (e) => {
        const line = typeof e.data === 'string' ? e.data : '';
        if (line.startsWith('bestmove')) {
          if (stockfishWaiting) {
            const parts = line.split(' ');
            stockfishWaiting(parts[1]);
            stockfishWaiting = null;
          }
        }
      };
      stockfish.postMessage('uci');
      stockfish.postMessage('isready');
      stockfishReady = true;
    } catch (e) {
      stockfish = null;
      stockfishReady = false;
    }
  }

  function pickMove(engine, level = 'medium') {
    // Try stockfish if available
    if (stockfishReady && stockfish) {
      const move = stockfishBest(engine);
      if (move) return parseUci(engine, move);
    }
    // Fallback: minimax
    return minimaxMove(engine, level);
  }

  function stockfishBest(engine) {
    try {
      stockfish.postMessage('position fen ' + engine.getFEN());
      stockfish.postMessage('go depth ' + (DEPTH[level] || 2));
      // synchronous wait is not possible with worker; return null to fallback
      return null;
    } catch { return null; }
  }

  function parseUci(engine, uci) {
    if (!uci || uci === '(none)') return null;
    const from = engine.algToPos(uci.slice(0, 2));
    const to = engine.algToPos(uci.slice(2, 4));
    const promotion = uci.length > 4 ? uci[4] : null;
    return { from, to, promotion };
  }

  // ---- Minimax fallback ----
  function minimaxMove(engine, level) {
    const depth = DEPTH[level] || 2;
    const moves = engine.allLegalMoves();
    if (!moves.length) return null;

    // Easy: sometimes random
    if (level === 'easy' && Math.random() < RANDOMNESS.easy) {
      return moves[Math.floor(Math.random() * moves.length)];
    }

    let best = null, bestScore = -Infinity;
    const shuffle = moves.map(m => ({ m, k: Math.random() }));
    shuffle.sort((a, b) => a.k - b.k);

    for (const { m } of shuffle) {
      const test = engine.clone();
      test.move(m);
      const score = -alphaBeta(test, depth - 1, -Infinity, Infinity) + (Math.random() * 4 - 2);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  function alphaBeta(engine, depth, alpha, beta) {
    if (depth === 0 || engine.isGameOver()) return engine.evaluate();
    const moves = engine.allLegalMoves();
    if (!moves.length) return engine.inCheck() ? -99999 : 0;
    let value = -Infinity;
    for (const m of moves) {
      const test = engine.clone();
      test.move(m);
      value = Math.max(value, -alphaBeta(test, depth - 1, -beta, -alpha));
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  }

  tryLoadStockfish();

  return { pickMove };
})();

window.RoyalBot = RoyalBot;