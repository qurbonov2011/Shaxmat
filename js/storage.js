/* ============================================================
   ROYAL CHESS — Storage / Mock API Layer
   Mirrors a REST API. Replace methods with fetch() to go live.
   ============================================================ */
const RoyalDB = (() => {
  const KEYS = {
    users: 'rc_users',
    session: 'rc_session',
    games: 'rc_games',
    settings: 'rc_settings',
    messages: 'rc_messages',
    botConfig: 'rc_bot_config',
    siteConfig: 'rc_site_config'
  };

  const read = (k, def) => {
    try { return JSON.parse(localStorage.getItem(k)) ?? def; }
    catch { return def; }
  };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  // Seed default admin
  function seed() {
    let users = read(KEYS.users, []);
    if (!users.find(u => u.username === 'admin')) {
      users.push({
        id: 'admin-1',
        username: 'admin',
        email: 'admin@royalchess.com',
        password: hash('admin123'),
        role: 'admin',
        blocked: false,
        createdAt: Date.now(),
        stats: { games: 0, wins: 0, losses: 0, draws: 0 },
        avatar: '♛',
        favoritePiece: 'classic'
      });
      write(KEYS.users, users);
    }
    if (!read(KEYS.botConfig, null)) {
      write(KEYS.botConfig, { easyDepth: 1, mediumDepth: 3, hardDepth: 6, enabled: true });
    }
    if (!read(KEYS.siteConfig, null)) {
      write(KEYS.siteConfig, { siteName: 'ROYAL CHESS', maintenance: false, announcement: '' });
    }
  }

  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return 'h' + Math.abs(h).toString(36);
  }

  seed();

  // ---- USERS ----
  const users = {
    all: () => read(KEYS.users, []),
    find: (id) => read(KEYS.users, []).find(u => u.id === id),
    findByUsername: (un) => read(KEYS.users, []).find(u => u.username.toLowerCase() === un.toLowerCase()),
    create({ username, email, password, role = 'user' }) {
      const list = read(KEYS.users, []);
      if (list.find(u => u.username.toLowerCase() === username.toLowerCase()))
        throw new Error('Bu username allaqachon mavjud');
      if (list.find(u => u.email.toLowerCase() === email.toLowerCase()))
        throw new Error('Bu email allaqachon ro‘yxatdan o‘tgan');
      const user = {
        id: 'u-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        username, email,
        password: hash(password),
        role, blocked: false,
        createdAt: Date.now(),
        stats: { games: 0, wins: 0, losses: 0, draws: 0 },
        avatar: '♟',
        favoritePiece: 'classic'
      };
      list.push(user); write(KEYS.users, list);
      return user;
    },
    update(id, patch) {
      const list = read(KEYS.users, []);
      const i = list.findIndex(u => u.id === id);
      if (i === -1) return null;
      list[i] = { ...list[i], ...patch };
      write(KEYS.users, list);
      return list[i];
    },
    verify(username, password) {
      const u = users.findByUsername(username);
      if (!u) return null;
      if (u.password !== hash(password)) return null;
      if (u.blocked) throw new Error('Hisobingiz bloklangan');
      return u;
    },
    recordResult(userId, result) {
      if (!userId) return;
      const list = read(KEYS.users, []);
      const u = list.find(x => x.id === userId);
      if (!u) return;
      u.stats.games++;
      if (result === 'win') u.stats.wins++;
      else if (result === 'loss') u.stats.losses++;
      else u.stats.draws++;
      write(KEYS.users, list);
    }
  };

  // ---- GAMES ----
  const games = {
    all: () => read(KEYS.games, []),
    save(game) {
      const list = read(KEYS.games, []);
      game.id = game.id || 'g-' + Date.now();
      list.unshift(game);
      if (list.length > 500) list.length = 500;
      write(KEYS.games, list);
      return game;
    },
    byUser(userId) { return read(KEYS.games, []).filter(g => g.userId === userId); },
    clear() { write(KEYS.games, []); }
  };

  // ---- SESSION ----
  const session = {
    get: () => read(KEYS.session, null),
    set: (s) => write(KEYS.session, s),
    clear: () => localStorage.removeItem(KEYS.session)
  };

  // ---- SETTINGS ----
  const settings = {
    get: () => read(KEYS.settings, {
      theme: 'dark', boardTheme: 'classic',
      pieceSet: 'classic', sound: true, animations: true,
      showLegal: true, language: 'uz', autoBestMove: false
    }),
    set: (s) => write(KEYS.settings, s)
  };

  // ---- MESSAGES ----
  const messages = {
    all: () => read(KEYS.messages, []),
    add(m) {
      const list = read(KEYS.messages, []);
      list.unshift({ id: 'm-' + Date.now(), ...m, ts: Date.now() });
      write(KEYS.messages, list);
    }
  };

  // ---- BOT CONFIG ----
  const botConfig = {
    get: () => read(KEYS.botConfig, { easyDepth: 1, mediumDepth: 3, hardDepth: 6, enabled: true }),
    set: (c) => write(KEYS.botConfig, c)
  };

  // ---- SITE CONFIG ----
  const siteConfig = {
    get: () => read(KEYS.siteConfig, { siteName: 'ROYAL CHESS', maintenance: false, announcement: '' }),
    set: (c) => write(KEYS.siteConfig, c)
  };

  return { users, games, session, settings, messages, botConfig, siteConfig, hash };
})();