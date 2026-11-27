/* ==========================================================================
   LabPulse — app shell, router, overlays, live loop
   ========================================================================== */

(function () {
  "use strict";

  const icon = LP.icon;
  const U = LP.util;

  if (!LP.Auth.guard()) return;

  const session = LP.Auth.current() || LP.LAB.session;
  const user = {
    name: session.name || LP.LAB.session.name,
    role: session.role || LP.LAB.session.role,
    initials: session.initials || LP.LAB.session.initials,
  };

  const NAV = [
    {
      group: "Мониторинг",
      items: [
        { id: "overview", label: "Обзор", icon: "overview", href: "#/overview" },
        { id: "devices", label: "Оборудование", icon: "monitor", href: "#/devices", badge: () => LP.DEVICES.length },
        {
          id: "events",
          label: "События",
          icon: "activity",
          href: "#/events",
          badge: () => LP.EVENTS.filter((e) => e.status === "open").length,
          tone: "warn",
        },
        { id: "reports", label: "Отчёты", icon: "file", href: "#/reports" },
      ],
    },
    {
      group: "Управление",
      items: [
        { id: "settings", label: "Настройки", icon: "settings", href: "#/settings" },
        { id: "users", label: "Пользователи", icon: "users", href: "#/settings/users" },
        { id: "roles", label: "Роли и права", icon: "shield", href: "#/settings/roles" },
        { id: "audit", label: "Аудит", icon: "list", href: "#/settings/audit" },
      ],
    },
  ];

  const ROUTES = [
    { re: /^\/?overview$/, view: "overview", nav: "overview", crumbs: ["Мониторинг", "Обзор"] },
    { re: /^\/?devices$/, view: "devices", nav: "devices", crumbs: ["Мониторинг", "Оборудование"] },
    {
      re: /^\/?devices\/([^/]+)$/,
      view: "device",
      nav: "devices",
      crumbs: ["Оборудование", "Карточка"],
      param: 1,
    },
    { re: /^\/?events$/, view: "events", nav: "events", crumbs: ["Мониторинг", "События"] },
    { re: /^\/?reports$/, view: "reports", nav: "reports", crumbs: ["Мониторинг", "Отчёты"] },
    { re: /^\/?settings$/, view: "settings", nav: "settings", crumbs: ["Управление", "Настройки"], tab: "general" },
    { re: /^\/?settings\/users$/, view: "settings", nav: "users", crumbs: ["Управление", "Пользователи"], tab: "users" },
    { re: /^\/?settings\/roles$/, view: "settings", nav: "roles", crumbs: ["Управление", "Роли и права"], tab: "roles" },
    { re: /^\/?settings\/audit$/, view: "settings", nav: "audit", crumbs: ["Управление", "Аудит"], tab: "audit" },
  ];

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  /* ------------------------------------------------------------------ shell */
  const sidebarEl = $("#sidebar");
  const topbarEl = $("#topbar");
  const viewEl = $("#view");
  const toastsEl = $("#toasts");
  const layerEl = $("#layer");

  function navHtml() {
    return NAV.map((group) => {
      const items = group.items
        .map((it) => {
          const b = it.badge ? it.badge() : null;
          const badge =
            b != null && b !== 0
              ? `<span class="nav-badge ${it.tone || ""}">${b}</span>`
              : "";
          return `<a class="nav-item" href="${it.href}" data-nav="${it.id}" title="${it.label}">
            ${icon(it.icon)}
            <span class="nav-txt">${it.label}</span>
            ${badge}
          </a>`;
        })
        .join("");
      return `<div class="nav-label">${group.group}</div>${items}`;
    }).join("");
  }

  sidebarEl.innerHTML = `
    <div class="brand">
      <div class="brand-mark">${icon("pulse")}</div>
      <div class="brand-text">
        <span class="brand-name">LabPulse</span>
        <span class="brand-sub">Monitoring</span>
      </div>
    </div>
    <nav class="nav">${navHtml()}</nav>
    <div class="sidebar-foot">
      <div class="sb-user" id="sbUser" title="Профиль и выход">
        <span class="avatar">${user.initials}</span>
        <span class="sb-user-info">
          <span class="sb-user-name">${user.name}</span>
          <span class="sb-user-role">${user.role}</span>
        </span>
        ${icon("chevronDown", "sb-caret")}
      </div>
      <button class="collapse-btn" id="collapseBtn" type="button">
        ${icon("chevronsLeft")}<span>Свернуть меню</span>
      </button>
    </div>`;

  topbarEl.innerHTML = `
    <button class="icon-btn nav-toggle" id="navToggle" type="button" aria-label="Меню">${icon("list")}</button>
    <nav class="crumbs" id="crumbs"></nav>
    <div class="topbar-right">
      <div class="search pop-wrap" id="topSearch">
        ${icon("search")}
        <input type="text" id="globalSearch" placeholder="Поиск ПК, IP, события" autocomplete="off" />
        <kbd>Ctrl K</kbd>
        <div class="pop hide" id="searchPop" style="width:360px"></div>
      </div>
      <span class="live-pill" title="Данные обновляются каждые 2 секунды">
        <i class="pulse-dot"></i><span class="lbl">Live</span>
        <span class="mono" id="liveAge" style="opacity:.65;font-size:10.5px">2с</span>
      </span>
      <div class="pop-wrap">
        <button class="icon-btn" id="bellBtn" type="button" aria-label="Уведомления">
          ${icon("bell")}<span class="dot-badge"></span>
        </button>
        <div class="pop hide" id="bellPop">
          <div class="pop-head">Уведомления <a class="link" href="#/events">Все события ${icon("chevronRight")}</a></div>
          <div class="pop-body" id="bellBody"></div>
        </div>
      </div>
      <button class="avatar" id="userBtn" title="${user.name} · ${user.role}" type="button" style="border:0;cursor:pointer">${user.initials}</button>
    </div>`;

  /* Панель открыта для всех: если сессии нет, показываем чип «Демо» и вход */
  if (!LP.Auth.current()) {
    const entry = document.createElement("div");
    entry.className = "demo-entry";
    entry.innerHTML =
      '<span class="chip info" title="Открытый демо-доступ: смотреть можно без входа"><span class="dot"></span>Демо</span>' +
      '<a class="btn ghost sm" href="login.html">Войти</a>';
    const right = topbarEl.querySelector(".topbar-right");
    right.insertBefore(entry, right.firstChild);
  }

  /* ------------------------------------------------------------------- toast */
  function toast(o) {
    const t = document.createElement("div");
    t.className = "toast " + (o.type || "info");
    t.style.setProperty("--dur", (o.duration || 6000) + "ms");
    const ico = {
      bad: "wifiOff",
      warn: "alert",
      ok: "checkCircle",
      info: "info",
    }[o.type || "info"];
    t.innerHTML = `
      <span class="ti">${icon(ico)}</span>
      <div class="tc">
        <div class="tt">${o.title || ""}</div>
        ${o.text ? `<div class="td">${o.text}</div>` : ""}
      </div>
      <button class="tx" type="button" aria-label="Закрыть">${icon("x")}</button>`;
    toastsEl.appendChild(t);
    const kill = () => {
      if (!t.isConnected) return;
      t.classList.add("out");
      setTimeout(() => t.remove(), 240);
    };
    t.querySelector(".tx").addEventListener("click", kill);
    const timer = setTimeout(kill, o.duration || 6000);
    t.addEventListener("click", (e) => {
      if (e.target.closest(".tx")) return;
      if (o.href) {
        clearTimeout(timer);
        kill();
        location.hash = o.href;
      }
    });
    return t;
  }

  /* ------------------------------------------------------------------ drawer */
  let drawerOpen = null;
  function closeDrawer() {
    if (!drawerOpen) return;
    const { overlay, drawer } = drawerOpen;
    drawer.remove();
    overlay.remove();
    drawerOpen = null;
    document.body.style.overflow = "";
  }
  function drawer(o) {
    closeDrawer();
    const overlay = document.createElement("div");
    overlay.className = "overlay";
    const drawer = document.createElement("aside");
    drawer.className = "drawer";
    drawer.style.width = (o.width || 440) + "px";
    drawer.innerHTML = `
      <div class="drawer-head">
        <div style="min-width:0;flex:1">
          <div class="row" style="gap:8px">${o.title || ""}</div>
          ${o.sub ? `<div style="font-size:12px;color:var(--txt-3);margin-top:4px">${o.sub}</div>` : ""}
        </div>
        <button class="icon-btn" type="button" data-close aria-label="Закрыть">${icon("x")}</button>
      </div>
      <div class="drawer-body">${o.body || ""}</div>
      ${o.foot ? `<div class="drawer-foot">${o.foot}</div>` : ""}`;
    layerEl.appendChild(overlay);
    layerEl.appendChild(drawer);
    overlay.addEventListener("click", closeDrawer);
    $$("[data-close]", drawer).forEach((b) => b.addEventListener("click", closeDrawer));
    document.body.style.overflow = "hidden";
    drawerOpen = { overlay, drawer };
    return drawer;
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDrawer();
      $$(".pop").forEach((p) => p.classList.add("hide"));
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      const s = $("#globalSearch");
      if (s) s.focus();
    }
  });

  /* ------------------------------------------------------------------- popovers */
  function bindPop(btn, pop) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isHidden = pop.classList.contains("hide");
      $$(".pop").forEach((p) => p.classList.add("hide"));
      pop.classList.toggle("hide", !isHidden);
    });
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".pop-wrap")) $$(".pop").forEach((p) => p.classList.add("hide"));
  });

  function renderBell() {
    const open = LP.EVENTS.filter((e) => e.status === "open");
    const rows = open
      .slice(0, 5)
      .map((e) => {
        const m = LP.TYPE_META[e.type];
        return `<div class="pop-item" data-goto="#/devices/${e.dev}">
          <span class="pi-icon ${m.chip === "bad" ? "bad" : m.chip === "warn" ? "warn" : "ok"}">${icon(m.icon)}</span>
          <span class="pi-txt"><b>${e.dev}</b> — ${e.title}
            <span class="pi-time">${U.ago(e.opened)} · ${e.room}</span>
          </span>
        </div>`;
      })
      .join("");
    $("#bellBody").innerHTML =
      rows || `<div class="empty" style="padding:26px">Нет активных событий</div>`;
    $$("#bellBody .pop-item").forEach((n) => {
      n.addEventListener("click", () => {
        location.hash = n.dataset.goto.slice(1);
        $$(".pop").forEach((p) => p.classList.add("hide"));
      });
    });
  }

  /* -------------------------------------------------------------- global search */
  function renderSearch() {
    const pop = $("#searchPop");
    const q = $("#globalSearch").value.trim().toLowerCase();
    if (!q) {
      pop.classList.add("hide");
      return;
    }
    const devs = LP.DEVICES.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.ip.includes(q) ||
        d.room.toLowerCase().includes(q) ||
        (d.user || "").toLowerCase().includes(q)
    ).slice(0, 5);
    const evs = LP.EVENTS.filter(
      (e) => e.title.toLowerCase().includes(q) || e.dev.toLowerCase().includes(q)
    ).slice(0, 3);
    pop.innerHTML =
      (devs.length
        ? `<div class="pop-head" style="padding:9px 12px">Устройства</div>` +
          devs
            .map(
              (d) => `<div class="pop-item" data-goto="#/devices/${d.name}">
                <span class="pi-icon ok">${icon("monitor")}</span>
                <span class="pi-txt"><b>${d.name}</b><span class="pi-time">${d.ip} · ${d.room}</span></span>
              </div>`
            )
            .join("")
        : "") +
      (evs.length
        ? `<div class="pop-head" style="padding:9px 12px">События</div>` +
          evs
            .map(
              (e) => `<div class="pop-item" data-goto="#/events">
                <span class="pi-icon warn">${icon("activity")}</span>
                <span class="pi-txt">${e.title}<span class="pi-time">${e.dev} · ${U.ago(e.opened)}</span></span>
              </div>`
            )
            .join("")
        : "") ||
      `<div class="empty" style="padding:24px 16px">Ничего не найдено по «${q}»</div>`;
    pop.classList.remove("hide");
    $$("#searchPop .pop-item").forEach((n) =>
      n.addEventListener("click", () => {
        location.hash = n.dataset.goto.slice(1);
        pop.classList.add("hide");
        $("#globalSearch").value = "";
      })
    );
  }

  /* ------------------------------------------------------------------ router */
  let current = null;
  let cleanups = [];

  function onLeave(fn) {
    cleanups.push(fn);
  }

  function setCrumbs(crumbs) {
    $("#crumbs").innerHTML =
      `<a href="#/overview" class="parent">${LP.LAB.product}</a><span class="sep">/</span>` +
      crumbs
        .map((c, i) =>
          i === crumbs.length - 1
            ? `<span class="current">${c}</span>`
            : `<span class="parent">${c}</span><span class="sep">/</span>`
        )
        .join("");
  }

  function setActiveNav(id) {
    $$(".nav-item").forEach((n) => n.classList.toggle("active", n.dataset.nav === id));
  }

  function parseHash() {
    const raw = location.hash.replace(/^#/, "") || "/overview";
    for (const r of ROUTES) {
      const m = raw.match(r.re);
      if (m) {
        return {
          def: r,
          param: r.param ? decodeURIComponent(m[r.param]) : null,
          tab: r.tab || null,
        };
      }
    }
    return null;
  }

  function render() {
    const hit = parseHash();
    if (!hit) {
      location.replace("#/overview");
      return;
    }
    const view = LP.Views[hit.def.view];
    if (!view) {
      location.replace("#/overview");
      return;
    }
    cleanups.forEach((fn) => {
      try {
        fn();
      } catch (e) {}
    });
    cleanups = [];
    closeDrawer();
    $$(".pop").forEach((p) => p.classList.add("hide"));

    current = { def: hit.def, param: hit.param, tab: hit.tab, view };
    setActiveNav(hit.def.nav);
    setCrumbs(hit.def.crumbs);
    document.title = `${hit.def.crumbs[hit.def.crumbs.length - 1]} · ${LP.LAB.product}`;

    viewEl.innerHTML = view.render({ param: hit.param, tab: hit.tab });
    viewEl.scrollTop = 0;
    window.scrollTo(0, 0);
    if (view.mount) view.mount(viewEl, { param: hit.param, tab: hit.tab, onLeave });
    document.body.classList.remove("nav-open");
  }

  window.addEventListener("hashchange", render);

  /* -------------------------------------------------------------------- live */
  const prevStatus = new Map(LP.DEVICES.map((d) => [d.name, d.status]));
  let lastAlert = 0;
  let age = 0;

  function tick() {
    // snapshot for status-change notifications
    LP.liveTick();
    let changed = [];
    LP.DEVICES.forEach((d) => {
      const p = prevStatus.get(d.name);
      if (p && p !== d.status) changed.push({ d, from: p });
      prevStatus.set(d.name, d.status);
    });

    const now = Date.now();
    if (changed.length && now - lastAlert > 14000) {
      const c = changed.find((x) => x.d.status !== "online") || changed[0];
      const dev = c.d;
      if (dev.status === "offline") {
        toast({
          type: "bad",
          title: dev.name + " не в сети",
          text: `Потеряна связь с ${dev.room}. Последние данные: CPU ${dev.cpu}%, RAM ${dev.ramLoad}%.`,
          href: "/devices/" + dev.name,
        });
      } else if (dev.status === "warning") {
        const reason =
          dev.cpu >= 85
            ? `загрузка CPU ${dev.cpu}%`
            : dev.ramLoad >= 85
            ? `использование RAM ${dev.ramLoad}%`
            : `заполнение диска ${dev.disk}%`;
        toast({
          type: "warn",
          title: dev.name + " требует внимания",
          text: `Превышен порог: ${reason}. Устройство на связи.`,
          href: "/devices/" + dev.name,
        });
      } else if (c.from !== "online") {
        toast({
          type: "ok",
          title: dev.name + " вернулся в сеть",
          text: `Связь восстановлена, показатели в норме.`,
          href: "/devices/" + dev.name,
        });
      }
      lastAlert = now;
    }

    age = 0;
    if (current && current.view.onTick) current.view.onTick(viewEl);
  }

  setInterval(() => {
    age += 2;
    const el = $("#liveAge");
    if (el) el.textContent = age + "с";
  }, 2000);

  setInterval(tick, 2400);

  /* -------------------------------------------------------------- chrome bind */
  $("#collapseBtn").addEventListener("click", () => {
    document.body.classList.toggle("nav-collapsed");
  });
  $("#navToggle").addEventListener("click", () => {
    document.body.classList.toggle("nav-open");
  });
  $("#sbUser").addEventListener("click", () => {
    drawer({
      title: `<span class="avatar">${user.initials}</span><b style="font-size:14px">${user.name}</b>`,
      sub: user.role + " · " + (session.email || LP.LAB.session.email),
      body: `
        <div class="set-list" style="border:1px solid var(--line);border-radius:12px;overflow:hidden">
          <div class="set-item"><span class="si-main"><span class="si-t">Профиль</span><span class="si-d">Имя, e-mail, аватар</span></span>${icon("user", "dim")}</div>
          <div class="set-item"><span class="si-main"><span class="si-t">Безопасность</span><span class="si-d">Пароль и двухфакторная аутентификация</span></span>${icon("lock", "dim")}</div>
          <div class="set-item"><span class="si-main"><span class="si-t">Уведомления</span><span class="si-d">Пороги и каналы оповещений</span></span>${icon("bell", "dim")}</div>
        </div>
        <div class="clean-note" style="margin-top:16px">${icon("check")} Сессия защищена · прототип интерфейса</div>`,
      foot: `<button class="btn danger block" type="button" id="logoutBtn">${icon("logOut")} Выйти из аккаунта</button>`,
    });
    $("#logoutBtn").addEventListener("click", () => LP.Auth.logout());
  });
  bindPop($("#bellBtn"), $("#bellPop"));
  $("#bellPop").addEventListener("click", (e) => e.stopPropagation());

  const gs = $("#globalSearch");
  gs.addEventListener("input", renderSearch);
  gs.addEventListener("focus", renderSearch);
  $("#searchPop").addEventListener("click", (e) => e.stopPropagation());

  $("#userBtn").addEventListener("click", () => $("#sbUser").click());

  renderBell();

  /* expose small helpers to views */
  LP.toast = toast;
  LP.drawer = drawer;
  LP.closeDrawer = closeDrawer;
  LP.refreshBell = renderBell;

  render();
  LP.toast({
    type: "info",
    title: "Добро пожаловать, " + user.name.split(" ")[0],
    text: "Демо-данные обновляются в реальном времени. Нажмите «Ctrl+K» для быстрого поиска.",
    duration: 7000,
  });
})();

