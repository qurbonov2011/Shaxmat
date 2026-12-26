/* ============================================================
   ROYAL CHESS — App bootstrap (home page)
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  // Loader
  setTimeout(() => document.getElementById('loader')?.classList.add('hidden'), 700);

  RoyalSettings.init();
  RoyalAuth.updateNavbar();

  // Hamburger
  const ham = document.getElementById('hamburger');
  const links = document.getElementById('navLinks');
  ham?.addEventListener('click', () => links.classList.toggle('open'));

  // Stats
  const users = RoyalDB.users.all();
  const games = RoyalDB.games.all();
  const moves = games.reduce((s, g) => s + (g.moves?.length || 0), 0);
  setText('statUsers', users.length);
  setText('statGames', games.length);
  setText('statMoves', moves);

  // Toast helper globally
  window.showToast = (msg, type = '') => {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show ' + type;
    clearTimeout(t._tid);
    t._tid = setTimeout(() => t.classList.remove('show'), 3000);
  };

});

function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }