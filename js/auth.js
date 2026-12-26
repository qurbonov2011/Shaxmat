/* ============================================================
   ROYAL CHESS — Auth (mock, backend-ready)
   ============================================================ */
const RoyalAuth = (() => {
  function current() {
    const s = RoyalDB.session.get();
    if (!s) return null;
    const u = RoyalDB.users.find(s.userId);
    if (!u || u.blocked) { RoyalDB.session.clear(); return null; }
    return u;
  }

  function login(username, password) {
    const u = RoyalDB.users.verify(username, password);
    if (!u) throw new Error('Login yoki parol xato');
    RoyalDB.session.set({ userId: u.id, ts: Date.now() });
    return u;
  }

  function register({ username, email, password }) {
    if (!username || username.length < 3) throw new Error('Username kamida 3 belgi');
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Email noto‘g‘ri');
    if (!password || password.length < 4) throw new Error('Parol kamida 4 belgi');
    const u = RoyalDB.users.create({ username, email, password, role: 'user' });
    RoyalDB.session.set({ userId: u.id, ts: Date.now() });
    return u;
  }

  function logout() { RoyalDB.session.clear(); }

  function requireAuth(redirect = 'login.html') {
    const u = current();
    if (!u) { location.href = redirect; return null; }
    return u;
  }

  function updateNavbar() {
    const u = current();
    const loginBtn = document.getElementById('loginBtn');
    const regBtn = document.getElementById('registerBtn');
    if (!loginBtn || !regBtn) return;
    if (u) {
      loginBtn.textContent = u.username;
      loginBtn.href = 'pages/profile.html';
      regBtn.textContent = 'Chiqish';
      regBtn.href = '#';
      regBtn.onclick = (e) => { e.preventDefault(); logout(); location.href = 'index.html'; };
    }
  }

  return { current, login, register, logout, requireAuth, updateNavbar };
})();