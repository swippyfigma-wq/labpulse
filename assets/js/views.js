/* ==========================================================================
   LabPulse — views: overview / equipment / device card
   ========================================================================== */

(function () {
  "use strict";

  const icon = LP.icon;
  const U = LP.util;
  const V = (LP.Views = LP.Views || {});

  /* ------------------------------------------------------------------ helpers */
  function stage(v) {
    return v >= 85 ? "bad" : v >= 70 ? "warn" : "ok";
  }
  function shortName(name) {
    return name.replace("PC-LAB-", "PC-").replace("SRV-LAB-", "SRV-");
  }
  function stOf(d) {
    if (d.status === "offline") return { chip: "bad", label: "Offline", dot: "off", tone: "off" };
    if (d.status === "warning") return { chip: "warn", label: "Warning", dot: "warn", tone: "warn" };
    return { chip: "ok", label: "Online", dot: "ok", tone: "ok" };
  }
  function statusChip(d) {
    const s = stOf(d);
    return `<span class="chip ${s.chip}"><span class="dot"></span>${s.label}</span>`;
  }
  function bar(value, cls) {
    const c = cls || stage(value);
    return `<span class="cell-bar"><span class="track"><span class="fill ${c}" style="width:${Math.min(
      100,
      value
    )}%"></span></span><span class="val">${value}%</span></span>`;
  }
  function seq(seed, n, base, amp, min, max) {
    const r = U.mulberry32(U.hash(seed));
    let v = base;
    const out = [];
    for (let i = 0; i < n; i++) {
      v = U.clamp(v + (r() - 0.48) * amp, min == null ? 5 : min, max == null ? 95 : max);
      out.push(Math.round(v));
    }
    return out;
  }
  function lastSeen(d) {
    if (d.status === "offline") return U.ago(d.lastSeen);
    return "только что";
  }
  function num1(v) {
    return String(v.toFixed(1)).replace(".", ",");
  }
  function diskPct(d) {
    return d.disk;
  }

  /* quick-view drawer used by heat tiles, cards and table rows */
  function quickView(dev) {
    const s = stOf(dev);
    LP.drawer({
      width: 452,
      title: `<span class="dev-status ${s.dot}" style="margin-top:0"></span>
        <b class="mono" style="font-size:15px;letter-spacing:-.02em">${dev.name}</b>
        <span class="chip ${s.chip}" style="margin-left:2px"><span class="dot"></span>${s.label}</span>`,
      sub: `<span class="mono">${dev.ip}</span> · ${dev.room} · ${dev.os.name} ${dev.os.build}`,
      body: `
        <div class="card" style="padding:14px">
          <div class="eyebrow" style="margin-bottom:10px">Текущая нагрузка</div>
          <div class="metrics" style="gap:12px">
            ${metric("CPU", dev.cpu, `загрузка ${dev.cpu}%`)}
            ${metric("RAM", dev.ramLoad, `${U.gb((dev.ram * dev.ramLoad) / 100)} из ${dev.ram} ГБ`)}
            ${metric("Диск", diskPct(dev), `${U.gb(dev.diskUsed)} из ${U.gb(dev.diskTotal)}`)}
          </div>
        </div>
        <div class="card mt-16" style="overflow:hidden">
          <div class="spec-list">
            ${specRow("Процессор", dev.cpuModel)}
            ${specRow("Ядра / потоки", dev.cores)}
            ${specRow("ОЗУ", dev.ram + " ГБ · " + dev.ramType)}
            ${specRow("MAC-адрес", dev.mac, true)}
            ${specRow("Пользователь", dev.user)}
            ${specRow("Аптайм", U.uptimeStr(dev.uptimeMinNow))}
          </div>
        </div>
        <div class="mt-16" style="display:flex;align-items:center;gap:8px;font-size:11.5px;color:var(--txt-3)">
          ${icon("clock")} Последний пакет: ${lastSeen(dev)} · агент ${dev.agent}
        </div>`,
      foot: `<a class="btn primary grow" href="#/devices/${dev.name}" style="justify-content:center">${icon(
        "external"
      )} Открыть карточку</a>
      <a class="btn ghost" href="#/events">${icon("activity")} События</a>`,
    });
  }

  function metric(label, value, sub) {
    const c = stage(value);
    return `<div class="metric">
      <span class="metric-l">${label}</span>
      <span class="progress thin ${c}" style="margin:0"><span style="width:${Math.min(100, value)}%"></span></span>
      <span class="metric-v ${c === "ok" ? "" : c}">${value}%</span>
    </div>
    ${sub ? `<div style="font-size:10.5px;color:var(--txt-4);margin:-4px 0 2px 42px">${sub}</div>` : ""}`;
  }

  function specRow(k, v, mono) {
    return `<div class="spec-row"><span class="spec-k">${k}</span><span class="spec-v ${
      mono ? "mono" : ""
    }">${v}</span></div>`;
  }

  function kpi(o) {
    const tone = { blue: "#5B8CFF", green: "#3BD68B", red: "#FF5F6D", amber: "#F5B544" }[o.tone] || "#5B8CFF";
    return `<div class="kpi" ${o.id ? 'id="' + o.id + '"' : ""} style="--kpi-tone:${tone}">
      <div class="kpi-top">
        <span class="kpi-label">${o.label}</span>
        <span class="kpi-ico ${o.tone || ""}">${icon(o.ico)}</span>
      </div>
      <div class="kpi-val">${o.value}${o.unit ? `<small>${o.unit}</small>` : ""}</div>
      <div class="kpi-foot">
        ${o.delta ? `<span class="delta ${o.dir || "up"}">${icon(o.dir === "down" ? "arrowDown" : "arrowUp")}${o.delta}</span>` : ""}
        <span class="kpi-note">${o.note || ""}</span>
      </div>
      <div class="kpi-spark chart" data-spark="${o.spark}" data-spark-color="${o.sparkColor || "#5B8CFF"}"></div>
    </div>`;
  }

  /* ================================================================ OVERVIEW */
  V.overview = {
    render() {
      const s = LP.stats(LP.DEVICES);
      const range = "24h";
      return `
      <div class="page-head">
        <div class="page-head-main">
          <h1 class="page-title">Обзор <span class="chip info" style="height:22px;font-size:11px">live</span></h1>
          <p class="page-sub">${LP.LAB.org} · ${LP.LAB.building}. Сводная статистика по ${s.total} компьютерам, нагрузке и событиям.</p>
        </div>
        <div class="page-actions">
          <button class="btn ghost" type="button" id="ovRefresh">${icon("refresh")} Обновить</button>
          <a class="btn primary" href="#/reports">${icon("download")} Экспорт отчёта</a>
        </div>
      </div>

      <div class="kpi-grid">
        ${kpi({
          id: "kpiTotal",
          label: "Всего компьютеров",
          value: s.total,
          ico: "monitor",
          tone: "blue",
          delta: "+2",
          dir: "up",
          note: "за месяц",
          spark: seq("total", 18, 60, 26, 30, 95),
          sparkColor: "#5B8CFF",
        })}
        ${kpi({
          id: "kpiOnline",
          label: "В сети",
          value: s.online,
          ico: "wifi",
          tone: "green",
          delta: "+3",
          dir: "up",
          note: `${Math.round((s.online / s.total) * 100)}% парка`,
          spark: seq("online", 18, 70, 22, 40, 98),
          sparkColor: "#3BD68B",
        })}
        ${kpi({
          id: "kpiOff",
          label: "Offline",
          value: s.off,
          ico: "wifiOff",
          tone: "red",
          delta: "2",
          dir: "down",
          note: "нет связи 1–12 ч",
          spark: seq("off", 18, 20, 30, 2, 60),
          sparkColor: "#FF5F6D",
        })}
        ${kpi({
          id: "kpiWarn",
          label: "Предупреждения",
          value: s.warn,
          ico: "alert",
          tone: "amber",
          delta: "+1",
          dir: "up",
          note: "требуют внимания: " + s.attention,
          spark: seq("warn", 18, 30, 28, 5, 70),
          sparkColor: "#F5B544",
        })}
      </div>

      <div class="dash-cols">
        <div class="dash-col">
          <div class="card chart-card">
            <div class="chart-toolbar">
              <div style="min-width:0">
                <div class="card-title">Общая нагрузка</div>
                <div class="card-sub">Средние показатели по активному парку</div>
              </div>
              <div class="seg" id="rangeSeg" style="margin-left:auto">
                <button class="on" data-range="24h" type="button">24 часа</button>
                <button data-range="7d" type="button">7 дней</button>
                <button data-range="30d" type="button">30 дней</button>
              </div>
            </div>
            <div class="chart-stats">
              <div class="chart-stat">
                <div class="cs-l"><i style="background:#5B8CFF"></i>CPU</div>
                <div class="cs-v" id="cpuNow">${s.avgCpu}<em>%</em></div>
                <div class="cs-d">среднее по парку</div>
              </div>
              <div class="chart-stat">
                <div class="cs-l"><i style="background:#A78BFA"></i>RAM</div>
                <div class="cs-v" id="ramNow">${s.avgRam}<em>%</em></div>
                <div class="cs-d">среднее по парку</div>
              </div>
              <div class="chart-stat" style="margin-left:auto">
                <div class="cs-l">Пик за период</div>
                <div class="cs-v" id="peakNow">92<em>%</em></div>
                <div class="cs-d">CPU · сегодня 13:40</div>
              </div>
            </div>
            <div class="card-body">
              <div class="chart" id="loadChart"></div>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <div style="min-width:0">
                <div class="card-title">Карта компьютеров</div>
                <div class="card-sub">Раскладка по аудиториям · нажмите на плитку для быстрого просмотра</div>
              </div>
              <div class="card-tools">
                <a class="link" href="#/devices">Таблицей ${icon("chevronRight")}</a>
              </div>
            </div>
            <div class="heat mt-16" id="heat"></div>
            <div class="heat-legend">
              <span><i style="background:#3BD68B"></i>Online</span>
              <span><i style="background:#F5B544"></i>Warning</span>
              <span><i style="background:#FF5F6D"></i>Offline</span>
              <span style="margin-left:auto">Высота полосы = загрузка CPU</span>
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Последние события</div>
                <div class="card-sub">Журнал изменений состояния</div>
              </div>
              <div class="card-tools"><a class="link" href="#/events">Все события ${icon("chevronRight")}</a></div>
            </div>
            <div class="tbl-wrap">
              <table class="tbl compact">
                <tbody id="ovEvents"></tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="dash-col">
          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Статусы устройств</div>
                <div class="card-sub">Текущее состояние парка</div>
              </div>
            </div>
            <div class="donut-wrap">
              <div style="position:relative;width:170px;height:170px">
                <div class="chart" id="statusDonut" style="position:absolute;inset:0"></div>
                <div class="donut-center">
                  <span class="dc-v" id="donutTotal">${s.total}</span>
                  <span class="dc-l">устройств</span>
                </div>
              </div>
            </div>
            <div class="donut-legend" id="donutLegend"></div>
            <div style="padding:12px 18px 16px;display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);margin-top:6px">
              <span class="pulse-dot" style="color:var(--ok)"></span>
              <span style="font-size:11.5px;color:var(--txt-3)">Средний аптайм парка</span>
              <span class="mono" style="margin-left:auto;font-size:12px;color:#E4EAF3">4 д 6 ч</span>
            </div>
          </div>

          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Требуют внимания</div>
                <div class="card-sub">Отклонения от порогов</div>
              </div>
              <div class="card-tools"><span class="chip warn" id="attCount">${s.attention}</span></div>
            </div>
            <div class="att-list" id="attList" style="margin-top:6px"></div>
          </div>

          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Сеть лаборатории</div>
                <div class="card-sub">Суммарный трафик агентов</div>
              </div>
            </div>
            <div class="net-tiles" style="margin-top:12px;border-radius:0">
              <div class="net-tile">
                <div class="nt-l">${icon("download")} Входящий</div>
                <div class="nt-v" id="netDown">42,6<em>Мбит/с</em></div>
              </div>
              <div class="net-tile">
                <div class="nt-l">${icon("upload")} Исходящий</div>
                <div class="nt-v" id="netUp">8,4<em>Мбит/с</em></div>
              </div>
            </div>
            <div class="card-body" style="padding:8px 14px 10px">
              <div class="chart" id="netChart"></div>
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Топ по загрузке CPU</div>
                <div class="card-sub">Активные устройства</div>
              </div>
              <div class="card-tools"><a class="link" href="#/devices">Все ${icon("chevronRight")}</a></div>
            </div>
            <div class="card-body" style="padding-top:6px" id="topCpu"></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head with-border">
          <div>
            <div class="card-title">Аудитории</div>
            <div class="card-sub">Сводка по помещениям лаборатории</div>
          </div>
          <div class="card-tools">
            <span class="chip plain">${icon("building")} ${LP.ROOMS.length} помещения</span>
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th>Аудитория</th>
                <th>Устройства</th>
                <th>В сети</th>
                <th>Предупреждения</th>
                <th>Offline</th>
                <th style="width:210px">Средняя нагрузка CPU</th>
                <th>Состояние</th>
              </tr>
            </thead>
            <tbody id="roomsBody"></tbody>
          </table>
        </div>
      </div>`;
    },

    mount(root, ctx) {
      const state = { range: "24h", tick: 0 };
      let series = LP.rangeSeries(state.range);

      const drawChart = (animate) => {
        LP.Charts.area(root.querySelector("#loadChart"), {
          labels: series.labels,
          series: [
            { name: "CPU", data: series.cpu, color: "#5B8CFF", areaOpacity: 0.3 },
            { name: "RAM", data: series.ram, color: "#A78BFA", areaOpacity: 0.18 },
          ],
          height: 244,
          yMax: 100,
          yTicks: 4,
          xStep: 6,
          animate: animate,
          tipFmt: (v) => v + "%",
        });
      };

      const drawDonut = () => {
        const s = LP.stats(LP.DEVICES);
        LP.Charts.donut(root.querySelector("#statusDonut"), {
          size: 170,
          stroke: 14,
          data: [
            { label: "В сети", value: s.online - s.warn, color: "#3BD68B" },
            { label: "Предупреждение", value: s.warn, color: "#F5B544" },
            { label: "Offline", value: s.off, color: "#FF5F6D" },
          ],
        });
        root.querySelector("#donutTotal").textContent = s.total;
        root.querySelector("#donutLegend").innerHTML = [
          { name: "В сети", v: s.online - s.warn, c: "#3BD68B" },
          { name: "Предупреждение", v: s.warn, c: "#F5B544" },
          { name: "Offline", v: s.off, c: "#FF5F6D" },
        ]
          .map(
            (r) => `<div class="dl-row">
              <i style="background:${r.c}"></i>
              <span class="dl-name">${r.name}</span>
              <span class="dl-val">${r.v}</span>
              <span class="dl-pct">${Math.round((r.v / s.total) * 100)}%</span>
            </div>`
          )
          .join("");
      };

      const drawSparks = () => {
        root.querySelectorAll("[data-spark]").forEach((n) => {
          const data = seq(n.dataset.spark + "-s", 22, 60, 18, 20, 95);
          LP.Charts.sparkline(n, { data, color: n.dataset.sparkColor, height: 44 });
        });
      };

      const renderHeat = () => {
        root.querySelector("#heat").innerHTML = LP.DEVICES.map((d) => {
          const s = stOf(d);
          return `<button class="heat-tile ${s.tone}" data-dev="${d.name}" type="button"
            title="${d.name} · ${d.ip} · CPU ${d.cpu}% · RAM ${d.ramLoad}%">
            <span class="ht-dot"></span>
            <span class="ht-name">${shortName(d.name)}</span>
            <span class="ht-bar" style="width:${d.cpu}%;background:${
            d.status === "offline" ? "#59616E" : d.status === "warning" ? "#F5B544" : "#3BD68B"
          }"></span>
          </button>`;
        }).join("");
        root.querySelectorAll("[data-dev]").forEach((n) =>
          n.addEventListener("click", () => quickView(LP.DEVICES.find((d) => d.name === n.dataset.dev)))
        );
      };

      const renderAttention = () => {
        const list = LP.DEVICES.filter((d) => d.status !== "online")
          .sort((a, b) => {
            if (a.status !== b.status) return a.status === "offline" ? -1 : 1;
            return b.cpu + b.ramLoad - (a.cpu + a.ramLoad);
          })
          .slice(0, 4);
        root.querySelector("#attList").innerHTML = list
          .map((d) => {
            const off = d.status === "offline";
            const reason = off
              ? `Нет связи · ${U.ago(d.lastSeen)}`
              : d.cpu >= 85
              ? `Загрузка CPU ${d.cpu}%`
              : d.ramLoad >= 85
              ? `Использование RAM ${d.ramLoad}%`
              : d.temp >= 78
              ? `Температура ${d.temp} °C`
              : `Заполнение диска ${d.disk}%`;
            const val = off ? "—" : d.cpu >= 85 ? d.cpu + "%" : d.ramLoad >= 85 ? d.ramLoad + "%" : d.disk + "%";
            return `<div class="att-item" data-dev="${d.name}">
              <span class="att-ico ${off ? "bad" : "warn"}">${icon(off ? "wifiOff" : "alert")}</span>
              <span class="att-main">
                <span class="att-name"><span class="mono">${d.name}</span></span>
                <span class="att-reason">${reason}</span>
              </span>
              <span class="att-right">
                <span class="att-val ${off ? "bad" : ""}">${val}</span>
                <span class="cell-bar" style="min-width:52px"><span class="track"><span class="fill ${
                  off ? "bad" : "warn"
                }" style="width:${off ? 100 : Math.min(100, d.cpu >= 85 ? d.cpu : d.ramLoad)}%"></span></span></span>
              </span>
            </div>`;
          })
          .join("");
        root.querySelectorAll("#attList [data-dev]").forEach((n) =>
          n.addEventListener("click", () => quickView(LP.DEVICES.find((d) => d.name === n.dataset.dev)))
        );
      };

      const renderTopCpu = () => {
        const items = LP.DEVICES.slice()
          .sort((a, b) => b.cpu - a.cpu)
          .slice(0, 5)
          .map((d) => ({
            id: d.name,
            label: d.name,
            value: d.cpu,
            color:
              d.status === "offline"
                ? "linear-gradient(90deg,#4A525E,#6A7382)"
                : d.status === "warning"
                ? "linear-gradient(90deg,#D69526,#F5B544)"
                : "linear-gradient(90deg,#3F6FE8,#7BA4FF)",
          }));
        LP.Charts.hbars(root.querySelector("#topCpu"), { items, max: 100 });
        root.querySelectorAll("#topCpu .hb-row").forEach((n) =>
          n.addEventListener("click", () => quickView(LP.DEVICES.find((d) => d.name === n.dataset.id)))
        );
      };

      const renderEvents = () => {
        root.querySelector("#ovEvents").innerHTML = LP.EVENTS.slice(0, 6)
          .map((e) => {
            const m = LP.TYPE_META[e.type];
            return `<tr class="clickable" data-dev="${e.dev}">
              <td class="t-num" style="width:64px">${U.timeHM(e.opened)}</td>
              <td class="t-strong" style="width:118px"><span class="mono" style="font-size:12px">${e.dev}</span></td>
              <td style="width:104px"><span class="chip ${m.chip}"><span class="dot"></span>${m.label}</span></td>
              <td class="t-muted"><span class="ev-desc">${icon(m.icon)}${e.title}</span></td>
            </tr>`;
          })
          .join("");
        root.querySelectorAll("#ovEvents tr").forEach((n) =>
          n.addEventListener("click", () => (location.hash = "/devices/" + n.dataset.dev))
        );
      };

      const renderRooms = () => {
        root.querySelector("#roomsBody").innerHTML = LP.roomStats()
          .map((r) => {
            const bad = r.off > 0;
            const warn = r.warn > 0;
            const st = bad ? "bad" : warn ? "warn" : "ok";
            const label = bad ? "Есть offline" : warn ? "Предупреждения" : "В норме";
            return `<tr>
              <td class="t-strong">${r.room}</td>
              <td class="t-num">${r.total}</td>
              <td class="t-num">${r.online}</td>
              <td>${r.warn ? `<span class="chip warn">${r.warn}</span>` : `<span class="t-num t-muted">0</span>`}</td>
              <td>${r.off ? `<span class="chip bad">${r.off}</span>` : `<span class="t-num t-muted">0</span>`}</td>
              <td>${bar(r.avgCpu)}</td>
              <td><span class="chip ${st}"><span class="dot"></span>${label}</span></td>
            </tr>`;
          })
          .join("");
      };

      const renderKpis = () => {
        const s = LP.stats(LP.DEVICES);
        root.querySelector("#kpiTotal .kpi-val").firstChild.nodeValue = String(s.total);
        root.querySelector("#kpiOnline .kpi-val").firstChild.nodeValue = String(s.online);
        root.querySelector("#kpiOff .kpi-val").firstChild.nodeValue = String(s.off);
        root.querySelector("#kpiWarn .kpi-val").firstChild.nodeValue = String(s.warn);
        const cp = root.querySelector("#cpuNow");
        const rp = root.querySelector("#ramNow");
        if (cp) cp.childNodes[0].nodeValue = String(s.avgCpu);
        if (rp) rp.childNodes[0].nodeValue = String(s.avgRam);
        const ac = root.querySelector("#attCount");
        if (ac) ac.textContent = s.attention;
      };

      const redrawChart = () => {
        LP.Charts.area(root.querySelector("#loadChart"), {
          labels: series.labels,
          series: [
            { name: "CPU", data: series.cpu, color: "#5B8CFF", areaOpacity: 0.3 },
            { name: "RAM", data: series.ram, color: "#A78BFA", areaOpacity: 0.18 },
          ],
          height: 244,
          yMax: 100,
          yTicks: 4,
          xStep: 6,
          animate: false,
          tipFmt: (v) => v + "%",
        });
      };

      drawSparks();
      drawChart(true);
      drawDonut();
      renderHeat();
      renderAttention();
      renderTopCpu();
      renderEvents();
      renderRooms();

      LP.Charts.columns(root.querySelector("#netChart"), {
        data: [12, 9, 6, 4, 3, 5, 11, 24, 38, 46, 52, 49, 44, 51, 58, 61, 57, 48, 39, 31, 24, 18, 15, 13],
        labels: ["00", "04", "08", "12", "16", "20", "24"],
        height: 74,
        color: "#2ED3E8",
        labelAxis: true,
      });

      root.querySelector("#rangeSeg").addEventListener("click", (e) => {
        const b = e.target.closest("[data-range]");
        if (!b) return;
        root.querySelectorAll("#rangeSeg button").forEach((x) => x.classList.toggle("on", x === b));
        state.range = b.dataset.range;
        series = LP.rangeSeries(state.range);
        drawChart(true);
      });

      root.querySelector("#ovRefresh").addEventListener("click", () => {
        LP.liveTick();
        LP.toast({ type: "ok", title: "Данные обновлены", text: "Показатели получены со всех агентов.", duration: 3500 });
      });

      this.onTick = (r) => {
        state.tick++;
        renderKpis();
        if (state.tick % 5 === 0) {
          renderHeat();
          renderAttention();
          renderTopCpu();
          renderRooms();
          drawDonut();
        }
        if (state.tick % 10 === 0) {
          const s = LP.stats(LP.DEVICES);
          series.cpu.push(s.avgCpu);
          series.cpu.shift();
          series.ram.push(s.avgRam);
          series.ram.shift();
          redrawChart();
        }
      };
      ctx.onLeave(() => {
        this.onTick = null;
      });
    },
  };

  /* =============================================================== EQUIPMENT */
  const devicesState = {
    view: "cards",
    q: "",
    status: "all",
    room: "all",
    sort: "cpu",
  };

  function filteredDevices() {
    let list = LP.DEVICES.slice();
    const q = devicesState.q.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.ip.includes(q) ||
          (d.user || "").toLowerCase().includes(q) ||
          d.os.name.toLowerCase().includes(q)
      );
    }
    if (devicesState.status !== "all") list = list.filter((d) => d.status === devicesState.status);
    if (devicesState.room !== "all") list = list.filter((d) => d.room === devicesState.room);
    const s = devicesState.sort;
    list.sort((a, b) => {
      if (s === "cpu") return b.cpu - a.cpu;
      if (s === "ram") return b.ramLoad - a.ramLoad;
      if (s === "disk") return b.disk - a.disk;
      if (s === "name") return a.name.localeCompare(b.name);
      if (s === "status") {
        const rank = { offline: 0, warning: 1, online: 2 };
        return rank[a.status] - rank[b.status] || a.name.localeCompare(b.name);
      }
      return 0;
    });
    return list;
  }

  function deviceCard(d) {
    const s = stOf(d);
    return `<article class="dev-card" data-dev="${d.name}" tabindex="0">
      <div class="dev-head">
        <span class="dev-status ${s.dot}"></span>
        <div class="dev-id">
          <div class="dev-name">${d.name}</div>
          <div class="dev-meta"><span>${d.ip}</span><span class="sp">·</span><span>${d.room}</span></div>
        </div>
        <button class="dev-kebab" data-kebab="${d.name}" type="button" aria-label="Действия">${icon("more")}</button>
      </div>
      <div class="dev-os">${icon(d.os.family === "win" ? "monitor" : "terminal")}${d.os.name} ${d.os.build}</div>
      <div class="metrics">
        ${metric("CPU", d.cpu)}
        ${metric("RAM", d.ramLoad)}
        ${metric("ДИСК", d.disk)}
      </div>
      <div class="dev-foot">
        <span class="u">${icon("user")}<span>${d.user}</span></span>
        <span class="dot-sep"></span>
        <span class="u">${icon("clock")}<span>${d.status === "offline" ? U.ago(d.lastSeen) : U.uptimeStr(d.uptimeMinNow)}</span></span>
        <span class="right mono" style="color:${d.netDown > 0 ? "var(--txt-3)" : "var(--txt-4)"}">${num1(d.netDown)}↓</span>
      </div>
    </article>`;
  }

  function devicesTable(list) {
    return `<div class="tbl-wrap">
      <table class="tbl">
        <thead>
          <tr>
            <th class="sortable ${devicesState.sort === "name" ? "sorted" : ""}" data-sort="name">Компьютер<span class="sort-ind">↑</span></th>
            <th>Аудитория</th>
            <th>ОС</th>
            <th class="sortable ${devicesState.sort === "cpu" ? "sorted" : ""}" data-sort="cpu" style="width:150px">CPU<span class="sort-ind">↓</span></th>
            <th class="sortable ${devicesState.sort === "ram" ? "sorted" : ""}" data-sort="ram" style="width:150px">RAM<span class="sort-ind">↓</span></th>
            <th class="sortable ${devicesState.sort === "disk" ? "sorted" : ""}" data-sort="disk" style="width:150px">Диск<span class="sort-ind">↓</span></th>
            <th>Аптайм</th>
            <th class="sortable ${devicesState.sort === "status" ? "sorted" : ""}" data-sort="status">Статус<span class="sort-ind">↑</span></th>
            <th style="width:40px"></th>
          </tr>
        </thead>
        <tbody>
          ${list
            .map((d) => {
              const s = stOf(d);
              return `<tr class="clickable" data-dev="${d.name}">
                <td>
                  <div class="row" style="gap:8px">
                    <span class="dev-status ${s.dot}" style="margin-top:0"></span>
                    <span>
                      <span class="t-strong mono" style="font-size:12.3px;display:block">${d.name}</span>
                      <span class="mono dim" style="font-size:11px">${d.ip}</span>
                    </span>
                  </div>
                </td>
                <td class="t-muted">${d.room}</td>
                <td class="t-muted" style="font-size:12px">${d.os.name} <span class="dim">${d.os.build.split(" · ")[0]}</span></td>
                <td>${bar(d.cpu)}</td>
                <td>${bar(d.ramLoad)}</td>
                <td>${bar(d.disk)}</td>
                <td class="t-num">${d.status === "offline" ? "—" : U.uptimeStr(d.uptimeMinNow)}</td>
                <td>${statusChip(d)}</td>
                <td><button class="dev-kebab" type="button" data-kebab="${d.name}" aria-label="Действия">${icon("more")}</button></td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>`;
  }

  V.devices = {
    render() {
      const counts = {
        all: LP.DEVICES.length,
        online: LP.DEVICES.filter((d) => d.status === "online").length,
        warning: LP.DEVICES.filter((d) => d.status === "warning").length,
        offline: LP.DEVICES.filter((d) => d.status === "offline").length,
      };
      return `
      <div class="page-head">
        <div class="page-head-main">
          <h1 class="page-title">Оборудование</h1>
          <p class="page-sub">Все компьютеры лаборатории, текущая нагрузка и быстрый доступ к карточке устройства.</p>
        </div>
        <div class="page-actions">
          <div class="btn-group" id="viewToggle">
            <button type="button" data-view="cards" class="${devicesState.view === "cards" ? "on" : ""}">${icon("grid")}Плитки</button>
            <button type="button" data-view="table" class="${devicesState.view === "table" ? "on" : ""}">${icon("table")}Таблица</button>
          </div>
          <a class="btn ghost" href="#/reports">${icon("download")} Экспорт</a>
        </div>
      </div>

      <div class="card toolbar" style="margin-bottom:14px">
        <div class="search-inp">
          ${icon("search")}
          <input type="text" id="devSearch" placeholder="Поиск по имени, IP, пользователю" value="${devicesState.q}" />
          <button class="clear ${devicesState.q ? "" : "hide"}" id="devClear" type="button">${icon("x")}</button>
        </div>
        <div class="chips-row" id="statusChips">
          <button class="fchip ${devicesState.status === "all" ? "on" : ""}" data-status="all" type="button">Все<span class="n">${counts.all}</span></button>
          <button class="fchip ${devicesState.status === "online" ? "on" : ""}" data-status="online" type="button"><span class="dot ok"></span>В сети<span class="n">${counts.online}</span></button>
          <button class="fchip ${devicesState.status === "warning" ? "on" : ""}" data-status="warning" type="button"><span class="dot warn"></span>Warning<span class="n">${counts.warning}</span></button>
          <button class="fchip ${devicesState.status === "offline" ? "on" : ""}" data-status="offline" type="button"><span class="dot bad"></span>Offline<span class="n">${counts.offline}</span></button>
        </div>
        <span class="toolbar-sep"></span>
        <select class="select" id="roomSel">
          <option value="all">Все аудитории</option>
          ${LP.ROOMS.map((r) => `<option value="${r}" ${devicesState.room === r ? "selected" : ""}>${r}</option>`).join("")}
        </select>
        <select class="select" id="sortSel">
          <option value="cpu" ${devicesState.sort === "cpu" ? "selected" : ""}>Сортировка: CPU</option>
          <option value="ram" ${devicesState.sort === "ram" ? "selected" : ""}>Сортировка: RAM</option>
          <option value="disk" ${devicesState.sort === "disk" ? "selected" : ""}>Сортировка: диск</option>
          <option value="name" ${devicesState.sort === "name" ? "selected" : ""}>Сортировка: имя</option>
          <option value="status" ${devicesState.sort === "status" ? "selected" : ""}>Сортировка: статус</option>
        </select>
        <span class="toolbar-count" id="devCount"></span>
      </div>

      <div id="devList"></div>`;
    },

    mount(root) {
      const list = root.querySelector("#devList");

      const paint = () => {
        const data = filteredDevices();
        document.getElementById("devCount").innerHTML = `Показано <b>${data.length}</b> из ${LP.DEVICES.length}`;
        if (!data.length) {
          list.innerHTML = `<div class="card empty">${icon("search")}<b>Ничего не найдено</b>Измените запрос или сбросьте фильтры.</div>`;
          return;
        }
        if (devicesState.view === "cards") {
          list.innerHTML = `<div class="dev-grid">${data.map(deviceCard).join("")}</div>`;
        } else {
          list.innerHTML = `<div class="card" style="overflow:hidden">${devicesTable(data)}</div>`;
        }
        list.querySelectorAll("[data-dev]").forEach((n) => {
          n.addEventListener("click", (e) => {
            if (e.target.closest("[data-kebab]")) return;
            location.hash = "/devices/" + n.dataset.dev;
          });
          if (n.classList.contains("dev-card")) {
            n.addEventListener("keydown", (e) => {
              if (e.key === "Enter") location.hash = "/devices/" + n.dataset.dev;
            });
          }
        });
        list.querySelectorAll("[data-kebab]").forEach((b) =>
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            quickView(LP.DEVICES.find((d) => d.name === b.dataset.kebab));
          })
        );
        list.querySelectorAll("th[data-sort]").forEach((th) =>
          th.addEventListener("click", () => {
            devicesState.sort = th.dataset.sort;
            const sel = document.getElementById("sortSel");
            if (sel) sel.value = devicesState.sort;
            paint();
          })
        );
      };

      paint();

      root.querySelector("#devSearch").addEventListener("input", (e) => {
        devicesState.q = e.target.value;
        root.querySelector("#devClear").classList.toggle("hide", !devicesState.q);
        paint();
      });
      root.querySelector("#devClear").addEventListener("click", () => {
        devicesState.q = "";
        root.querySelector("#devSearch").value = "";
        root.querySelector("#devClear").classList.add("hide");
        paint();
      });
      root.querySelector("#statusChips").addEventListener("click", (e) => {
        const b = e.target.closest("[data-status]");
        if (!b) return;
        devicesState.status = b.dataset.status;
        root.querySelectorAll("#statusChips .fchip").forEach((c) => c.classList.toggle("on", c === b));
        paint();
      });
      root.querySelector("#roomSel").addEventListener("change", (e) => {
        devicesState.room = e.target.value;
        paint();
      });
      root.querySelector("#sortSel").addEventListener("change", (e) => {
        devicesState.sort = e.target.value;
        paint();
      });
      root.querySelector("#viewToggle").addEventListener("click", (e) => {
        const b = e.target.closest("[data-view]");
        if (!b) return;
        devicesState.view = b.dataset.view;
        root.querySelectorAll("#viewToggle button").forEach((x) => x.classList.toggle("on", x === b));
        paint();
      });
    },
  };

  /* ============================================================ DEVICE CARD */
  V.device = {
    render(ctx) {
      const dev = LP.DEVICES.find((d) => d.name === ctx.param);
      if (!dev) {
        return `<div class="card empty">${icon("monitor")}<b>Устройство не найдено</b>
          <a class="link" href="#/devices">← Вернуться к списку</a></div>`;
      }
      const s = stOf(dev);
      const devEvents = LP.EVENTS.filter((e) => e.dev === dev.name).slice(0, 5);
      const disk = dev.disks[0];
      return `
      <div style="margin-bottom:14px">
        <a class="link" href="#/devices" style="color:var(--txt-3)">${icon("arrowLeft")} Оборудование</a>
      </div>
      <div class="device-hd">
        <div style="min-width:0">
          <div class="device-title-row">
            <span class="dev-status ${s.dot}" style="margin-top:0;width:9px;height:9px"></span>
            <h1 class="device-title">${dev.name}</h1>
            ${statusChip(dev)}
            <span class="chip plain">${icon("building")} ${dev.room}</span>
          </div>
          <div class="device-meta">
            <span class="mono">${dev.ip}</span><span class="sp">·</span>
            <span class="mono">${dev.mac}</span><span class="sp">·</span>
            <span>${dev.os.name} ${dev.os.build}</span><span class="sp">·</span>
            <span>агент ${dev.agent}</span>
          </div>
        </div>
        <div class="page-actions">
          <a class="btn ghost" href="#/events">${icon("activity")} События</a>
          <button class="btn ghost" type="button" id="devPing">${icon("zap")} Отправить команду</button>
          <button class="btn primary" type="button" id="devRefresh">${icon("refresh")} Обновить</button>
        </div>
      </div>

      <div class="device-grid">
        <div class="device-col">
          <div class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Нагрузка в реальном времени</div>
                <div class="card-sub">Опрос агента каждые 5 секунд · ${dev.status === "offline" ? "нет данных" : "данные актуальны"}</div>
              </div>
              <div class="card-tools">
                <span class="chip ${s.chip}"><span class="dot"></span>${s.label}</span>
              </div>
            </div>
            <div class="gauges" style="margin-top:6px">
              <div class="gauge-cell">
                <div class="chart" id="gCpu"></div>
                <div class="gauge-lbl">CPU</div>
                <div class="gauge-sub" id="gCpuSub">${dev.cores}</div>
              </div>
              <div class="gauge-cell">
                <div class="chart" id="gRam"></div>
                <div class="gauge-lbl">RAM</div>
                <div class="gauge-sub" id="gRamSub">${U.gb((dev.ram * dev.ramLoad) / 100)} / ${dev.ram} ГБ</div>
              </div>
              <div class="gauge-cell">
                <div class="chart" id="gDisk"></div>
                <div class="gauge-lbl">Диск C:</div>
                <div class="gauge-sub" id="gDiskSub">${U.gb(disk.total - disk.used)} свободно</div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Нагрузка за текущую сессию</div>
                <div class="card-sub">Последние 60 минут · шаг 1 минута</div>
              </div>
              <div class="card-tools">
                <div class="legend">
                  <span class="lg"><i style="background:#5B8CFF"></i>CPU</span>
                  <span class="lg"><i style="background:#A78BFA"></i>RAM</span>
                </div>
              </div>
            </div>
            <div class="card-body">
              <div class="chart" id="devChart"></div>
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Накопители</div>
                <div class="card-sub">${dev.disks.length} ${U.plural(dev.disks.length, "том", "тома", "томов")} · ${dev.disks[0].type}</div>
              </div>
            </div>
            <div class="disk-list">
              ${dev.disks
                .map((d) => {
                  const pct = Math.round((d.used / d.total) * 100);
                  const free = d.total - d.used;
                  return `<div class="disk-row">
                    <div class="disk-top">
                      <b>${d.label}</b>
                      <span class="disk-type">${d.fs} · ${U.gb(d.total)}</span>
                      <span class="disk-free ${pct >= 90 ? "low" : ""}">${U.gb(free)} свободно</span>
                    </div>
                    <div class="progress ${stage(pct)}"><span style="width:${pct}%"></span></div>
                    <div style="display:flex;justify-content:space-between;margin-top:5px;font-size:10.5px;color:var(--txt-4)">
                      <span>занято ${U.gb(d.used)}</span><span>${pct}%</span>
                    </div>
                  </div>`;
                })
                .join("")}
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Сеть и температура</div>
                <div class="card-sub">${dev.netSpeed} · ${dev.gateway}</div>
              </div>
            </div>
            <div class="net-tiles" style="border-top:0">
              <div class="net-tile">
                <div class="nt-l">${icon("download")} Входящий</div>
                <div class="nt-v" id="dNetDown">${num1(dev.netDown)}<em>Мбит/с</em></div>
              </div>
              <div class="net-tile">
                <div class="nt-l">${icon("upload")} Исходящий</div>
                <div class="nt-v" id="dNetUp">${num1(dev.netUp)}<em>Мбит/с</em></div>
              </div>
              <div class="net-tile">
                <div class="nt-l">${icon("thermometer")} Температура</div>
                <div class="nt-v" id="dTemp">${dev.temp}<em>°C</em></div>
              </div>
              <div class="net-tile">
                <div class="nt-l">${icon("clock")} Аптайм</div>
                <div class="nt-v" style="font-size:13px">${U.uptimeStr(dev.uptimeMinNow)}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="device-col">
          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">Характеристики</div>
                <div class="card-sub">Постоянные параметры системы</div>
              </div>
            </div>
            <div class="spec-list">
              ${specRow("Операционная система", dev.os.name + " " + dev.os.build)}
              ${specRow("Архитектура", dev.os.arch)}
              ${specRow("Процессор", dev.cpuModel)}
              ${specRow("Ядра / потоки", dev.cores)}
              ${specRow("Оперативная память", dev.ram + " ГБ")}
              ${specRow("Тип памяти", dev.ramType)}
              ${specRow("Видеоадаптер", dev.gpu)}
              ${specRow("Материнская плата", dev.board)}
              ${specRow("Ядро / сборка", dev.kernel, true)}
              ${specRow("IP-адрес", dev.ip, true)}
              ${specRow("MAC-адрес", dev.mac, true)}
              ${specRow("Маска / шлюз", dev.mask + " · " + dev.gateway, true)}
              ${specRow("DNS", dev.dns, true)}
              ${specRow("Пользователь", dev.user)}
              ${specRow("Агент", "v" + dev.agent + " · автообновление")}
            </div>
          </div>

          <div class="card">
            <div class="card-head with-border">
              <div>
                <div class="card-title">События устройства</div>
                <div class="card-sub">${devEvents.length ? "Последние " + devEvents.length : "Нет записей"}</div>
              </div>
              <div class="card-tools"><a class="link" href="#/events">Журнал ${icon("chevronRight")}</a></div>
            </div>
            <div class="timeline">
              ${(devEvents.length
                ? devEvents
                : [
                    {
                      type: "info",
                      title: "Устройство добавлено в мониторинг",
                      opened: dev.lastSeen,
                    },
                  ]
              )
                .map((e) => {
                  const m = LP.TYPE_META[e.type];
                  return `<div class="tl-item">
                    <span class="tl-rail"><span class="tl-dot ${m.chip === "bad" ? "bad" : m.chip === "warn" ? "warn" : "ok"}"></span></span>
                    <span class="tl-body">
                      <span class="tl-txt">${e.title}</span>
                      <span class="tl-time">${U.timeHM(e.opened)} · ${U.dateShort(e.opened)} · ${e.status === "open" ? "активно" : "решено"}</span>
                    </span>
                  </div>`;
                })
                .join("")}
            </div>
          </div>

          <div class="card pad">
            <div class="row" style="gap:10px;margin-bottom:10px">
              <span class="kpi-ico green">${icon("shieldCheck")}</span>
              <div>
                <div style="font-size:13px;font-weight:600">Агент активен</div>
                <div style="font-size:11.5px;color:var(--txt-3)">v${dev.agent} · интервал 5 с</div>
              </div>
              <span class="chip ok" style="margin-left:auto"><span class="dot"></span>OK</span>
            </div>
            <div style="font-size:11.5px;color:var(--txt-3);line-height:1.6">
              Пакет метрик получен ${lastSeen(dev)}. Размер пакета 2,4 КБ, канал TLS 1.3.
            </div>
            <div class="divider"></div>
            <div style="display:flex;align-items:center;gap:8px;font-size:11.5px;color:var(--txt-3)">
              ${icon("clock")} Сессия с ${U.timeHM(new Date(Date.now() - dev.uptimeMinNow * 60000))}
            </div>
          </div>
        </div>
      </div>`;
    },

    mount(root, ctx) {
      const dev = LP.DEVICES.find((d) => d.name === ctx.param);
      if (!dev) return;
      const disk = dev.disks[0];
      const hist = LP.historyFor(dev, 60, 1);
      let tick = 0;

      const drawGauges = () => {
        LP.Charts.gauge(root.querySelector("#gCpu"), { value: dev.cpu, color: "#5B8CFF", size: 124, stroke: 9 });
        LP.Charts.gauge(root.querySelector("#gRam"), { value: dev.ramLoad, color: "#A78BFA", size: 124, stroke: 9 });
        LP.Charts.gauge(root.querySelector("#gDisk"), {
          value: Math.round((disk.used / disk.total) * 100),
          color: "#2ED3E8",
          size: 124,
          stroke: 9,
        });
        // numeric centre labels
        const put = (sel, val) => {
          const host = root.querySelector(sel);
          if (!host) return;
          let lab = host.querySelector(".gv");
          if (!lab) {
            lab = document.createElement("div");
            lab.className = "gv";
            lab.style.cssText =
              "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none";
            lab.innerHTML = `<b style="font-size:23px;font-weight:620;letter-spacing:-.04em;line-height:1.05;color:#F4F7FC;font-variant-numeric:tabular-nums">0</b><span style="font-size:10px;color:var(--txt-3);margin-top:2px;line-height:1">%</span>`;
            host.style.position = "relative";
            host.appendChild(lab);
          }
          lab.querySelector("b").textContent = val;
        };
        put("#gCpu", dev.cpu);
        put("#gRam", dev.ramLoad);
        put("#gDisk", Math.round((disk.used / disk.total) * 100));
        const sub = root.querySelector("#gRamSub");
        if (sub) sub.textContent = `${U.gb((dev.ram * dev.ramLoad) / 100)} / ${dev.ram} ГБ`;
      };

      const drawChart = (animate) => {
        LP.Charts.area(root.querySelector("#devChart"), {
          labels: hist.labels || [],
          series: [
            { name: "CPU", data: hist.cpu, color: "#5B8CFF", areaOpacity: 0.28 },
            { name: "RAM", data: hist.ram, color: "#A78BFA", areaOpacity: 0.16 },
          ],
          height: 208,
          yMax: 100,
          yTicks: 4,
          xStep: 10,
          animate: animate,
          tipFmt: (v) => v + "%",
        });
      };

      // build label list (last 60 minutes)
      hist.labels = [];
      for (let i = hist.cpu.length - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 60000);
        hist.labels.push(U.timeHM(d));
      }

      drawGauges();
      drawChart(true);

      root.querySelector("#devRefresh").addEventListener("click", () => {
        LP.liveTick();
        drawGauges();
        LP.toast({ type: "ok", title: "Метрики получены", text: dev.name + " · пакет 2,4 КБ", duration: 3000 });
      });
      root.querySelector("#devPing").addEventListener("click", () => {
        LP.toast({
          type: "info",
          title: "Команда отправлена",
          text: "Агент " + dev.name + " подтвердит получение в течение 5 секунд.",
          duration: 4000,
        });
      });

      this.onTick = () => {
        tick++;
        const sp = root.querySelector("#dNetDown");
        if (sp) sp.innerHTML = `${num1(dev.netDown)}<em>Мбит/с</em>`;
        const up = root.querySelector("#dNetUp");
        if (up) up.innerHTML = `${num1(dev.netUp)}<em>Мбит/с</em>`;
        const tp = root.querySelector("#dTemp");
        if (tp) tp.innerHTML = `${dev.temp}<em>°C</em>`;
        if (tick % 2 === 0) {
          hist.cpu.push(dev.cpu);
          hist.cpu.shift();
          hist.ram.push(dev.ramLoad);
          hist.ram.shift();
          drawGauges();
          drawChart(false);
        }
      };
      ctx.onLeave(() => {
        this.onTick = null;
      });
    },
  };
})();



