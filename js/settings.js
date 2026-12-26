/* ============================================================
   ROYAL CHESS — Settings & i18n
   ============================================================ */
const RoyalSettings = (() => {
  const I18N = {
    uz: {
      nav_home: 'Bosh sahifa', nav_play: 'O‘yin', nav_bot: 'Bot',
      nav_history: 'Tarix', nav_profile: 'Profil',
      nav_settings: 'Sozlamalar', nav_login: 'Kirish', nav_register: 'Ro‘yxatdan o‘tish',
      hero_badge: '♛ Premium shaxmat platformasi',
      hero_title: 'SHAXMAT — BU AQL VA STRATEGIYA JANGI',
      hero_sub: 'Kuchli shaxmat boti, qulay o‘yin muhiti, professional tahlil va cheksiz o‘yin zavqi — barchasi bitta platformada.',
      hero_start: 'O‘yinni boshlash', hero_bot: 'Bot bilan o‘ynash',
      hero_local: 'Ikki kishilik o‘yin',
      stat_games: 'O‘yinlar', stat_users: 'O‘yinchilar', stat_moves: 'Yurishlar',
      features_title: 'Nima uchun ROYAL CHESS?',
      f1_t: 'Qulay shaxmat taxtasi', f1_d: 'Aniq ko‘rinadigan taxta va donalar bilan qulay o‘yin tajribasi.',
      f2_t: 'Kuchli Bot', f2_d: 'Stockfish asosidagi 3 darajali bot — Oson, O‘rtacha, Qiyin.',
      f4_t: 'Tahlil', f4_d: 'PGN eksport, FEN, yurishlar tarixi va batafsil statistika.',
      footer_tag: 'Aql va strategiya'
    },
    ru: {
      nav_home: 'Главная', nav_play: 'Игра', nav_bot: 'Бот',
      nav_history: 'История', nav_profile: 'Профиль',
      nav_settings: 'Настройки', nav_login: 'Войти', nav_register: 'Регистрация',
      hero_badge: '♛ Премиум шахматная платформа',
      hero_title: 'ШАХМАТЫ — ЭТО ИГРА УМА И СТРАТЕГИИ',
      hero_sub: 'Мощный шахматный бот, удобная игровая среда, профессиональный анализ и удовольствие от игры — всё на одной платформе.',
      hero_start: 'Начать игру', hero_bot: 'Играть с ботом',
      hero_local: 'Игра на двоих',
      stat_games: 'Игры', stat_users: 'Игроки', stat_moves: 'Ходы',
      features_title: 'Почему ROYAL CHESS?',
      f1_t: 'Удобная шахматная доска', f1_d: 'Комфортная игра с хорошо различимыми клетками и фигурами.',
      f2_t: 'Мощный бот', f2_d: 'Бот на базе Stockfish с 3 уровнями — Легкий, Средний, Сложный.',
      f4_t: 'Анализ', f4_d: 'Экспорт PGN, FEN, история ходов и подробная статистика.',
      footer_tag: 'Ум и стратегия'
    },
    en: {
      nav_home: 'Home', nav_play: 'Play', nav_bot: 'Bot',
      nav_history: 'History', nav_profile: 'Profile',
      nav_settings: 'Settings', nav_login: 'Login', nav_register: 'Register',
      hero_badge: '♛ Premium Chess Platform',
      hero_title: 'CHESS — A BATTLE OF MIND AND STRATEGY',
      hero_sub: 'A powerful chess bot, a comfortable playing space, professional analysis, and endless chess enjoyment — all in one place.',
      hero_start: 'Start Game', hero_bot: 'Play vs Bot',
      hero_local: 'Two Player Game',
      stat_games: 'Games', stat_users: 'Players', stat_moves: 'Moves',
      features_title: 'Why ROYAL CHESS?',
      f1_t: 'Comfortable chessboard', f1_d: 'A clear, comfortable board and pieces for an enjoyable game.',
      f2_t: 'Powerful Bot', f2_d: 'Stockfish-based bot with 3 levels — Easy, Medium, Hard.',
      f4_t: 'Analysis', f4_d: 'PGN export, FEN, move history and detailed statistics.',
      footer_tag: 'Mind and strategy'
    }
  };

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const s = RoyalDB.settings.get(); s.theme = theme; RoyalDB.settings.set(s);
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = theme === 'dark' ? '🌙' : '☀️';
  }

  function applyLanguage(lang) {
    const dict = I18N[lang] || I18N.uz;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    const s = RoyalDB.settings.get(); s.language = lang; RoyalDB.settings.set(s);
    document.documentElement.setAttribute('lang', lang);
  }

  function init() {
    const s = RoyalDB.settings.get();
    applyTheme(s.theme || 'dark');
    applyLanguage(s.language || 'uz');
    const btn = document.getElementById('themeToggle');
    if (btn) {
      btn.onclick = () => {
        const cur = RoyalDB.settings.get().theme;
        applyTheme(cur === 'dark' ? 'light' : 'dark');
      };
    }
  }

  return { I18N, applyTheme, applyLanguage, init };
})();