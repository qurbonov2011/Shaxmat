/* ============================================================
   ROYAL CHESS — Admin Panel
   Note: real backend must enforce role checks server-side.
   This frontend gate is a UX convenience.
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  RoyalSettings.init();

  const gate = document.getElementById('adminGate');
  const panel = document.getElementById('adminPanel');
  const u = RoyalAuth.current();

  if (u && u.role === 'admin') {
    showPanel();
  } else {
    gate.style.display = 'grid';
    panel.style.display = 'none';
  }

  document.getElementById('adminLoginForm').onsubmit = (e) => {
    e.preventDefault();
    try {
      const user = RoyalAuth.login(
        document.getElementById('admUser').value.trim(),
        document.getElementById('admPass').value
      );
      if (user.role !== 'admin') throw new Error('Siz admin emassiz');
      showPanel();
      window.showToast('Admin panelga xush kelibsiz', 'success');
    } catch (err) {
      window.showToast(err.message, 'error');
    }
  };

  document.getElementById('adminLogout').onclick = () => {
    RoyalAuth.logout();
    location.href = '../index.html';
  };

  function showPanel() {
    gate.style.display = 'none';
    panel.style.display = 'grid';
    initPanel();
  }

  function initPanel() {
    // nav
    document.querySelectorAll('.admin-nav-btn[data-panel]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.admin-nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.panel;
        document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
        document.querySelector(`.admin-panel[data-panel="${target}"]`)?.classList.add('active');
        const titles = {
          dashboard: 'Dashboard', users: 'Foydalanuvchilar', games: 'O‘yinlar',
          bot: 'Bot sozlamalari', site: 'Sayt sozlamalari', messages: 'Xabarlar'
        };
        document.getElementById('adminTitle').textContent = titles[target] || target;
        if (target === 'users') renderUsers();
        if (target === 'games') renderGames();
        if (target === 'bot') loadBotConfig();
        if (target === 'site') loadSiteConfig();
        if (target === 'messages') renderMessages();
      };
    });

    // mobile sidebar
    const ham = document.getElementById('adminHam');
    const sidebar = document.getElementById('adminSidebar');
    if (ham && sidebar) {
      ham.style.display = window.innerWidth <= 768 ? 'block' : 'none';
      ham.onclick = () => sidebar.classList.toggle('open');
    }

    renderDashboard();
    renderUsers();
    renderGames();
    loadBotConfig();
    loadSiteConfig();
    renderMessages();

    document.getElementById('refreshUsers').onclick = renderUsers;
    document.getElementById('saveBot').onclick = () => {
      RoyalDB.botConfig.set({
        easyDepth: parseInt(document.getElementById('botEasy').value) || 1,
        mediumDepth: parseInt(document.getElementById('botMedium').value) || 3,
        hardDepth: parseInt(document.getElementById('botHard').value) || 6,
        enabled: document.getElementById('botEnabled').checked
      });
      window.showToast('Bot sozlamalari saqlandi', 'success');
    };
    document.getElementById('saveSite').onclick = () => {
      RoyalDB.siteConfig.set({
        siteName: document.getElementById('siteName').value,
        announcement: document.getElementById('siteAnnouncement').value,
        maintenance: document.getElementById('maintenance').checked
      });
      window.showToast('Sayt sozlamalari saqlandi', 'success');
    };
    document.getElementById('sendMessage').onclick = () => {
      const text = document.getElementById('newMessage').value.trim();
      if (!text) return;
      RoyalDB.messages.add({ text, author: RoyalAuth.current()?.username || 'admin' });
      document.getElementById('newMessage').value = '';
      renderMessages();
      window.showToast('Xabar yuborildi', 'success');
    };
  }

  function renderDashboard() {
    const users = RoyalDB.users.all();
    const games = RoyalDB.games.all();
    const wins = games.filter(g => g.result !== 'draw').length;
    const draws = games.filter(g => g.result === 'draw').length;
    const active = users.filter(u => {
      const ug = RoyalDB.games.byUser(u.id);
      return ug.length > 0;
    }).length;

    document.getElementById('dUsers').textContent = users.length;
    document.getElementById('dGames').textContent = games.length;
    document.getElementById('dWins').textContent = wins;
    document.getElementById('dDraws').textContent = draws;
    document.getElementById('dActive').textContent = active;

    const tbody = document.querySelector('#recentGamesTable tbody');
    tbody.innerHTML = games.slice(0, 10).map(g => `
      <tr>
        <td>${new Date(g.date).toLocaleDateString()}</td>
        <td>${g.mode === 'bot' ? '🤖 ' + g.botLevel : '👥 Ikki kishi'}</td>
        <td style="color:${g.result==='draw'?'var(--gold)':g.result==='w'?'var(--green)':'var(--red)'}">
          ${g.result === 'draw' ? 'Durang' : g.result === 'w' ? 'Oq' : 'Qora'}
        </td>
        <td>${(g.moves || []).length}</td>
      </tr>
    `).join('') || '<tr><td colspan="4" style="color:var(--text-dim)">Hali o‘yinlar yo‘q</td></tr>';
  }

  function renderUsers() {
    const users = RoyalDB.users.all();
    const tbody = document.querySelector('#usersTable tbody');
    tbody.innerHTML = users.map(u => `
      <tr>
        <td>${u.avatar} ${u.username}</td>
        <td>${u.email}</td>
        <td>${u.role === 'admin' ? '<span class="status-badge admin">ADMIN</span>' : 'USER'}</td>
        <td>${u.blocked
          ? '<span class="status-badge blocked">BLOCKED</span>'
          : '<span class="status-badge active">ACTIVE</span>'}</td>
        <td>${u.stats?.games || 0}</td>
        <td>
          <button class="btn btn-outline" onclick="toggleBlock('${u.id}')">${u.blocked ? 'Unblock' : 'Block'}</button>
          ${u.role !== 'admin' ? `<button class="btn btn-danger" onclick="deleteUser('${u.id}')">Delete</button>` : ''}
        </td>
      </tr>
    `).join('');

    window.toggleBlock = (id) => {
      const user = RoyalDB.users.find(id);
      if (!user || user.role === 'admin') { window.showToast('Adminni bloklab bo‘lmaydi', 'error'); return; }
      RoyalDB.users.update(id, { blocked: !user.blocked });
      renderUsers();
      window.showToast(user.blocked ? 'Bloklandi' : 'Blokdan chiqarildi', 'success');
    };
    window.deleteUser = (id) => {
      if (!confirm('Bu foydalanuvchini o‘chirasizmi?')) return;
      const list = RoyalDB.users.all().filter(u => u.id !== id);
      localStorage.setItem('rc_users', JSON.stringify(list));
      renderUsers();
      window.showToast('Foydalanuvchi o‘chirildi', 'success');
    };
  }

  function renderGames() {
    const games = RoyalDB.games.all();
    const tbody = document.querySelector('#gamesTable tbody');
    tbody.innerHTML = games.map((g, i) => `
      <tr>
        <td>#${games.length - i}</td>
        <td>${g.mode === 'bot' ? '🤖 ' + g.botLevel : '👥 Ikki kishi'}</td>
        <td style="color:${g.result==='draw'?'var(--gold)':g.result==='w'?'var(--green)':'var(--red)'}">
          ${g.result === 'draw' ? 'Durang' : g.result === 'w' ? 'OQ' : 'QORA'}
        </td>
        <td>${(g.moves || []).length}</td>
        <td>${new Date(g.date).toLocaleString()}</td>
      </tr>
    `).join('') || '<tr><td colspan="5" style="color:var(--text-dim)">Hali o‘yinlar yo‘q</td></tr>';
  }

  function loadBotConfig() {
    const c = RoyalDB.botConfig.get();
    document.getElementById('botEasy').value = c.easyDepth;
    document.getElementById('botMedium').value = c.mediumDepth;
    document.getElementById('botHard').value = c.hardDepth;
    document.getElementById('botEnabled').checked = c.enabled;
  }

  function loadSiteConfig() {
    const c = RoyalDB.siteConfig.get();
    document.getElementById('siteName').value = c.siteName;
    document.getElementById('siteAnnouncement').value = c.announcement;
    document.getElementById('maintenance').checked = c.maintenance;
  }

  function renderMessages() {
    const msgs = RoyalDB.messages.all();
    document.getElementById('messagesList').innerHTML = msgs.map(m => `
      <div class="card" style="margin-bottom:10px">
        <div style="font-size:12px;color:var(--text-dim)">
          ${m.author} — ${new Date(m.ts).toLocaleString()}
        </div>
        <div style="margin-top:6px">${m.text}</div>
      </div>
    `).join('') || '<p style="color:var(--text-dim)">Xabarlar yo‘q</p>';
  }
});

window.showToast = (msg, type = '') => {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg; t.className = 'toast show ' + type;
  clearTimeout(t._tid);
  t._tid = setTimeout(() => t.classList.remove('show'), 2800);
};