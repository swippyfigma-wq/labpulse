/* Экспорт демо-данных LabPulse в JSON (для сидинга БД и примеров ответов API).
   Запуск:  node tools/export-data.js
   Пишет файлы в data/ рядом с корнем проекта. */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "data");

const src = fs.readFileSync(path.join(root, "assets/js/data.js"), "utf8");
const sandbox = { window: {}, console, Date, Math, JSON };
vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: "data.js" });

const LP = sandbox.window.LP;
if (!LP) throw new Error("LP не найден: проверьте data.js");

const now = new Date();
const stamp = now.toISOString();

function write(name, payload) {
  const file = path.join(outDir, name);
  fs.writeFileSync(file, JSON.stringify(payload, null, 2) + "\n", "utf8");
  const size = fs.statSync(file).size;
  console.log("  " + name.padEnd(18) + String(size).padStart(7) + " B");
}

function list(items, note) {
  return {
    meta: {
      generatedAt: stamp,
      source: "labpulse/assets/js/data.js",
      note: note || "Синтетические демо-данные прототипа. Даты — ISO 8601.",
      count: items.length,
    },
    items: items,
  };
}

fs.mkdirSync(outDir, { recursive: true });

const devices = LP.DEVICES.map((d) => {
  const copy = Object.assign({}, d);
  delete copy.seed;
  return copy;
});

const events = LP.EVENTS.map((e) => {
  const copy = Object.assign({}, e);
  delete copy.devObj;
  return copy;
});

const rooms = LP.roomStats();

const summary = Object.assign({}, LP.stats(LP.DEVICES), {
  rooms: LP.ROOMS,
  product: LP.LAB.product,
  version: LP.LAB.version,
  org: LP.LAB.org,
  building: LP.LAB.building,
});

const thresholds = {
  meta: {
    generatedAt: stamp,
    note: "Значения по умолчанию из прототипа (вкладка «Настройки»).",
  },
  cpu: 85,
  ram: 80,
  disk: 90,
  offlineSeconds: 60,
  agentIntervalSeconds: 5,
  historyRetentionDays: 90,
};

const permissions = {
  meta: { generatedAt: stamp, note: "Матрица прав. Источник: вкладка «Роли и права»." },
  items: LP.PERMISSIONS,
};

console.log("Экспорт данных LabPulse");
write("devices.json", list(devices, "24 устройства лаборатории. Ключ — поле name (= id)."));
write("events.json", list(events, "История событий: offline / warning / online / info."));
write("users.json", list(LP.USERS));
write("roles.json", list(LP.ROLES));
write("permissions.json", permissions);
write("audit.json", list(LP.AUDIT));
write("rooms.json", { meta: { generatedAt: stamp, count: rooms.length }, items: rooms });
write("summary.json", { meta: { generatedAt: stamp }, data: summary });
write("thresholds.json", thresholds);
console.log("Готово: " + outDir);
