/* LabPulse — минимальный статический сервер без зависимостей.
   Нужен, чтобы открыть панель по http:// и дать ссылку коллегам в локальной сети.
   Запуск:  node tools/serve.js [порт]
*/
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const root = path.resolve(__dirname, "..");
const port = Number(process.argv[2]) || 8080;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

function lanAddresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  Object.keys(ifaces).forEach(function (name) {
    (ifaces[name] || []).forEach(function (net) {
      if (net.family === "IPv4" && !net.internal) out.push({ name: name, address: net.address });
    });
  });
  // prefer real LAN interfaces, push VPN / virtual adapters to the end
  function score(item) {
    let s = 0;
    if (/wi-?fi|wlan|беспровод|ethernet|локальн|lan/i.test(item.name)) s += 3;
    if (/vpn|radmin|tap|tun|hamachi|zerotier|virtual|vmware|hyper-v|vethernet/i.test(item.name)) s -= 5;
    if (/^192\.168\./.test(item.address)) s += 2;
    else if (/^10\./.test(item.address)) s += 2;
    else if (/^172\.(1[6-9]|2\d|3[01])\./.test(item.address)) s += 2;
    return s;
  }
  return out.sort(function (a, b) {
    return score(b) - score(a);
  });
}

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const clean = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const file = path.join(root, clean);
  return file.startsWith(root) ? file : null;
}

const server = http.createServer(function (req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end("Method Not Allowed");
  }

  let file = safePath(req.url === "/" ? "/login.html" : req.url);
  if (!file) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(file, function (err, stat) {
    if (!err && stat.isDirectory()) {
      file = path.join(file, "login.html");
    }
    fs.readFile(file, function (err2, data) {
      if (err2) {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(
          "<h1 style='font-family:sans-serif'>404</h1><p><a href='/login.html'>На главную</a></p>"
        );
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-cache",
      });
      if (req.method === "HEAD") return res.end();
      res.end(data);
    });
  });
});

server.on("error", function (err) {
  if (err.code === "EADDRINUSE") {
    console.error("\n  Порт " + port + " занят. Попробуйте другой:\n");
    console.error("    node tools/serve.js " + (port + 1) + "\n");
  } else {
    console.error("\n  Ошибка сервера:", err.message, "\n");
  }
  process.exit(1);
});

server.listen(port, "0.0.0.0", function () {
  const line = "─".repeat(52);
  console.log("\n" + line);
  console.log("  LabPulse — локальный сервер запущен");
  console.log(line);
  console.log("  На этом компьютере:");
  console.log("    http://localhost:" + port + "/login.html");
  const lan = lanAddresses();
  if (lan.length) {
    console.log("\n  Для других людей в той же сети:");
    lan.forEach(function (n) {
      console.log("    http://" + n.address + ":" + port + "/login.html   (" + n.name + ")");
    });
    console.log("\n  Отправьте им эту ссылку — открывать можно с телефона.");
  } else {
    console.log("\n  Сетевые интерфейсы не найдены — доступен только localhost.");
  }
  console.log("\n  Остановить: Ctrl+C\n" + line + "\n");
});
