/* ==========================================================================
   LabPulse — demo auth (localStorage). Prototype only, not real security.
   ========================================================================== */

(function () {
  "use strict";

  const SESSION_KEY = "lp_session_v1";
  const ACCOUNTS_KEY = "lp_accounts_v1";

  const DEMO = {
    name: "Александр Носов",
    email: "admin@lab.local",
    password: "labpulse",
    role: "Администратор",
    initials: "АН",
  };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* Some browsers (Safari, private mode, file:// policies) block localStorage.
     Without this check the session gate would bounce between login and app. */
  let storageCache = null;
  function storageWorks() {
    if (storageCache !== null) return storageCache;
    try {
      const probe = "__lp_probe__";
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      storageCache = true;
    } catch (e) {
      storageCache = false;
    }
    return storageCache;
  }

  function isDemoMode() {
    return /(\?|&)demo=1/.test(location.search);
  }

  function redirectTarget() {
    return storageWorks() ? "index.html" : "index.html?demo=1";
  }

  function accounts() {
    let list = read(ACCOUNTS_KEY, null);
    if (!list) {
      list = [Object.assign({ createdAt: new Date().toISOString() }, DEMO)];
      write(ACCOUNTS_KEY, list);
    }
    return list;
  }

  function initials(name) {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "??";
    return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function current() {
    const s = read(SESSION_KEY, null);
    if (!s || !s.email) return null;
    return s;
  }

  function save(account) {
    const s = {
      name: account.name,
      email: account.email,
      role: account.role || "Наблюдатель",
      initials: account.initials || initials(account.name),
      at: new Date().toISOString(),
    };
    write(SESSION_KEY, s);
    return s;
  }

  function login(email, password, remember) {
    const acc = accounts().find(
      (a) => a.email.toLowerCase() === String(email).trim().toLowerCase()
    );
    if (!acc) return { ok: false, field: "email", message: "Аккаунт с таким e-mail не найден" };
    if (acc.password !== password)
      return { ok: false, field: "password", message: "Неверный пароль. Проверьте раскладку" };
    write(SESSION_KEY, { expires: remember ? "30d" : "session" });
    return { ok: true, session: save(acc) };
  }

  function register(data) {
    const list = accounts();
    const email = String(data.email).trim().toLowerCase();
    if (list.some((a) => a.email.toLowerCase() === email)) {
      return { ok: false, field: "email", message: "Этот e-mail уже зарегистрирован" };
    }
    const acc = {
      name: data.name.trim(),
      email: email,
      password: data.password,
      role: data.role || "Наблюдатель",
      initials: initials(data.name),
      createdAt: new Date().toISOString(),
    };
    list.push(acc);
    write(ACCOUNTS_KEY, list);
    return { ok: true, session: save(acc) };
  }

  function logout() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    location.replace("login.html");
  }

  function guard() {
    // Прототип открыт для всех: панель доступна по прямой ссылке без входа.
    // Логин остаётся демонстрационным сценарием. Для бэкенда верните проверку:
    //   if (!storageWorks() || current()) return true;
    //   location.replace("login.html"); return false;
    return true;
  }

  function strength(pw) {
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[A-ZА-ЯЁ]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-zА-Яа-я0-9]/.test(pw)) score++;
    return Math.min(4, score);
  }

  window.LP = window.LP || {};
  window.LP.Auth = {
    DEMO,
    accounts,
    current,
    login,
    register,
    logout,
    guard,
    save,
    strength,
    initials,
    storageWorks,
    isDemoMode,
    redirectTarget,
  };
})();
