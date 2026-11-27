/* ==========================================================================
   LabPulse — demo data layer
   Deterministic mock dataset for the monitoring console prototype.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------- utilities */
  // deterministic PRNG so charts look identical between reloads
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  const NOW = new Date();

  const pad = (n) => String(n).padStart(2, "0");

  function timeHM(d) {
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function timeHMS(d) {
    return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function dateShort(d) {
    const months = [
      "янв", "фев", "мар", "апр", "мая", "июн",
      "июл", "авг", "сен", "окт", "ноя", "дек",
    ];
    return d.getDate() + " " + months[d.getMonth()];
  }

  function ago(date) {
    const s = Math.max(0, Math.round((NOW - date) / 1000));
    if (s < 10) return "только что";
    if (s < 60) return s + " с назад";
    const m = Math.round(s / 60);
    if (m < 60) return m + " " + plural(m, "минуту", "минуты", "минут") + " назад";
    const h = Math.round(m / 60);
    if (h < 24) return h + " " + plural(h, "час", "часа", "часов") + " назад";
    const d = Math.round(h / 24);
    return d + " " + plural(d, "день", "дня", "дней") + " назад";
  }

  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }

  function uptimeStr(min) {
    if (min == null) return "—";
    const d = Math.floor(min / 1440);
    const h = Math.floor((min % 1440) / 60);
    const m = Math.round(min % 60);
    if (d > 0) return d + " " + plural(d, "д", "д", "д") + " " + h + " ч";
    if (h > 0) return h + " ч " + pad(m) + " мин";
    return m + " мин";
  }

  function gb(v) {
    if (v >= 1024) return (v / 1024).toFixed(2).replace(".", ",") + " ТБ";
    return Math.round(v) + " ГБ";
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  /* ------------------------------------------------------------------ meta */
  const LAB = {
    product: "LabPulse",
    tagline: "Мониторинг рабочей среды",
    org: "Лаборатория вычислительной техники",
    building: "Корпус B · ауд. 101–104",
    version: "1.4.2",
    session: {
      name: "Александр Носов",
      initials: "АН",
      role: "Администратор",
      email: "a.nosov@lab.local",
    },
  };

  /* --------------------------------------------------------------- devices */
  // name, room, ip, os, cpu, cores, ramGB, disks, status, user, temps
  const SPECS = [
    // Каб. 101
    ["PC-LAB-01", "Каб. 101", "10.10.1.11", "win11", "Intel Core i5-12400", "6 / 12", 16, 476, 212, "online", "n.sokolova", 46, 744],
    ["PC-LAB-02", "Каб. 101", "10.10.1.12", "win11", "Intel Core i5-12400", "6 / 12", 16, 476, 341, "online", "i.petrov", 49, 168],
    ["PC-LAB-03", "Каб. 101", "10.10.1.13", "win11", "Intel Core i5-12400", "6 / 12", 16, 476, 128, "online", "m.ivanova", 43, 912],
    ["PC-LAB-04", "Каб. 101", "10.10.1.14", "win11", "Intel Core i5-12400", "6 / 12", 16, 476, 402, "warning", "d.kuznetsov", 71, 96],
    ["PC-LAB-05", "Каб. 101", "10.10.1.15", "win11", "AMD Ryzen 5 5600", "6 / 12", 32, 953, 210, "online", "e.orlova", 51, 288],
    ["PC-LAB-06", "Каб. 101", "10.10.1.16", "ubuntu", "AMD Ryzen 5 5600", "6 / 12", 32, 953, 641, "online", "lab-shared", 54, 1320],
    // Каб. 102
    ["PC-LAB-07", "Каб. 102", "10.10.1.21", "win11", "Intel Core i7-13700", "16 / 24", 32, 953, 512, "online", "a.fedorov", 55, 61],
    ["PC-LAB-08", "Каб. 102", "10.10.1.22", "win11", "Intel Core i7-13700", "16 / 24", 32, 953, 388, "offline", "v.morozov", 0, 0],
    ["PC-LAB-09", "Каб. 102", "10.10.1.23", "win11", "Intel Core i5-12400", "6 / 12", 16, 476, 220, "online", "t.volkova", 48, 405],
    ["PC-LAB-10", "Каб. 102", "10.10.1.24", "win11", "Intel Core i5-12400", "6 / 12", 16, 476, 191, "online", "s.lebedev", 44, 233],
    ["PC-LAB-11", "Каб. 102", "10.10.1.25", "ubuntu", "Intel Core i5-12400", "6 / 12", 16, 476, 448, "warning", "k.novikova", 58, 517],
    ["PC-LAB-12", "Каб. 102", "10.10.1.26", "win11", "AMD Ryzen 7 5800X", "8 / 16", 32, 1900, 890, "online", "render-node", 63, 79],
    // Каб. 103
    ["PC-LAB-13", "Каб. 103", "10.10.1.31", "win10", "Intel Core i3-10100", "4 / 8", 8, 476, 411, "online", "o.zaytseva", 52, 1102],
    ["PC-LAB-14", "Каб. 103", "10.10.1.32", "win10", "Intel Core i3-10100", "4 / 8", 8, 476, 334, "online", "p.grigoriev", 47, 860],
    ["PC-LAB-15", "Каб. 103", "10.10.1.33", "win11", "Intel Core i5-11400", "6 / 12", 16, 476, 261, "online", "y.romanova", 45, 340],
    ["PC-LAB-16", "Каб. 103", "10.10.1.34", "win11", "Intel Core i5-11400", "6 / 12", 16, 476, 302, "online", "r.belov", 50, 512],
    ["PC-LAB-17", "Каб. 103", "10.10.1.35", "win11", "Intel Core i5-11400", "6 / 12", 16, 476, 355, "warning", "g.titov", 66, 44],
    ["PC-LAB-18", "Каб. 103", "10.10.1.36", "ubuntu", "Intel Core i5-11400", "6 / 12", 16, 476, 240, "online", "lab-shared", 49, 725],
    // Каб. 104
    ["PC-LAB-19", "Каб. 104", "10.10.1.41", "win11", "AMD Ryzen 5 3600", "6 / 12", 16, 476, 183, "offline", "e.smirnov", 0, 0],
    ["PC-LAB-20", "Каб. 104", "10.10.1.42", "win11", "AMD Ryzen 5 3600", "6 / 12", 16, 476, 214, "online", "l.kozlova", 53, 186],
    ["PC-LAB-21", "Каб. 104", "10.10.1.43", "win11", "Intel Core i7-10700", "8 / 16", 32, 953, 430, "online", "n.mikhailov", 56, 1030],
    ["PC-LAB-22", "Каб. 104", "10.10.1.44", "win11", "Intel Core i7-10700", "8 / 16", 32, 953, 611, "warning", "a.karpov", 79, 152],
    // Серверная
    ["SRV-LAB-01", "Серверная", "10.10.2.10", "ubuntu-server", "Intel Xeon E-2336", "6 / 12", 64, 1900, 1204, "online", "system", 58, 4380],
    ["SRV-LAB-02", "Серверная", "10.10.2.11", "ubuntu-server", "Intel Xeon E-2336", "6 / 12", 64, 1900, 1103, "online", "system", 61, 4380],
  ];

  const OS_META = {
    win11: { name: "Windows 11 Pro", build: "23H2 · 22631", arch: "x64", family: "win" },
    win10: { name: "Windows 10 Pro", build: "22H2 · 19045", arch: "x64", family: "win" },
    ubuntu: { name: "Ubuntu", build: "24.04 LTS", arch: "x64", family: "nix" },
    "ubuntu-server": { name: "Ubuntu Server", build: "22.04 LTS", arch: "x64", family: "nix" },
  };

  const ROOMS = ["Каб. 101", "Каб. 102", "Каб. 103", "Каб. 104", "Серверная"];

  const DEVICES = SPECS.map((s, idx) => {
    const [name, room, ip, os, cpu, cores, ram, diskTotal, diskUsed, status, user, temp, upMin] = s;
    const rnd = mulberry32(hash(name));
    const offline = status === "offline";
    const lastOctet = Number(ip.split(".").pop());

    // load values keyed to the seeded PRNG (warning machines pushed high)
    let cpuLoad = 8 + Math.round(rnd() * 26);
    let ramLoad = 26 + Math.round(rnd() * 28);
    let diskLoad = Math.round((diskUsed / diskTotal) * 100);

    if (name === "PC-LAB-04") cpuLoad = 93;
    if (name === "PC-LAB-22") cpuLoad = 88;
    if (name === "PC-LAB-17") ramLoad = 91;
    if (name === "PC-LAB-11") diskLoad = 94;
    if (name === "SRV-LAB-01") cpuLoad = 42;
    if (name === "SRV-LAB-12") cpuLoad = 34;

    const lastSeenSec = offline
      ? name === "PC-LAB-08"
        ? 248
        : 43800
      : Math.round(rnd() * 40);

    const disks = [
      {
        label: "C:",
        fs: os === "win11" || os === "win10" ? "NTFS" : "ext4",
        type: name.startsWith("SRV") ? "NVMe SSD" : os.includes("ubuntu") ? "NVMe SSD" : "SSD",
        total: diskTotal,
        used: diskUsed,
        system: true,
      },
    ];
    if (diskTotal >= 953) {
      disks.push({
        label: "D:",
        fs: os === "win11" || os === "win10" ? "NTFS" : "ext4",
        type: "SATA HDD",
        total: 1862,
        used: Math.round(560 + rnd() * 900),
        system: false,
      });
    }

    const d = new Date(NOW.getTime() - lastSeenSec * 1000);

    return {
      id: name,
      name,
      room,
      ip,
      mac: [
        "A4",
        "5E",
        "60",
        pad((12 + (idx % 7)).toString(16).toUpperCase()),
        pad(lastOctet.toString(16).toUpperCase()),
        pad((60 + (idx % 30)).toString(16).toUpperCase()),
      ].join(":"),
      os: OS_META[os],
      osKey: os,
      cpuModel: cpu,
      cores,
      ram: ram,
      ramType: ram >= 32 ? "DDR4 3200 МГц" : "DDR4 2666 МГц",
      gpu: name.startsWith("SRV")
        ? "ASPEED AST2600"
        : cpu.includes("i7")
        ? "NVIDIA RTX 3060 12 ГБ"
        : "Intel UHD Graphics 730",
      board: name.startsWith("SRV")
        ? "Supermicro X12STL-F"
        : "ASUS PRIME B660M-A",
      disks,
      diskTotal,
      diskUsed,
      status,
      user,
      temp,
      uptimeMin: upMin,
      lastSeen: d,
      lastSeenSec,
      agent: "1.4." + (1 + (idx % 3)),
      kernel: os.includes("ubuntu") ? "6.8.0-45-generic" : "10.0.22631",
      gateway: ip.split(".").slice(0, 3).join(".") + ".1",
      mask: "255.255.255.0",
      dns: "10.10.0.2",
      netSpeed: name.startsWith("SRV") ? "10 Гбит/с" : "1 Гбит/с",
      sessions: offline ? 0 : 1 + Math.floor(rnd() * 3),
      cpu: offline ? 0 : cpuLoad,
      ramLoad: offline ? 0 : ramLoad,
      disk: diskLoad,
      netDown: offline ? 0 : Math.round((0.2 + rnd() * 9) * 10) / 10,
      netUp: offline ? 0 : Math.round((0.05 + rnd() * 2.4) * 10) / 10,
      uptimeMinNow: offline ? 0 : upMin,
      seed: hash(name),
    };
  });

  /* ------------------------------------------------------------- histories */
  function historyFor(dev, points, stepMin) {
    const rnd = mulberry32(dev.seed + points);
    const out = { cpu: [], ram: [] };
    let c = dev.cpu || 10;
    let r = dev.ramLoad || 30;
    const baseC = Math.max(6, dev.cpu - 18);
    const baseR = Math.max(18, dev.ramLoad - 10);
    for (let i = 0; i < points; i++) {
      const wave = Math.sin((i / points) * Math.PI * 2.2) * 9;
      const spike = rnd() > 0.9 ? rnd() * 22 : 0;
      c = clamp(baseC + wave + rnd() * 14 + spike, 2, 99);
      r = clamp(baseR + wave * 0.5 + rnd() * 9, 8, 98);
      out.cpu.push(Math.round(c));
      out.ram.push(Math.round(r));
    }
    out.cpu[points - 1] = dev.status === "offline" ? 0 : dev.cpu;
    out.ram[points - 1] = dev.status === "offline" ? 0 : dev.ramLoad;
    return out;
  }

  function rangeSeries(range) {
    const cfg = {
      "24h": { points: 48, step: 30, fmt: (d) => timeHM(d) },
      "7d": { points: 56, step: 180, fmt: (d) => dateShort(d) + " " + pad(d.getHours()) + ":00" },
      "30d": { points: 60, step: 720, fmt: (d) => dateShort(d) },
    }[range] || { points: 48, step: 30, fmt: (d) => timeHM(d) };

    const rnd = mulberry32(hash("agg" + range));
    const cpu = [];
    const ram = [];
    let c = 34;
    let r = 41;
    for (let i = 0; i < cfg.points; i++) {
      const t = i / cfg.points;
      const daily =
        Math.sin((t * Math.PI * 2) - Math.PI / 2) * 11 +
        Math.sin(t * Math.PI * 6) * 3.4;
      const occ = range === "24h" ? Math.sin(t * Math.PI) * 9 : Math.sin(t * Math.PI) * 6;
      c = clamp(34 + daily + occ + rnd() * 7, 11, 92);
      r = clamp(41 + daily * 0.55 + rnd() * 5, 22, 88);
      cpu.push(Math.round(c));
      ram.push(Math.round(r));
    }
    const labels = [];
    for (let i = cfg.points - 1; i >= 0; i--) {
      const d = new Date(NOW.getTime() - i * cfg.step * 60000);
      labels.push(cfg.fmt(d));
    }
    return { labels, cpu, ram };
  }

  /* ----------------------------------------------------------------- events */
  const EVENT_SEEDS = [
    // [minutesAgo, device, type, status, title]
    [2, "PC-LAB-04", "warning", "open", "Загрузка CPU 93% дольше 10 минут"],
    [7, "PC-LAB-11", "warning", "open", "Заполнение диска C: достигло 94%"],
    [12, "PC-LAB-17", "warning", "open", "Использование RAM 91% — риск свопа"],
    [18, "PC-LAB-08", "offline", "open", "Устройство не выходит на связь"],
    [26, "PC-LAB-22", "warning", "open", "Температура CPU 79 °C выше порога"],
    [34, "PC-LAB-19", "offline", "open", "Устройство не выходит на связь"],
    [41, "PC-LAB-07", "info", "resolved", "Агент обновлён до версии 1.4.2"],
    [58, "SRV-LAB-01", "warning", "resolved", "Пиковая нагрузка на дисковую подсистему"],
    [76, "PC-LAB-12", "online", "resolved", "Устройство вернулось в сеть"],
    [94, "PC-LAB-15", "info", "resolved", "Смена пользователя: y.romanova"],
    [121, "PC-LAB-03", "warning", "resolved", "Кратковременный рост RAM до 86%"],
    [148, "PC-LAB-06", "info", "resolved", "Перезагрузка по расписанию"],
    [186, "PC-LAB-21", "warning", "resolved", "Заполнение диска C: 88%"],
    [214, "PC-LAB-02", "online", "resolved", "Устройство вернулось в сеть"],
    [262, "PC-LAB-14", "offline", "resolved", "Потеря связи (41 с), восстановлено"],
    [318, "SRV-LAB-02", "info", "resolved", "Резервное копирование завершено"],
    [402, "PC-LAB-05", "warning", "resolved", "Загрузка CPU 87% — сборка проекта"],
    [466, "PC-LAB-13", "info", "resolved", "Вход пользователя o.zaytseva"],
    [528, "PC-LAB-09", "online", "resolved", "Устройство вернулось в сеть"],
    [611, "PC-LAB-16", "warning", "resolved", "Диск C: 82% — очищено"],
    [742, "PC-LAB-01", "info", "resolved", "Обновление ОС KB5041585"],
    [833, "PC-LAB-10", "info", "resolved", "Агент перезапущен вручную"],
    [954, "PC-LAB-20", "offline", "resolved", "Потеря связи (2 мин), восстановлено"],
    [1080, "PC-LAB-18", "warning", "resolved", "Высокая нагрузка RAM 84%"],
    [1245, "SRV-LAB-01", "info", "resolved", "Обновление ядра 6.8.0-45"],
    [1410, "PC-LAB-11", "warning", "resolved", "Диск C: 91% — архивация"],
    [1622, "PC-LAB-22", "offline", "resolved", "Плановое выключение"],
    [1840, "PC-LAB-04", "warning", "resolved", "Загрузка CPU 90%"],
    [2100, "PC-LAB-12", "info", "resolved", "Сборка образа завершена"],
    [2380, "PC-LAB-19", "offline", "resolved", "Потеря связи, восстановлено"],
  ];

  const TYPE_META = {
    offline: { label: "Offline", chip: "bad", icon: "wifi-off", color: "#FF5F6D" },
    warning: { label: "Warning", chip: "warn", icon: "alert", color: "#F5B544" },
    online: { label: "Online", chip: "ok", icon: "check-circle", color: "#3BD68B" },
    info: { label: "Инфо", chip: "info", icon: "info", color: "#5B8CFF" },
  };

  const EVENTS = EVENT_SEEDS.map((e, i) => {
    const [minAgo, devName, type, status, title] = e;
    const dev = DEVICES.find((d) => d.name === devName);
    const opened = new Date(NOW.getTime() - minAgo * 60000);
    return {
      id: "EV-" + String(4820 - i),
      dev: devName,
      devObj: dev,
      room: dev ? dev.room : "—",
      type,
      status,
      title,
      opened,
      resolved: status === "resolved" ? new Date(opened.getTime() + (2 + (i % 5)) * 60000) : null,
      durationMin: status === "resolved" ? 2 + (i % 5) : null,
      metric: type === "warning" ? (title.includes("CPU") ? "CPU" : title.includes("диск") ? "Диск" : title.includes("RAM") ? "RAM" : "Темп.") : null,
      value: type === "warning" ? (title.match(/\d+/) || [0])[0] + (title.includes("°C") ? " °C" : "%") : null,
    };
  });

  /* ------------------------------------------------------------------ users */
  const USERS = [
    {
      id: "U-01",
      name: "Александр Носов",
      initials: "АН",
      email: "a.nosov@lab.local",
      role: "Администратор",
      tone: "",
      status: "active",
      lastActive: "сейчас",
      created: "12.09.2025",
    },
    {
      id: "U-02",
      name: "Мария Соколова",
      initials: "МС",
      email: "m.sokolova@lab.local",
      role: "Администратор",
      tone: "pink",
      status: "active",
      lastActive: "18 мин назад",
      created: "04.10.2025",
    },
    {
      id: "U-03",
      name: "Дмитрий Кузнецов",
      initials: "ДК",
      email: "d.kuznetsov@lab.local",
      role: "Модератор",
      tone: "green",
      status: "active",
      lastActive: "1 ч назад",
      created: "21.10.2025",
    },
    {
      id: "U-04",
      name: "Ирина Петрова",
      initials: "ИП",
      email: "i.petrova@lab.local",
      role: "Модератор",
      tone: "amber",
      status: "active",
      lastActive: "3 ч назад",
      created: "02.11.2025",
    },
    {
      id: "U-05",
      name: "Сергей Лебедев",
      initials: "СЛ",
      email: "s.lebedev@lab.local",
      role: "Наблюдатель",
      tone: "slate",
      status: "idle",
      lastActive: "2 дня назад",
      created: "09.11.2025",
    },
    {
      id: "U-06",
      name: "Ольга Зайцева",
      initials: "ОЗ",
      email: "o.zaytseva@lab.local",
      role: "Наблюдатель",
      tone: "slate",
      status: "invited",
      lastActive: "приглашение отправлено",
      created: "24.11.2026",
    },
  ];

  const PERMISSIONS = [
    { key: "view", label: "Просмотр дашборда и карточек" },
    { key: "events", label: "Просмотр журнала событий" },
    { key: "thresholds", label: "Изменение порогов нагрузки" },
    { key: "users", label: "Управление пользователями" },
    { key: "roles", label: "Управление ролями и правами" },
    { key: "export", label: "Экспорт отчётов CSV / Excel" },
    { key: "commands", label: "Отправка команд агентам" },
    { key: "audit", label: "Доступ к журналу аудита" },
  ];

  const ROLES = [
    {
      key: "admin",
      name: "Администратор",
      tone: "info",
      desc: "Полный доступ к системе, настройкам, пользователям и экспорту отчётов.",
      users: 2,
      perms: PERMISSIONS.map((p) => p.key),
    },
    {
      key: "moderator",
      name: "Модератор",
      tone: "violet",
      desc: "Дежурный по лаборатории: следит за событиями и реагирует на предупреждения.",
      users: 2,
      perms: ["view", "events", "thresholds", "export"],
    },
    {
      key: "viewer",
      name: "Наблюдатель",
      tone: "plain",
      desc: "Режим только для чтения. Без доступа к настройкам и выгрузкам.",
      users: 2,
      perms: ["view", "events"],
    },
  ];

  const AUDIT = [
    ["14:22", "Александр Носов", "auth.login", "Вход в панель", "10.10.0.14"],
    ["14:18", "Мария Соколова", "settings.update", "Порог RAM: 85% → 80%", "10.10.0.22"],
    ["13:54", "Дмитрий Кузнецов", "event.ack", "Событие EV-4816 подтверждено", "10.10.0.31"],
    ["13:41", "Александр Носов", "report.export", "Экспорт отчёта · 24 устройства", "10.10.0.14"],
    ["12:57", "Мария Соколова", "device.command", "Перезапуск агента PC-LAB-08", "10.10.0.22"],
    ["12:30", "Система", "device.offline", "PC-LAB-08 потерял связь", "10.10.1.22"],
    ["11:48", "Александр Носов", "user.create", "Приглашён пользователь О. Зайцева", "10.10.0.14"],
    ["11:20", "Дмитрий Кузнецов", "auth.login", "Вход в панель", "10.10.0.31"],
    ["10:05", "Мария Соколова", "role.update", "Роль «Модератор»: +экспорт отчётов", "10.10.0.22"],
    ["09:32", "Александр Носов", "settings.update", "Интервал Offline: 90 с → 60 с", "10.10.0.14"],
    ["09:12", "Система", "agent.update", "PC-LAB-07 обновлён до 1.4.2", "10.10.1.21"],
    ["08:58", "Ирина Петрова", "auth.login", "Вход в панель", "10.10.0.44"],
    ["08:40", "Система", "backup.done", "Резервная копия БД · 218 МБ", "10.10.2.11"],
    ["08:15", "Александр Носов", "auth.login", "Вход в панель", "10.10.0.14"],
  ].map((r, i) => ({
    id: i,
    time: r[0],
    actor: r[1],
    action: r[2],
    desc: r[3],
    ip: r[4],
    tone: r[2].startsWith("auth")
      ? "info"
      : r[2].includes("update")
      ? "warn"
      : r[2].includes("offline")
      ? "bad"
      : "ok",
  }));

  /* ------------------------------------------------------------- aggregates */
  function stats(devs) {
    const online = devs.filter((d) => d.status !== "offline");
    const warn = devs.filter((d) => d.status === "warning");
    const off = devs.filter((d) => d.status === "offline");
    const avgCpu = Math.round(
      online.reduce((a, d) => a + d.cpu, 0) / Math.max(1, online.length)
    );
    const avgRam = Math.round(
      online.reduce((a, d) => a + d.ramLoad, 0) / Math.max(1, online.length)
    );
    return {
      total: devs.length,
      online: online.length,
      warn: warn.length,
      off: off.length,
      avgCpu,
      avgRam,
      attention: warn.length + off.length,
    };
  }

  function roomStats() {
    return ROOMS.map((room) => {
      const devs = DEVICES.filter((d) => d.room === room);
      const on = devs.filter((d) => d.status !== "offline");
      return {
        room,
        total: devs.length,
        online: on.length,
        warn: devs.filter((d) => d.status === "warning").length,
        off: devs.filter((d) => d.status === "offline").length,
        avgCpu: on.length ? Math.round(on.reduce((a, d) => a + d.cpu, 0) / on.length) : 0,
        avgRam: on.length ? Math.round(on.reduce((a, d) => a + d.ramLoad, 0) / on.length) : 0,
      };
    });
  }

  /* ------------------------------------------------------------ live engine */
  const listeners = new Set();
  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }
  function emit(type, payload) {
    listeners.forEach((fn) => {
      try {
        fn(type, payload);
      } catch (e) {
        /* keep the loop alive */
      }
    });
  }

  let tick = 0;
  function liveTick() {
    tick++;
    DEVICES.forEach((d) => {
      if (d.status === "offline") {
        d.lastSeenSec += 4;
        d.lastSeen = new Date(NOW.getTime() - d.lastSeenSec * 1000);
        return;
      }
      const rnd = mulberry32(d.seed + tick * 7919);
      const drift = (rnd() - 0.45) * 9;
      d.cpu = Math.round(clamp(d.cpu + drift, 4, 99));
      d.ramLoad = Math.round(clamp(d.ramLoad + (rnd() - 0.5) * 4, 12, 97));
      d.netDown = Math.max(0, Math.round((d.netDown + (rnd() - 0.5) * 1.6) * 10) / 10);
      d.netUp = Math.max(0, Math.round((d.netUp + (rnd() - 0.5) * 0.5) * 10) / 10);
      d.lastSeenSec = Math.round(rnd() * 8);
      d.temp = Math.round(clamp(d.temp + (rnd() - 0.5) * 2.4, 34, 86));

      // promote / demote warning status by current load
      const overCpu = d.cpu >= 85;
      const overRam = d.ramLoad >= 85;
      const overDisk = d.disk >= 90;
      const hot = d.temp >= 82;
      if (d.status === "warning" && !overCpu && !overRam && !overDisk && !hot) {
        d.status = "online";
      } else if (d.status === "online" && (overCpu || overRam || (overDisk && d.disk >= 92))) {
        d.status = "warning";
      }
    });
    emit("tick", { tick });
  }

  /* ------------------------------------------------------------------ export */
  window.LP = {
    LAB,
    DEVICES,
    ROOMS,
    EVENTS,
    TYPE_META,
    USERS,
    ROLES,
    PERMISSIONS,
    AUDIT,
    NOW,
    stats,
    roomStats,
    historyFor,
    rangeSeries,
    subscribe,
    liveTick,
    util: {
      ago,
      timeHM,
      timeHMS,
      dateShort,
      uptimeStr,
      gb,
      clamp,
      plural,
      pad,
      hash,
      mulberry32,
    },
  };
})();
