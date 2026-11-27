/* ==========================================================================
   LabPulse — views: events / reports / settings
   ========================================================================== */

(function () {
  "use strict";

  const icon = LP.icon;
  const U = LP.util;
  const V = LP.Views;

  /* ------------------------------------------------------------------ helpers */
  function stage(v) {
    return v >= 85 ? "bad" : v >= 70 ? "warn" : "ok";
  }
  function stChip(d) {
    const chip = d.status === "offline" ? "bad" : d.status === "warning" ? "warn" : "ok";
    const label = d.status === "offline" ? "Offline" : d.status === "warning" ? "Warning" : "Online";
    return `<span class="chip ${chip}"><span class="dot"></span>${label}</span>`;
  }
  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime || "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 120);
  }
  function reportRows() {
    return LP.DEVICES.map((d) => ({
      name: d.name,
      os: d.os.name + " " + d.os.build,
      cpu: d.cpuModel,
      cores: d.cores,
      ram: d.ram + " ГБ",
      disks: d.disks.map((x) => x.label + " " + U.gb(x.total)).join(", "),
      ip: d.ip,
      mac: d.mac,
      room: d.room,
      status: d.status === "offline" ? "Offline" : d.status === "warning" ? "Warning" : "Online",
      seen: d.status === "offline" ? U.ago(d.lastSeen) : "только что",
    }));
  }
  function exportCsv() {
    const head = [
      "Компьютер",
      "ОС",
      "Процессор",
      "Ядра/потоки",
      "ОЗУ",
      "Накопители",
      "IP-адрес",
      "MAC",
      "Аудитория",
      "Статус",
      "Последний контакт",
    ];
    const rows = reportRows().map((r) =>
      [r.name, r.os, r.cpu, r.cores, r.ram, r.disks, r.ip, r.mac, r.room, r.status, r.seen]
    );
    const csv =
      "\uFEFF" +
      [head].concat(rows).map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(";")).join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile("labpulse-report-" + stamp + ".csv", csv, "text/csv;charset=utf-8");
    LP.toast({
      type: "ok",
      title: "CSV сформирован",
      text: `Экспортировано ${rows.length} устройств · labpulse-report-${stamp}.csv`,
      duration: 4500,
    });
  }
  function exportXls() {
    const rows = reportRows();
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>
      table{border-collapse:collapse;font-family:Segoe UI,sans-serif;font-size:12px}
      th{background:#111827;color:#fff;padding:7px 9px;text-align:left;border:1px solid #2a3140}
      td{padding:6px 9px;border:1px solid #d7dbe2}
      tr:nth-child(even) td{background:#f4f6fa}
    </style></head><body><table>
      <tr><th>Компьютер</th><th>ОС</th><th>Процессор</th><th>Ядра</th><th>ОЗУ</th><th>Накопители</th><th>IP</th><th>MAC</th><th>Аудитория</th><th>Статус</th><th>Последний контакт</th></tr>
      ${rows
        .map(
          (r) =>
            `<tr><td>${r.name}</td><td>${r.os}</td><td>${r.cpu}</td><td>${r.cores}</td><td>${r.ram}</td><td>${r.disks}</td><td>${r.ip}</td><td>${r.mac}</td><td>${r.room}</td><td>${r.status}</td><td>${r.seen}</td></tr>`
        )
        .join("")}
    </table></body></html>`;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile("labpulse-report-" + stamp + ".xls", html, "application/vnd.ms-excel;charset=utf-8");
    LP.toast({
      type: "ok",
      title: "Excel сформирован",
      text: `Отчёт с ${rows.length} записями готов к открытию.`,
      duration: 4500,
    });
  }

  /* ================================================================== EVENTS */
  const evState = { q: "", type: "all", status: "open", page: 1, per: 10 };

  function evFiltered() {
    let list = LP.EVENTS.slice();
    if (evState.type !== "all") list = list.filter((e) => e.type === evState.type);
    if (evState.status !== "all") list = list.filter((e) => e.status === evState.status);
    if (evState.q) {
      const q = evState.q.toLowerCase();
      list = list.filter(
        (e) =>
          e.dev.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.room.toLowerCase().includes(q)
      );
    }
    return list;
  }

  function evDrawer(e) {
    const m = LP.TYPE_META[e.type];
    LP.drawer({
      width: 460,
      title: `<span class="chip ${m.chip}"><span class="dot"></span>${m.label}</span>
        <b class="mono" style="font-size:14px">${e.id}</b>`,
      sub: `${e.dev} · ${e.room} · ${U.timeHM(e.opened)} ${U.dateShort(e.opened)}`,
      body: `
        <div class="card pad" style="border-color:${
          m.chip === "bad" ? "rgba(255,95,109,.28)" : m.chip === "warn" ? "rgba(245,181,68,.26)" : "var(--line)"
        }">
          <div style="font-size:14px;font-weight:600;color:#EEF3FA;line-height:1.45">${e.title}</div>
          <div style="margin-top:8px;font-size:12px;color:var(--txt-3);line-height:1.6">
            Событие зафиксировано агентом устройства. Пороговое значение контролируется сервером каждые 5 секунд.
          </div>
        </div>
        <div class="card mt-16" style="overflow:hidden">
          <div class="spec-list">
            <div class="spec-row"><span class="spec-k">Компьютер</span><span class="spec-v mono">${e.dev}</span></div>
            <div class="spec-row"><span class="spec-k">Аудитория</span><span class="spec-v">${e.room}</span></div>
            <div class="spec-row"><span class="spec-k">Тип</span><span class="spec-v">${m.label}</span></div>
            <div class="spec-row"><span class="spec-k">Метрика</span><span class="spec-v mono">${e.metric || "—"} ${e.value || ""}</span></div>
            <div class="spec-row"><span class="spec-k">Начало</span><span class="spec-v mono">${U.timeHMS(e.opened)}</span></div>
            <div class="spec-row"><span class="spec-k">Длительность</span><span class="spec-v">${
              e.status === "open" ? "продолжается" : (e.durationMin || 0) + " мин"
            }</span></div>
            <div class="spec-row"><span class="spec-k">Статус</span><span class="spec-v">${
              e.status === "open" ? "Открыто" : "Решено"
            }</span></div>
          </div>
        </div>
        <div class="mt-16" style="font-size:11.5px;color:var(--txt-3);line-height:1.6">
          ${icon("info")} При подтверждении событие перестаёт считаться активным и скрывается из уведомлений.
        </div>`,
      foot: `<button class="btn primary grow" type="button" id="evAck" style="justify-content:center">${icon(
        "check"
      )} Подтвердить</button>
      <a class="btn ghost" href="#/devices/${e.dev}">${icon("monitor")} Карточка</a>`,
    });
    const ack = document.getElementById("evAck");
    if (ack)
      ack.addEventListener("click", () => {
        ack.disabled = true;
        ack.innerHTML = icon("check") + " Подтверждено";
        LP.toast({
          type: "ok",
          title: "Событие подтверждено",
          text: e.id + " · " + e.dev + " — запись добавлена в аудит.",
          duration: 4200,
        });
      });
  }

  V.events = {
    render() {
      const all = LP.EVENTS;
      const open = all.filter((e) => e.status === "open");
      const resolved = all.filter((e) => e.status === "resolved");
      const offline = open.filter((e) => e.type === "offline");
      const warn = open.filter((e) => e.type === "warning");
      return `
      <div class="page-head">
        <div class="page-head-main">
          <h1 class="page-title">События</h1>
          <p class="page-sub">История изменений состояния устройств: потеря связи, превышение порогов нагрузки, действия агентов.</p>
        </div>
        <div class="page-actions">
          <a class="btn ghost" href="#/settings">${icon("sliders")} Пороги</a>
          <button class="btn primary" type="button" id="evExport">${icon("download")} Экспорт журнала</button>
        </div>
      </div>

      <div class="sum-strip">
        <div class="sum-card">
          <span class="sc-ico blue">${icon("activity")}</span>
          <div><div class="sc-v">${open.length}</div><div class="sc-l">Активные события</div></div>
          <span class="sc-trend delta up">${icon("arrowUp")}2</span>
        </div>
        <div class="sum-card">
          <span class="sc-ico bad">${icon("wifiOff")}</span>
          <div><div class="sc-v">${offline.length}</div><div class="sc-l">Offline</div></div>
          <span class="sc-trend chip bad" style="height:20px;font-size:10.5px">критично</span>
        </div>
        <div class="sum-card">
          <span class="sc-ico warn">${icon("alert")}</span>
          <div><div class="sc-v">${warn.length}</div><div class="sc-l">Warning</div></div>
          <span class="sc-trend chip warn" style="height:20px;font-size:10.5px">порог</span>
        </div>
        <div class="sum-card">
          <span class="sc-ico ok">${icon("checkCircle")}</span>
          <div><div class="sc-v">${resolved.length}</div><div class="sc-l">Решено за сутки</div></div>
          <span class="sc-trend delta up">${icon("check")}18</span>
        </div>
      </div>

      <div class="card toolbar" style="margin-bottom:14px">
        <div class="search-inp">
          ${icon("search")}
          <input type="text" id="evSearch" placeholder="Поиск по компьютеру или описанию" />
          <button class="clear hide" id="evClear" type="button">${icon("x")}</button>
        </div>
        <div class="chips-row" id="evType">
          <button class="fchip on" data-type="all" type="button">Все</button>
          <button class="fchip" data-type="offline" type="button"><span class="dot bad"></span>Offline</button>
          <button class="fchip" data-type="warning" type="button"><span class="dot warn"></span>Warning</button>
          <button class="fchip" data-type="info" type="button">Инфо</button>
        </div>
        <span class="toolbar-sep"></span>
        <select class="select" id="evStatus">
          <option value="open">Только открытые</option>
          <option value="all">Все статусы</option>
          <option value="resolved">Только решённые</option>
        </select>
        <select class="select" id="evPeriod">
          <option value="24">За 24 часа</option>
          <option value="168">За 7 дней</option>
          <option value="720">За 30 дней</option>
        </select>
        <span class="toolbar-count" id="evCount"></span>
      </div>

      <div class="card" style="overflow:hidden">
        <div class="tbl-wrap">
          <table class="tbl fixed">
            <thead>
              <tr>
                <th style="width:88px">Время</th>
                <th style="width:150px">Компьютер</th>
                <th style="width:112px">Тип</th>
                <th>Описание</th>
                <th style="width:92px">Метрика</th>
                <th style="width:112px">Статус</th>
                <th style="width:78px">Длит.</th>
              </tr>
            </thead>
            <tbody id="evBody"></tbody>
          </table>
        </div>
        <div class="tbl-foot">
          <span id="evFootTxt"></span>
          <div class="pager" id="evPager"></div>
        </div>
      </div>`;
    },

    mount(root) {
      const body = root.querySelector("#evBody");

      const paint = () => {
        const list = evFiltered();
        const pages = Math.max(1, Math.ceil(list.length / evState.per));
        evState.page = Math.min(evState.page, pages);
        const slice = list.slice((evState.page - 1) * evState.per, evState.page * evState.per);
        body.innerHTML =
          slice
            .map((e) => {
              const m = LP.TYPE_META[e.type];
              return `<tr class="clickable" data-ev="${e.id}">
                <td class="t-num">${U.timeHM(e.opened)}<span style="display:block;font-size:10px;color:var(--txt-4)">${U.dateShort(
                e.opened
              )}</span></td>
                <td><span class="t-strong mono" style="font-size:12.2px">${e.dev}</span>
                  <span style="display:block;font-size:10.5px;color:var(--txt-4)">${e.room}</span></td>
                <td><span class="chip ${m.chip}"><span class="dot"></span>${m.label}</span></td>
                <td><span class="ev-desc">${icon(m.icon)}<span class="truncate">${e.title}</span></span></td>
                <td class="t-num">${e.value || "—"}</td>
                <td>${
                  e.status === "open"
                    ? `<span class="chip ${m.chip === "info" ? "info" : m.chip}">Открыто</span>`
                    : `<span class="chip plain">${icon("check")}Решено</span>`
                }</td>
                <td class="t-num t-muted">${e.status === "open" ? "—" : e.durationMin + " мин"}</td>
              </tr>`;
            })
            .join("") ||
          `<tr><td colspan="7"><div class="empty">${icon("checkCircle")}<b>Событий нет</b>По выбранным фильтрам всё спокойно.</div></td></tr>`;

        root.querySelector("#evCount").innerHTML = `Найдено <b>${list.length}</b>`;
        root.querySelector("#evFootTxt").textContent = `Показано ${
          list.length ? (evState.page - 1) * evState.per + 1 : 0
        }–${Math.min(list.length, evState.page * evState.per)} из ${list.length}`;

        root.querySelector("#evPager").innerHTML = Array.from({ length: pages })
          .map((_, i) => `<button type="button" class="${i + 1 === evState.page ? "on" : ""}" data-page="${i + 1}">${i + 1}</button>`)
          .join("");

        body.querySelectorAll("[data-ev]").forEach((tr) =>
          tr.addEventListener("click", () => evDrawer(LP.EVENTS.find((e) => e.id === tr.dataset.ev)))
        );
        root.querySelectorAll("#evPager [data-page]").forEach((b) =>
          b.addEventListener("click", () => {
            evState.page = Number(b.dataset.page);
            paint();
          })
        );
      };

      paint();

      root.querySelector("#evSearch").addEventListener("input", (e) => {
        evState.q = e.target.value;
        evState.page = 1;
        root.querySelector("#evClear").classList.toggle("hide", !evState.q);
        paint();
      });
      root.querySelector("#evClear").addEventListener("click", () => {
        evState.q = "";
        root.querySelector("#evSearch").value = "";
        root.querySelector("#evClear").classList.add("hide");
        paint();
      });
      root.querySelector("#evType").addEventListener("click", (e) => {
        const b = e.target.closest("[data-type]");
        if (!b) return;
        evState.type = b.dataset.type;
        evState.page = 1;
        root.querySelectorAll("#evType .fchip").forEach((c) => c.classList.toggle("on", c === b));
        paint();
      });
      root.querySelector("#evStatus").addEventListener("change", (e) => {
        evState.status = e.target.value;
        evState.page = 1;
        paint();
      });
      root.querySelector("#evPeriod").addEventListener("change", () => {
        evState.page = 1;
        paint();
      });
      root.querySelector("#evExport").addEventListener("click", () => {
        const list = evFiltered();
        const csv =
          "\uFEFF" +
          ["Время;Компьютер;Аудитория;Тип;Описание;Статус;Длительность"]
            .concat(
              list.map((e) =>
                [
                  U.timeHM(e.opened) + " " + U.dateShort(e.opened),
                  e.dev,
                  e.room,
                  LP.TYPE_META[e.type].label,
                  e.title,
                  e.status === "open" ? "Открыто" : "Решено",
                  e.status === "open" ? "—" : e.durationMin + " мин",
                ]
                  .map((c) => '"' + String(c).replace(/"/g, '""') + '"')
                  .join(";")
              )
            )
            .join("\r\n");
        downloadFile("labpulse-events.csv", csv);
        LP.toast({ type: "ok", title: "Журнал выгружен", text: `${list.length} событий · CSV`, duration: 4000 });
      });
    },
  };

  /* ================================================================= REPORTS */
  V.reports = {
    render() {
      const count = LP.DEVICES.length;
      return `
      <div class="page-head">
        <div class="page-head-main">
          <h1 class="page-title">Отчёты</h1>
          <p class="page-sub">Сводная информация об оборудовании: характеристики, сетевые адреса и последний известный статус.</p>
        </div>
      </div>

      <div class="report-hero">
        <span class="rh-ico">${icon("file")}</span>
        <div class="rh-main">
          <div class="rh-title">Отчёт по оборудованию лаборатории</div>
          <div class="rh-sub">Полная выгрузка ${count} устройств: ОС, процессор, память, накопители, IP и MAC-адреса, аудитории и последний контакт с агентом.</div>
          <div class="clean-note">${icon("checkCircle")} Дубликаты и некорректные записи отфильтрованы · ${count} уникальных MAC-адресов</div>
        </div>
        <div class="rh-actions">
          <button class="btn ghost" type="button" id="repCsv">${icon("download")} CSV</button>
          <button class="btn ghost" type="button" id="repXls">${icon("table")} Excel</button>
          <button class="btn primary" type="button" id="repBuild">${icon("refresh")} Сформировать</button>
        </div>
      </div>

      <div class="card" style="overflow:hidden">
        <div class="toolbar" style="border-bottom:1px solid var(--line)">
          <div class="search-inp" style="max-width:280px">
            ${icon("search")}
            <input type="text" id="repSearch" placeholder="Поиск по отчёту" />
          </div>
          <select class="select" id="repRoom">
            <option value="all">Все аудитории</option>
            ${LP.ROOMS.map((r) => `<option value="${r}">${r}</option>`).join("")}
          </select>
          <select class="select" id="repStatus">
            <option value="all">Любой статус</option>
            <option value="online">Online</option>
            <option value="warning">Warning</option>
            <option value="offline">Offline</option>
          </select>
          <span class="toolbar-count" id="repCount"></span>
        </div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th>Компьютер</th>
                <th>ОС</th>
                <th>Процессор</th>
                <th>ОЗУ</th>
                <th>Накопители</th>
                <th>IP</th>
                <th>MAC</th>
                <th>Аудитория</th>
                <th>Статус</th>
                <th>Контакт</th>
              </tr>
            </thead>
            <tbody id="repBody"></tbody>
          </table>
        </div>
        <div class="tbl-foot">
          <span id="repFoot"></span>
          <span style="margin-left:auto;font-family:var(--mono);font-size:11px;color:var(--txt-4)" id="repStamp"></span>
        </div>
      </div>`;
    },

    mount(root) {
      const body = root.querySelector("#repBody");
      const state = { q: "", room: "all", status: "all" };

      const paint = () => {
        let list = LP.DEVICES.slice();
        if (state.q) {
          const q = state.q.toLowerCase();
          list = list.filter(
            (d) =>
              d.name.toLowerCase().includes(q) ||
              d.ip.includes(q) ||
              d.cpuModel.toLowerCase().includes(q) ||
              d.user.toLowerCase().includes(q)
          );
        }
        if (state.room !== "all") list = list.filter((d) => d.room === state.room);
        if (state.status !== "all") list = list.filter((d) => d.status === state.status);

        body.innerHTML = list
          .map(
            (d) => `<tr>
              <td class="t-strong mono" style="font-size:12.2px">${d.name}</td>
              <td class="t-muted" style="font-size:12px">${d.os.name}</td>
              <td class="t-muted" style="font-size:12px">${d.cpuModel}</td>
              <td class="t-num">${d.ram} ГБ</td>
              <td class="t-num">${d.disks.map((x) => x.label + " " + U.gb(x.total)).join(" · ")}</td>
              <td class="t-num">${d.ip}</td>
              <td class="t-num t-muted" style="font-size:11px">${d.mac}</td>
              <td class="t-muted">${d.room}</td>
              <td>${stChip(d)}</td>
              <td class="t-muted" style="font-size:11.5px">${d.status === "offline" ? U.ago(d.lastSeen) : "только что"}</td>
            </tr>`
          )
          .join("");
        root.querySelector("#repCount").innerHTML = `Записей: <b>${list.length}</b>`;
        root.querySelector("#repFoot").textContent = `${list.length} из ${LP.DEVICES.length} устройств · выгрузка без дубликатов`;
        root.querySelector("#repStamp").textContent =
          "сформировано " + new Date().toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
      };

      paint();
      root.querySelector("#repSearch").addEventListener("input", (e) => {
        state.q = e.target.value;
        paint();
      });
      root.querySelector("#repRoom").addEventListener("change", (e) => {
        state.room = e.target.value;
        paint();
      });
      root.querySelector("#repStatus").addEventListener("change", (e) => {
        state.status = e.target.value;
        paint();
      });
      root.querySelector("#repCsv").addEventListener("click", exportCsv);
      root.querySelector("#repXls").addEventListener("click", exportXls);
      root.querySelector("#repBuild").addEventListener("click", (e) => {
        const b = e.target.closest("button");
        b.disabled = true;
        b.innerHTML = icon("refresh") + " Формирование…";
        setTimeout(() => {
          b.disabled = false;
          b.innerHTML = icon("refresh") + " Сформировать";
          LP.toast({
            type: "ok",
            title: "Отчёт сформирован",
            text: `${LP.DEVICES.length} устройств · ${LP.EVENTS.length} событий · без дубликатов.`,
            duration: 4500,
          });
        }, 900);
      });
    },
  };

  /* ================================================================ SETTINGS */
  const TABS = [
    { id: "general", label: "Основное", icon: "sliders", href: "#/settings" },
    { id: "users", label: "Пользователи", icon: "users", href: "#/settings/users" },
    { id: "roles", label: "Роли и права", icon: "shield", href: "#/settings/roles" },
    { id: "audit", label: "Аудит", icon: "list", href: "#/settings/audit" },
  ];

  function tabsHtml(active) {
    return `<div class="tabs">${TABS.map(
      (t) =>
        `<a href="${t.href}" class="${t.id === active ? "on" : ""}">${icon(t.icon)}${t.label}</a>`
    ).join("")}</div>`;
  }

  function thresholds() {
    return [
      { key: "cpu", name: "Загрузка процессора", icon: "cpu", value: 85, unit: "%", hint: "При превышении — статус Warning" },
      { key: "ram", name: "Использование памяти", icon: "ram", value: 80, unit: "%", hint: "Учитывается занятая RAM" },
      { key: "disk", name: "Заполнение диска", icon: "disk", value: 90, unit: "%", hint: "Для системных томов" },
      { key: "offline", name: "Интервал Offline", icon: "wifiOff", value: 60, unit: "с", hint: "Нет пакетов дольше интервала", max: 300 },
    ];
  }

  V.settings = {
    render(ctx) {
      const tab = ctx.tab || "general";
      let body = "";
      if (tab === "general") body = renderGeneral();
      else if (tab === "users") body = renderUsers();
      else if (tab === "roles") body = renderRoles();
      else body = renderAudit();

      return `
      <div class="page-head">
        <div class="page-head-main">
          <h1 class="page-title">Настройки</h1>
          <p class="page-sub">Пороги предупреждений, сбор данных, пользователи и контроль доступа.</p>
        </div>
        <div class="page-actions">
          <span class="chip plain">${icon("shield")} Роль: Администратор</span>
        </div>
      </div>
      <div class="settings-head">${tabsHtml(tab)}</div>
      ${body}`;
    },

    mount(root) {
      root.querySelectorAll(".switch").forEach((sw) =>
        sw.addEventListener("click", () => {
          sw.classList.toggle("on");
          LP.toast({
            type: "info",
            title: "Настройка изменена",
            text: "Изменение применится после сохранения.",
            duration: 2600,
          });
        })
      );
      root.querySelectorAll("[data-range]").forEach((inp) => {
        const out = root.querySelector(`[data-out="${inp.dataset.range}"]`);
        inp.addEventListener("input", () => {
          if (out) out.textContent = inp.value;
          const min = Number(inp.min);
          const max = Number(inp.max);
          const pct = Math.round(((Number(inp.value) - min) / (max - min)) * 100);
          inp.style.setProperty("--p", pct + "%");
          const save = root.querySelector("#saveBar");
          if (save) save.classList.remove("hide");
        });
      });
      const saveBtn = root.querySelector("#saveBtn");
      if (saveBtn)
        saveBtn.addEventListener("click", () => {
          saveBtn.disabled = true;
          saveBtn.innerHTML = icon("check") + " Сохранено";
          LP.toast({
            type: "ok",
            title: "Настройки сохранены",
            text: "Пороги применены ко всем агентам. Изменение записано в аудит.",
            duration: 4200,
          });
          setTimeout(() => {
            saveBtn.disabled = false;
            saveBtn.innerHTML = icon("check") + " Сохранить изменения";
          }, 1800);
        });

      const invite = root.querySelector("#inviteUser");
      if (invite)
        invite.addEventListener("click", () => {
          LP.drawer({
            width: 440,
            title: `<b style="font-size:14px">Пригласить пользователя</b>`,
            sub: "Пользователь получит письмо со ссылкой для входа",
            body: `
              <div class="field">
                <label class="field-label">Имя и фамилия</label>
                <input class="input" id="invName" placeholder="Например, Иван Смирнов" />
              </div>
              <div class="field mt-16">
                <label class="field-label">Рабочая почта</label>
                <input class="input" id="invEmail" type="email" placeholder="i.smirnov@lab.local" />
              </div>
              <div class="field mt-16">
                <label class="field-label">Роль</label>
                <select class="select" id="invRole">
                  ${LP.ROLES.map((r) => `<option value="${r.name}">${r.name}</option>`).join("")}
                </select>
                <span class="field-hint">Роль определяет доступ к настройкам и экспорту отчётов.</span>
              </div>
              <div class="mt-16" style="display:flex;align-items:flex-start;gap:8px;font-size:11.5px;color:var(--txt-3);line-height:1.5">
                ${icon("info")} Приглашение действует 48 часов. Ссылка одноразовая.
              </div>`,
            foot: `<button class="btn primary grow" type="button" id="invSend" style="justify-content:center">${icon(
              "mail"
            )} Отправить приглашение</button>
            <button class="btn ghost" type="button" data-close>Отмена</button>`,
          });
          document.getElementById("invSend").addEventListener("click", (e) => {
            const name = document.getElementById("invName").value.trim() || "Новый пользователь";
            e.target.disabled = true;
            e.target.innerHTML = icon("check") + " Отправлено";
            LP.toast({
              type: "ok",
              title: "Приглашение отправлено",
              text: name + " получит письмо со ссылкой на вход.",
              duration: 4200,
            });
            setTimeout(() => LP.closeDrawer(), 700);
          });
        });

      const addRole = root.querySelector("#addRole");
      if (addRole)
        addRole.addEventListener("click", () =>
          LP.toast({
            type: "info",
            title: "Создание роли",
            text: "В прототипе доступны три роли: администратор, модератор, наблюдатель.",
            duration: 3800,
          })
        );

      const upd = root.querySelector("#checkUpd");
      if (upd)
        upd.addEventListener("click", () =>
          LP.toast({
            type: "ok",
            title: "Обновлений нет",
            text: "Установлена актуальная версия панели 1.4.2.",
            duration: 3600,
          })
        );
      const bk = root.querySelector("#backupNow");
      if (bk)
        bk.addEventListener("click", () =>
          LP.toast({
            type: "ok",
            title: "Резервная копия создана",
            text: "218 МБ · метрики, настройки, журналы событий и аудита.",
            duration: 4200,
          })
        );
    },
  };

  function renderGeneral() {
    const list = thresholds();
    return `
    <div class="settings-body">
      <div class="set-grid">
        <div class="card">
          <div class="card-head with-border">
            <div>
              <div class="card-title">Пороги предупреждений</div>
              <div class="card-sub">Когда устройству присваивается статус Warning</div>
            </div>
          </div>
          ${list
            .map((t) => {
              const min = t.key === "offline" ? 15 : 40;
              const max = t.max || 100;
              const pct = Math.round(((t.value - min) / (max - min)) * 100);
              return `<div class="threshold-row">
            <div class="tr-main">
              <div class="tr-top">
                <span class="tr-name">${t.name}</span>
                <span class="tr-val"><span data-out="${t.key}">${t.value}</span>${t.unit}</span>
              </div>
              <input class="range" type="range" min="${min}" max="${max}" step="${
                t.key === "offline" ? 5 : 1
              }" value="${t.value}" data-range="${t.key}" style="--p:${pct}%" />
              <div class="tr-hint">${t.hint}</div>
            </div>
            <span class="kpi-ico ${t.key === "offline" ? "red" : "blue"}" style="width:30px;height:30px">${icon(
                t.icon
              )}</span>
          </div>`;
            })
            .join("")}
          <div style="padding:13px 18px 16px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:9px">
            <div class="eyebrow">Логика статусов</div>
            <div style="display:flex;gap:9px;align-items:flex-start;font-size:11.5px;color:var(--txt-3);line-height:1.45">
              <span class="chip ok" style="height:20px;flex:0 0 auto"><span class="dot"></span>Online</span>
              <span>Пакеты приходят, пороги не превышены</span>
            </div>
            <div style="display:flex;gap:9px;align-items:flex-start;font-size:11.5px;color:var(--txt-3);line-height:1.45">
              <span class="chip warn" style="height:20px;flex:0 0 auto"><span class="dot"></span>Warning</span>
              <span>Любой из порогов выше сработал хотя бы один раз</span>
            </div>
            <div style="display:flex;gap:9px;align-items:flex-start;font-size:11.5px;color:var(--txt-3);line-height:1.45">
              <span class="chip bad" style="height:20px;flex:0 0 auto"><span class="dot"></span>Offline</span>
              <span>Нет пакетов дольше интервала (по умолчанию 60 с)</span>
            </div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Сбор данных</div>
                <div class="card-sub">Параметры работы агентов</div>
              </div>
            </div>
            <div class="set-list">
              <div class="set-item">
                <span class="si-main"><span class="si-t">Интервал опроса</span>
                  <span class="si-d">Как часто агент отправляет пакет метрик</span></span>
                <select class="select" style="width:96px;height:30px;font-size:12px">
                  <option>2 с</option><option selected>5 с</option><option>10 с</option><option>30 с</option>
                </select>
              </div>
              <div class="set-item">
                <span class="si-main"><span class="si-t">Автообновление агентов</span>
                  <span class="si-d">Тихая установка новых версий</span></span>
                <span class="switch on" role="switch" aria-checked="true"></span>
              </div>
              <div class="set-item">
                <span class="si-main"><span class="si-t">Хранение истории</span>
                  <span class="si-d">Глубина хранения метрик в БД</span></span>
                <select class="select" style="width:96px;height:30px;font-size:12px">
                  <option>30 дней</option><option selected>90 дней</option><option>1 год</option>
                </select>
              </div>
              <div class="set-item">
                <span class="si-main"><span class="si-t">Скрытый режим</span>
                  <span class="si-d">Агент не показывает окна и значки</span></span>
                <span class="switch on" role="switch" aria-checked="true"></span>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Уведомления</div>
                <div class="card-sub">Куда отправлять оповещения</div>
              </div>
            </div>
            <div class="set-list">
              <div class="set-item">
                <span class="si-main"><span class="si-t">Toast в интерфейсе</span>
                  <span class="si-d">Всплывающие сообщения при смене статуса</span></span>
                <span class="switch on"></span>
              </div>
              <div class="set-item">
                <span class="si-main"><span class="si-t">E-mail дайджест</span>
                  <span class="si-d">Сводка событий раз в сутки, 09:00</span></span>
                <span class="switch on"></span>
              </div>
              <div class="set-item">
                <span class="si-main"><span class="si-t">Telegram-бот</span>
                  <span class="si-d">Мгновенные алерты дежурному</span></span>
                <span class="switch"></span>
              </div>
              <div class="set-item">
                <span class="si-main"><span class="si-t">Только критические</span>
                  <span class="si-d">Игнорировать Warning, слать только Offline</span></span>
                <span class="switch"></span>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Сервер и данные</div>
                <div class="card-sub">Состояние панели и хранилища</div>
              </div>
              <div class="card-tools"><span class="chip ok"><span class="dot"></span>Работает</span></div>
            </div>
            <div class="spec-list">
              <div class="spec-row"><span class="spec-k">Версия панели</span><span class="spec-v mono">1.4.2</span></div>
              <div class="spec-row"><span class="spec-k">Сервер</span><span class="spec-v mono">Axum · Rust 1.82</span></div>
              <div class="spec-row"><span class="spec-k">База данных</span><span class="spec-v mono">PostgreSQL 16 · 218 МБ</span></div>
              <div class="spec-row"><span class="spec-k">Агентов на связи</span><span class="spec-v mono">${
                LP.stats(LP.DEVICES).online
              } / ${LP.DEVICES.length}</span></div>
              <div class="spec-row"><span class="spec-k">Последняя копия</span><span class="spec-v">сегодня, 08:40</span></div>
            </div>
            <div style="padding:12px 18px 16px;border-top:1px solid var(--line);display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn ghost sm" type="button" id="checkUpd">${icon("refresh")} Проверить обновления</button>
              <button class="btn ghost sm" type="button" id="backupNow">${icon("database")} Копия</button>
            </div>
          </div>
        </div>
      </div>

      <div class="save-bar hide" id="saveBar">
        <span class="kpi-ico amber">${icon("alert")}</span>
        <span class="sb-txt">Есть <b>несохранённые изменения</b> порогов</span>
        <span class="spacer"></span>
        <button class="btn ghost" type="button">Сбросить</button>
        <button class="btn primary" type="button" id="saveBtn">${icon("check")} Сохранить изменения</button>
      </div>
    </div>`;
  }

  function renderUsers() {
    return `
    <div class="settings-body">
      <div class="card" style="overflow:hidden">
        <div class="card-head with-border">
          <div>
            <div class="card-title">Пользователи панели</div>
            <div class="card-sub">${LP.USERS.length} аккаунтов · доступ к мониторингу и настройкам</div>
          </div>
          <div class="card-tools">
            <button class="btn primary sm" type="button" id="inviteUser">${icon("userPlus")} Пригласить</button>
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th>Пользователь</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Последняя активность</th>
                <th>Создан</th>
                <th style="width:44px"></th>
              </tr>
            </thead>
            <tbody>
              ${LP.USERS.map((u) => {
                const tone = u.tone ? " " + u.tone : "";
                const st =
                  u.status === "active"
                    ? `<span class="chip ok"><span class="dot"></span>Активен</span>`
                    : u.status === "invited"
                    ? `<span class="chip info"><span class="dot"></span>Приглашён</span>`
                    : `<span class="chip plain">Неактивен</span>`;
                return `<tr>
                  <td>
                    <div class="row" style="gap:9px">
                      <span class="avatar${tone}" style="width:28px;height:28px;font-size:10.5px">${u.initials}</span>
                      <span>
                        <span class="t-strong" style="display:block;font-size:12.6px">${u.name}</span>
                        <span style="font-size:11px;color:var(--txt-4)" class="mono">${u.email}</span>
                      </span>
                    </div>
                  </td>
                  <td><span class="chip ${
                    u.role === "Администратор" ? "info" : u.role === "Модератор" ? "violet" : "plain"
                  }">${u.role}</span></td>
                  <td>${st}</td>
                  <td class="t-muted" style="font-size:12px">${u.lastActive}</td>
                  <td class="t-num t-muted">${u.created}</td>
                  <td><button class="dev-kebab" type="button">${icon("more")}</button></td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
        <div class="tbl-foot">
          <span>Роли и права настраиваются в разделе «Роли и права»</span>
          <a class="link" href="#/settings/roles" style="margin-left:auto">Перейти ${icon("chevronRight")}</a>
        </div>
      </div>
    </div>`;
  }

  function renderRoles() {
    return `
    <div class="settings-body">
      <div class="card pad" style="display:flex;align-items:center;gap:12px">
        <span class="kpi-ico blue">${icon("shield")}</span>
        <div style="flex:1">
          <div style="font-size:13px;font-weight:600">Матрица прав доступа</div>
          <div style="font-size:12px;color:var(--txt-3);margin-top:2px">Права применяются мгновенно и фиксируются в журнале аудита.</div>
        </div>
        <button class="btn ghost sm" type="button" id="addRole">${icon("plus")} Создать роль</button>
      </div>
      <div class="role-grid">
        ${LP.ROLES.map(
          (r) => `<div class="role-card">
            <div class="role-head">
              <div class="role-name">${icon(r.key === "admin" ? "shieldCheck" : r.key === "moderator" ? "sliders" : "eye")}${r.name}</div>
              <div class="role-desc">${r.desc}</div>
              <div class="role-meta">
                <span class="chip ${r.tone}">${r.users} ${U.plural(r.users, "пользователь", "пользователя", "пользователей")}</span>
                <span class="chip plain">${r.perms.length} / ${LP.PERMISSIONS.length} прав</span>
              </div>
            </div>
            <div class="perm-list">
              ${LP.PERMISSIONS.map(
                (p) => `<div class="perm-row ${r.perms.includes(p.key) ? "" : "disabled"}">
                  <span class="${r.perms.includes(p.key) ? "yes" : "no"}">${icon(
                  r.perms.includes(p.key) ? "check" : "x"
                )}</span>
                  <span>${p.label}</span>
                </div>`
              ).join("")}
            </div>
          </div>`
        ).join("")}
      </div>
      <div class="card" style="overflow:hidden">
        <div class="card-head with-border">
          <div>
            <div class="card-title">Ограничения ролей</div>
            <div class="card-sub">Дополнительные правила безопасности</div>
          </div>
        </div>
        <div class="set-list">
          <div class="set-item">
            <span class="si-main"><span class="si-t">Двухфакторная аутентификация для администраторов</span>
              <span class="si-d">Обязательный TOTP-код при входе</span></span>
            <span class="switch on"></span>
          </div>
          <div class="set-item">
            <span class="si-main"><span class="si-t">Запрет экспорта для наблюдателей</span>
              <span class="si-d">Роль без доступа к выгрузкам CSV / Excel</span></span>
            <span class="switch on"></span>
          </div>
          <div class="set-item">
            <span class="si-main"><span class="si-t">Автоматический выход при бездействии</span>
              <span class="si-d">Через 30 минут без активности</span></span>
            <span class="switch"></span>
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderAudit() {
    return `
    <div class="settings-body">
      <div class="toolbar card" style="padding:11px 12px">
        <div class="chips-row">
          <button class="fchip on" type="button">Все действия</button>
          <button class="fchip" type="button">Вход</button>
          <button class="fchip" type="button">Изменения</button>
          <button class="fchip" type="button">События</button>
        </div>
        <span class="toolbar-sep"></span>
        <div class="search-inp" style="max-width:260px">
          ${icon("search")}
          <input type="text" placeholder="Поиск по пользователю или объекту" />
        </div>
        <span class="toolbar-count" style="margin-left:auto">Записей: <b>${LP.AUDIT.length}</b></span>
      </div>
      <div class="card" style="overflow:hidden">
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th style="width:78px">Время</th>
                <th>Пользователь</th>
                <th>Действие</th>
                <th>Детали</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              ${LP.AUDIT.map(
                (a) => `<tr>
                  <td class="t-num">${a.time}</td>
                  <td>
                    <div class="row" style="gap:7px">
                      <span class="avatar slate" style="width:22px;height:22px;font-size:9px">${LP.Auth.initials(
                        a.actor
                      )}</span>
                      <span class="t-strong" style="font-size:12.3px">${a.actor}</span>
                    </div>
                  </td>
                  <td>
                    <span class="audit-act">
                      <span class="audit-dot" style="background:${
                        a.tone === "bad" ? "#FF5F6D" : a.tone === "warn" ? "#F5B544" : a.tone === "info" ? "#5B8CFF" : "#3BD68B"
                      }"></span>
                      <span class="mono" style="font-size:11.4px;color:var(--txt-2)">${a.action}</span>
                    </span>
                  </td>
                  <td class="t-muted" style="font-size:12px">${a.desc}</td>
                  <td class="t-num t-muted">${a.ip}</td>
                </tr>`
              ).join("")}
            </tbody>
          </table>
        </div>
        <div class="tbl-foot">
          <span>Журнал хранится 180 дней · только для чтения</span>
          <button class="btn ghost sm" style="margin-left:auto" type="button">${icon("download")} Экспорт аудита</button>
        </div>
      </div>
    </div>`;
  }
})();
