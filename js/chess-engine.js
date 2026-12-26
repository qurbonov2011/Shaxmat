/* ============================================================
   ROYAL CHESS — Chess Engine
   Full rules: castling, en passant, promotion, check/mate/stalemate
   ============================================================ */
class ChessEngine {
  constructor(fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    this.loadFEN(fen);
  }

  loadFEN(fen) {
    const parts = fen.split(' ');
    this.board = Array(8).fill(null).map(() => Array(8).fill(null));
    const rows = parts[0].split('/');
    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (/\d/.test(ch)) c += parseInt(ch);
        else {
          const color = ch === ch.toUpperCase() ? 'w' : 'b';
          this.board[r][c] = { type: ch.toLowerCase(), color };
          c++;
        }
      }
    }
    this.turn = parts[1];
    this.castling = {
      wK: parts[2].includes('K'), wQ: parts[2].includes('Q'),
      bK: parts[2].includes('k'), bQ: parts[2].includes('q')
    };
    this.ep = parts[3] === '-' ? null : parts[3];
    this.halfmove = parseInt(parts[4]) || 0;
    this.fullmove = parseInt(parts[5]) || 1;
    this.history = [];
    this.positionCounts = {};
    this._countPosition();
    return this;
  }

  clone() {
    const e = new ChessEngine(this.getFEN());
    e.castling = { ...this.castling };
    e.ep = this.ep; e.halfmove = this.halfmove; e.fullmove = this.fullmove;
    e.history = this.history.map(h => ({ ...h }));
    e.positionCounts = { ...this.positionCounts };
    return e;
  }

  getFEN() {
    let out = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (!p) empty++;
        else {
          if (empty) { out += empty; empty = 0; }
          out += p.color === 'w' ? p.type.toUpperCase() : p.type;
        }
      }
      if (empty) out += empty;
      if (r < 7) out += '/';
    }
    out += ' ' + this.turn + ' ';
    let cast = '';
    if (this.castling.wK) cast += 'K';
    if (this.castling.wQ) cast += 'Q';
    if (this.castling.bK) cast += 'k';
    if (this.castling.bQ) cast += 'q';
    out += (cast || '-') + ' ' + (this.ep || '-') + ' ' + this.halfmove + ' ' + this.fullmove;
    return out;
  }

  getPositionKey() {
    return this.getFEN().split(' ').slice(0, 4).join(' ');
  }

  _countPosition() {
    const k = this.getPositionKey();
    this.positionCounts[k] = (this.positionCounts[k] || 0) + 1;
  }

  posToAlg(r, c) { return String.fromCharCode(97 + c) + (8 - r); }
  algToPos(a) { return { r: 8 - parseInt(a[1]), c: a.charCodeAt(0) - 97 }; }

  getPiece(r, c) { if (r < 0 || r > 7 || c < 0 || c > 7) return null; return this.board[r][c]; }

  findKing(color) {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = this.board[r][c];
      if (p && p.type === 'k' && p.color === color) return { r, c };
    }
    return null;
  }

  isAttacked(r, c, byColor) {
    // Pawn attacks
    const pd = byColor === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) {
      const p = this.getPiece(r + pd, c + dc);
      if (p && p.type === 'p' && p.color === byColor) return true;
    }
    // Knight
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const p = this.getPiece(r + dr, c + dc);
      if (p && p.type === 'n' && p.color === byColor) return true;
    }
    // King
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const p = this.getPiece(r + dr, c + dc);
      if (p && p.type === 'k' && p.color === byColor) return true;
    }
    // Sliding: rook/queen
    for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const p = this.board[rr][cc];
        if (p) {
          if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
          break;
        }
        rr += dr; cc += dc;
      }
    }
    // Sliding: bishop/queen
    for (const [dr, dc] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const p = this.board[rr][cc];
        if (p) {
          if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
          break;
        }
        rr += dr; cc += dc;
      }
    }
    return false;
  }

  inCheck(color = this.turn) {
    const k = this.findKing(color);
    if (!k) return false;
    return this.isAttacked(k.r, k.c, color === 'w' ? 'b' : 'w');
  }

  _pseudoMoves(r, c) {
    const p = this.board[r][c];
    if (!p) return [];
    const moves = [];
    const enemy = p.color === 'w' ? 'b' : 'w';
    const add = (rr, cc, extra = {}) => {
      if (rr < 0 || rr > 7 || cc < 0 || cc > 7) return false;
      const t = this.board[rr][cc];
      if (t && t.color === p.color) return false;
      moves.push({ from: { r, c }, to: { r: rr, c: cc }, ...extra });
      return !t;
    };

    if (p.type === 'p') {
      const dir = p.color === 'w' ? -1 : 1;
      const startRow = p.color === 'w' ? 6 : 1;
      // forward
      if (!this.getPiece(r + dir, c)) {
        moves.push({ from: { r, c }, to: { r: r + dir, c } });
        if (r === startRow && !this.getPiece(r + 2 * dir, c))
          moves.push({ from: { r, c }, to: { r: r + 2 * dir, c }, double: true });
      }
      // captures
      for (const dc of [-1, 1]) {
        const t = this.getPiece(r + dir, c + dc);
        if (t && t.color === enemy)
          moves.push({ from: { r, c }, to: { r: r + dir, c: c + dc } });
        // en passant
        if (this.ep) {
          const epPos = this.algToPos(this.ep);
          if (epPos.r === r + dir && epPos.c === c + dc) {
            moves.push({ from: { r, c }, to: { r: r + dir, c: c + dc }, enPassant: true });
          }
        }
      }
    } else if (p.type === 'n') {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])
        add(r + dr, c + dc);
    } else if (p.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        add(r + dr, c + dc);
      }
      // castling
      const homeRow = p.color === 'w' ? 7 : 0;
      if (r === homeRow && c === 4 && !this.inCheck(p.color)) {
        const rights = p.color === 'w' ? this.castling.wK : this.castling.bK;
        if (rights &&
            !this.getPiece(homeRow, 5) && !this.getPiece(homeRow, 6) &&
            !this.isAttacked(homeRow, 5, enemy) && !this.isAttacked(homeRow, 6, enemy)) {
          moves.push({ from: { r, c }, to: { r: homeRow, c: 6 }, castle: 'K' });
        }
        const qRights = p.color === 'w' ? this.castling.wQ : this.castling.bQ;
        if (qRights &&
            !this.getPiece(homeRow, 1) && !this.getPiece(homeRow, 2) && !this.getPiece(homeRow, 3) &&
            !this.isAttacked(homeRow, 3, enemy) && !this.isAttacked(homeRow, 2, enemy)) {
          moves.push({ from: { r, c }, to: { r: homeRow, c: 2 }, castle: 'Q' });
        }
      }
    } else if (p.type === 'r') {
      for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        let rr = r + dr, cc = c + dc;
        while (add(rr, cc)) { rr += dr; cc += dc; }
      }
    } else if (p.type === 'b') {
      for (const [dr, dc] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
        let rr = r + dr, cc = c + dc;
        while (add(rr, cc)) { rr += dr; cc += dc; }
      }
    } else if (p.type === 'q') {
      for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
        let rr = r + dr, cc = c + dc;
        while (add(rr, cc)) { rr += dr; cc += dc; }
      }
    }
    return moves;
  }

  legalMoves(r, c) {
    const p = this.board[r][c];
    if (!p || p.color !== this.turn) return [];
    const pseudo = this._pseudoMoves(r, c);
    const result = [];
    for (const m of pseudo) {
      const test = this.clone();
      test._applyMoveRaw(m);
      // after move, king must not be in check
      const k = test.findKing(p.color);
      if (k && !test.isAttacked(k.r, k.c, p.color === 'w' ? 'b' : 'w')) {
        result.push(m);
      }
    }
    return result;
  }

  allLegalMoves() {
    const out = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = this.board[r][c];
      if (p && p.color === this.turn) out.push(...this.legalMoves(r, c));
    }
    return out;
  }

  _applyMoveRaw(move) {
    const { from, to, castle, enPassant } = move;
    const p = this.board[from.r][from.c];
    if (!p) return;

    // en passant capture
    if (enPassant) {
      const dir = p.color === 'w' ? -1 : 1;
      this.board[to.r - dir][to.c] = null;
    }

    // move piece
    this.board[to.r][to.c] = p;
    this.board[from.r][from.c] = null;

    // castling rook
    if (castle === 'K') {
      const row = from.r;
      this.board[row][5] = this.board[row][7];
      this.board[row][7] = null;
    } else if (castle === 'Q') {
      const row = from.r;
      this.board[row][3] = this.board[row][0];
      this.board[row][0] = null;
    }

    // promotion (always to queen by default for engine; UI handles choice)
    if (p.type === 'p' && (to.r === 0 || to.r === 7)) {
      p.type = move.promotion || 'q';
    }
  }

  move(move) {
    const p = this.board[move.from.r][move.from.c];
    if (!p) return null;
    if (p.color !== this.turn) return null;

    const legal = this.legalMoves(move.from.r, move.from.c);
    const found = legal.find(m => m.to.r === move.to.r && m.to.c === move.to.c &&
      (!m.castle || m.castle === move.castle));
    if (!found) return null;

    const isCapture = !!this.board[move.to.r][move.to.c] || found.enPassant;
    const pieceBefore = p.type;
    const epBefore = this.ep;
    const castBefore = { ...this.castling };

    this._applyMoveRaw(found);

    // update castling rights
    if (pieceBefore === 'k') {
      if (p.color === 'w') { this.castling.wK = false; this.castling.wQ = false; }
      else { this.castling.bK = false; this.castling.bQ = false; }
    }
    if (pieceBefore === 'r') {
      if (p.color === 'w' && move.from.r === 7 && move.from.c === 0) this.castling.wQ = false;
      if (p.color === 'w' && move.from.r === 7 && move.from.c === 7) this.castling.wK = false;
      if (p.color === 'b' && move.from.r === 0 && move.from.c === 0) this.castling.bQ = false;
      if (p.color === 'b' && move.from.r === 0 && move.from.c === 7) this.castling.bK = false;
    }
    // captured rook on its starting square
    if (move.to.r === 7 && move.to.c === 0) this.castling.wQ = false;
    if (move.to.r === 7 && move.to.c === 7) this.castling.wK = false;
    if (move.to.r === 0 && move.to.c === 0) this.castling.bQ = false;
    if (move.to.r === 0 && move.to.c === 7) this.castling.bK = false;

    // en passant target
    if (found.double) {
      const midRow = (move.from.r + move.to.r) / 2;
      this.ep = this.posToAlg(midRow, move.from.c);
    } else {
      this.ep = null;
    }

    // halfmove clock
    if (pieceBefore === 'p' || isCapture) this.halfmove = 0;
    else this.halfmove++;

    // fullmove
    if (this.turn === 'b') this.fullmove++;

    // flip turn
    this.turn = this.turn === 'w' ? 'b' : 'w';

    // count position
    this._countPosition();

    // record
    const rec = {
      from: move.from, to: move.to,
      piece: pieceBefore, capture: isCapture,
      promotion: found.promotion, castle: found.castle,
      san: null
    };
    this.history.push(rec);
    rec.san = this._san(move, pieceBefore, isCapture, found, epBefore);
    return { ...found, piece: pieceBefore, capture: isCapture, san: rec.san };
  }

  _san(move, piece, isCapture, found, epBefore) {
    let san = '';
    if (found.castle === 'K') san = 'O-O';
    else if (found.castle === 'Q') san = 'O-O-O';
    else {
      if (piece !== 'p') san += piece.toUpperCase();
      // disambiguation
      if (piece !== 'p') {
        const others = this.allLegalMoves().filter(m =>
          m.to.r === move.to.r && m.to.c === move.to.c &&
          !(m.from.r === move.from.r && m.from.c === move.from.c) &&
          this.board[m.from.r][m.from.c]?.type === piece
        );
        if (others.length) {
          const sameFile = others.some(m => m.from.c === move.from.c);
          const sameRank = others.some(m => m.from.r === move.from.r);
          if (!sameFile) san += String.fromCharCode(97 + move.from.c);
          else if (!sameRank) san += (8 - move.from.r);
          else san += this.posToAlg(move.from.r, move.from.c);
        }
      } else if (isCapture) {
        san += String.fromCharCode(97 + move.from.c);
      }
      if (isCapture) san += 'x';
      san += this.posToAlg(move.to.r, move.to.c);
      if (found.promotion) san += '=' + found.promotion.toUpperCase();
    }
    // append check/mate marker
    const clone = this.clone();
    if (clone.inCheck()) {
      san += clone.allLegalMoves().length === 0 ? '#' : '+';
    }
    return san;
  }

  isCheckmate() {
    return this.inCheck() && this.allLegalMoves().length === 0;
  }
  isStalemate() {
    return !this.inCheck() && this.allLegalMoves().length === 0;
  }
  isThreefold() {
    return Object.values(this.positionCounts).some(n => n >= 3);
  }
  isFiftyMove() { return this.halfmove >= 100; }
  isInsufficientMaterial() {
    const pieces = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = this.board[r][c];
      if (p && p.type !== 'k') pieces.push(p);
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].type === 'b' || pieces[0].type === 'n')) return true;
    return false;
  }

  isDraw() {
    return this.isStalemate() || this.isThreefold() ||
           this.isFiftyMove() || this.isInsufficientMaterial();
  }

  isGameOver() {
    return this.isCheckmate() || this.isDraw();
  }

  result() {
    if (this.isCheckmate()) return this.turn === 'w' ? 'b' : 'w';
    if (this.isDraw()) return 'draw';
    return null;
  }

  perft(depth) {
    if (depth === 0) return 1;
    let n = 0;
    for (const m of this.allLegalMoves()) {
      const c = this.clone();
      c.move(m);
      n += c.perft(depth - 1);
    }
    return n;
  }

  // Simple PGN export
  toPGN() {
    let out = '';
    let moveNum = 1;
    const hist = this.history;
    for (let i = 0; i < hist.length; i += 2) {
      out += moveNum + '. ';
      out += hist[i].san;
      if (hist[i + 1]) out += ' ' + hist[i + 1].san;
      out += ' ';
      moveNum++;
    }
    return out.trim();
  }

  // Simple evaluation for bot fallback
  evaluate() {
    const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
    let score = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = this.board[r][c];
      if (!p) continue;
      const v = VALUES[p.type] || 0;
      score += p.color === 'w' ? v : -v;
      // small center bonus
      if (r >= 2 && r <= 5 && c >= 2 && c <= 5) score += p.color === 'w' ? 5 : -5;
    }
    return this.turn === 'w' ? score : -score;
  }
}

window.ChessEngine = ChessEngine;