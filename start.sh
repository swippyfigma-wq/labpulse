#!/usr/bin/env sh
# LabPulse — локальный сервер для macOS / Linux
# Запуск:  sh start.sh   (или ./start.sh после chmod +x)

cd "$(dirname "$0")" || exit 1
PORT="${1:-8080}"

echo ""
echo "  LabPulse — локальный сервер"
echo "  Папка: $(pwd)"
echo ""

if command -v python3 >/dev/null 2>&1; then
  echo "  Себе:      http://localhost:$PORT/login.html"
  echo "  Коллегам:  http://$(hostname -I 2>/dev/null | awk '{print $1}'):$PORT/login.html"
  echo ""
  python3 -m http.server "$PORT" --bind 0.0.0.0
elif command -v python >/dev/null 2>&1; then
  echo "  Себе:      http://localhost:$PORT/login.html"
  echo ""
  python -m http.server "$PORT" --bind 0.0.0.0
elif command -v node >/dev/null 2>&1; then
  node tools/serve.js "$PORT"
else
  echo "  Не найдены python3 / python / node."
  echo "  Откройте login.html напрямую — для просмотра этого достаточно."
  exit 1
fi
