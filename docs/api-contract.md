# LabPulse — контракт API (для бэкенда)

Документ описывает, какие данные нужны интерфейсу, чтобы работать без изменений
вёрстки. Прототип сейчас читает всё из `assets/js/data.js`; при появлении сервера
эти же структуры должны приходить по HTTP/WebSocket.

Стек по ТЗ: Rust + Axum (tokio/tower), SQLite/PostgreSQL, агенты на Rust.
Авторизация — JWT в заголовке `Authorization: Bearer <token>`.

---

## 1. Общие правила

| Правило | Значение |
|---|---|
| Базовый путь | `/api` |
| Формат | JSON UTF-8, `Content-Type: application/json` |
| Время | ISO 8601 UTC: `2026-11-25T15:36:13Z` |
| Идентификатор устройства | `name` (hostname), он же `id` — уникален |
| Пагинация | `?page=1&limit=20` → `{ items, total, page, limit, pages }` |
| Сортировка | `?sort=cpu&order=desc` |
| Фильтры | `?status=warning&room=Каб. 101&q=lab-04` |
| Ошибки | `{ "error": { "code": "validation_error", "message": "…", "field": "email" } }` |

Коды ошибок:

| HTTP | code | Когда |
|---|---|---|
| 400 | `validation_error` | Неверные поля |
| 401 | `unauthorized` | Нет/просрочен токен |
| 403 | `forbidden` | Роль не имеет права |
| 404 | `not_found` | Устройство/событие не найдено |
| 409 | `conflict` | Дубликат e-mail, MAC |
| 422 | `bad_agent_payload` | Агент прислал неполный пакет |
| 429 | `rate_limited` | Слишком частые запросы |

Права проверяются на сервере (матрица — раздел 9), интерфейс лишь скрывает кнопки.

---

## 2. Авторизация

### `POST /api/auth/login`

```json
{ "email": "admin@lab.local", "password": "labpulse", "remember": true }
```

`200`:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs…",
  "expiresIn": 28800,
  "user": {
    "id": "U-01",
    "name": "Александр Носов",
    "initials": "АН",
    "email": "a.nosov@lab.local",
    "role": "admin",
    "roleLabel": "Администратор"
  }
}
```

`401` при неверной паре; `429` после 5 неудач за 5 минут.

### `GET /api/auth/me` → тот же объект `user`
### `POST /api/auth/logout` → `204`
### `POST /api/auth/refresh` → новый `token`

---

## 3. Приём метрик от агентов

### `POST /api/ingest`

Заголовок `X-Agent-Token: <device-token>` (выдаётся при регистрации агента).

```json
{
  "hostname": "PC-LAB-04",
  "collected_at": "2026-11-25T15:36:10Z",
  "os": { "name": "Windows 11 Pro", "build": "23H2 · 22631", "arch": "x64" },
  "cpu": { "model": "Intel Core i5-12400", "cores": 6, "threads": 12, "load": 93, "temp_c": 71 },
  "memory": { "total_mb": 16384, "used_mb": 6881, "load": 42 },
  "disks": [
    { "label": "C:", "fs": "NTFS", "total_gb": 476, "used_gb": 402, "type": "SSD" }
  ],
  "network": {
    "ip": "10.10.1.14", "mac": "A4:5E:60:0F:0E:3F",
    "gateway": "10.10.1.1", "speed": "1 Гбит/с",
    "rx_mbps": 2.8, "tx_mbps": 0.4
  },
  "uptime_sec": 5760,
  "user": "d.kuznetsov",
  "agent_version": "1.4.1"
}
```

`202`:

```json
{ "accepted": true, "device": "PC-LAB-04", "status": "warning", "events": 0 }
```

Сервер:

1. Ищет устройство по `hostname` + `mac` (или создаёт новое со статусом `online`).
2. Пишет точку метрик в `metrics`.
3. Пересчитывает статус (раздел 8) и при смене создаёт событие + рассылает WS.
4. Возвращает 202 в течение 50 мс — запись в БД может быть асинхронной.

Альтернатива — постоянное соединение `WS /ws/agent`, кадры того же формата.

---

## 4. Устройства

### `GET /api/devices`

Параметры: `status` (`online|warning|offline`), `room`, `q`, `sort`
(`cpu|ram|disk|name|status`), `order` (`asc|desc`), `page`, `limit`.

```json
{
  "items": [
    {
      "id": "PC-LAB-04",
      "name": "PC-LAB-04",
      "room": "Каб. 101",
      "ip": "10.10.1.14",
      "mac": "A4:5E:60:0F:0E:3F",
      "status": "warning",
      "cpu": 93,
      "ramLoad": 42,
      "disk": 84,
      "netDown": 2.8,
      "netUp": 0.4,
      "temp": 71,
      "user": "d.kuznetsov",
      "uptimeMin": 96,
      "lastSeen": "2026-11-25T15:36:13Z",
      "agent": "1.4.1",
      "os": { "name": "Windows 11 Pro", "build": "23H2 · 22631", "arch": "x64" },
      "cpuModel": "Intel Core i5-12400",
      "cores": "6 / 12",
      "ram": 16
    }
  ],
  "total": 24, "page": 1, "limit": 20, "pages": 2
}
```

Плитки оборудования используют только эти поля; таблица — те же плюс `disk`, `room`.

### `GET /api/devices/{name}`

Полная карточка: всё вышеперечисленное плюс

```json
{
  "ramType": "DDR4 2666 МГц",
  "gpu": "Intel UHD Graphics 730",
  "board": "ASUS PRIME B660M-A",
  "kernel": "10.0.22631",
  "mask": "255.255.255.0",
  "gateway": "10.10.1.1",
  "dns": "10.10.0.2",
  "netSpeed": "1 Гбит/с",
  "disks": [
    { "label": "C:", "fs": "NTFS", "type": "SSD", "total": 476, "used": 402, "system": true }
  ],
  "diskTotal": 476,
  "diskUsed": 402,
  "sessions": 1,
  "uptimeMinNow": 96,
  "agent": "1.4.1"
}
```

### `GET /api/devices/{name}/metrics`

`?from=…&to=…&step=60` (шаг в секундах) → для графика «за сессию» и дашборда.

```json
{
  "device": "PC-LAB-04",
  "step": 60,
  "points": [
    { "ts": "2026-11-25T14:36:00Z", "cpu": 71, "ram": 38, "temp": 64, "rx": 1.2, "tx": 0.3 }
  ]
}
```

### `GET /api/devices/{name}/events?limit=5` → список событий (формат из раздела 6).

### `POST /api/devices/{name}/commands`

```json
{ "type": "restart_agent" }
```

`202 { "accepted": true, "commandId": "C-918" }` — команда уходит агенту, результат
пишется в аудит.

---

## 5. Статистика для дашборда

### `GET /api/stats/summary`

```json
{ "total": 24, "online": 18, "warning": 4, "offline": 2, "attention": 6, "avgCpu": 30, "avgRam": 40 }
```

`online` — все, кто на связи (включая warning); `attention = warning + offline`.

### `GET /api/stats/load?range=24h|7d|30d`

```json
{
  "labels": ["18:50", "19:20", "…"],
  "cpu": [22, 26, 31, "…"],
  "ram": [38, 40, 41, "…"],
  "peak": { "cpu": 92, "at": "2026-11-25T13:40:00Z" }
}
```

Количество точек: 24h → 48 (шаг 30 мин), 7d → 56, 30d → 60.

### `GET /api/stats/rooms`

```json
[
  { "room": "Каб. 101", "total": 6, "online": 6, "warn": 1, "off": 0, "avgCpu": 29, "avgRam": 44 }
]
```

### `GET /api/stats/top?metric=cpu&limit=5`

```json
[{ "name": "PC-LAB-04", "value": 93, "status": "warning" }]
```

---

## 6. События

### `GET /api/events`

`?type=offline|warning|info|online&status=open|resolved&period=24h|7d|30d&q=&page=&limit=`

```json
{
  "items": [
    {
      "id": "EV-4820",
      "dev": "PC-LAB-04",
      "room": "Каб. 101",
      "type": "warning",
      "title": "Загрузка CPU 93% дольше 10 минут",
      "status": "open",
      "metric": "CPU",
      "value": "93%",
      "opened": "2026-11-25T15:33:00Z",
      "resolved": null,
      "durationMin": null
    }
  ],
  "total": 30, "page": 1, "limit": 10, "pages": 3
}
```

### `POST /api/events/{id}/ack` → `200 { "id": "EV-4820", "status": "resolved" }`

Подтверждение закрывает событие и пишет запись в аудит.

### Типы событий

| type | Заголовок в UI | Когда создаётся |
|---|---|---|
| `offline` | Offline | Нет пакетов дольше `offlineSeconds` |
| `warning` | Warning | Превышен порог CPU/RAM/диска/температуры |
| `online` | Online | Устройство вернулось в сеть |
| `info` | Инфо | Обновление агента, вход пользователя, смена настроек |

---

## 7. Настройки, пользователи, роли, аудит, отчёты

### `GET /api/settings/thresholds` · `PUT /api/settings/thresholds`

```json
{ "cpu": 85, "ram": 80, "disk": 90, "offlineSeconds": 60, "agentIntervalSeconds": 5, "historyRetentionDays": 90 }
```

`PUT` доступен только роли `admin`; изменение пишется в аудит.

### Пользователи

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/users` | Список (id, name, initials, email, role, status, lastActive, created) |
| POST | `/api/users` | Создать/пригласить `{ name, email, role }` → письмо со ссылкой |
| PATCH | `/api/users/{id}` | `{ name?, role?, status? }` |
| DELETE | `/api/users/{id}` | Удалить (нельзя себя и последнего админа) |
| POST | `/api/users/{id}/invite` | Повторно отправить приглашение |

Статусы: `active`, `invited`, `idle`, `blocked`.

### Роли

`GET /api/roles` → массив `{ key, name, desc, users, perms: ["view","events",…] }`.
`PUT /api/roles/{key}` → `{ perms: ["view","events","thresholds","export"] }`.

### Аудит

`GET /api/audit?actor=&action=&from=&to=&page=`

```json
{ "items": [{ "id": 1, "time": "2026-11-25T14:22:00Z", "actor": "Александр Носов", "action": "auth.login", "desc": "Вход в панель", "ip": "10.10.0.14" }], "total": 14 }
```

Пишется всё: вход, изменения настроек, экспорт, команды агентам, подтверждение
событий, управление пользователями и ролями.

### Отчёты

`GET /api/reports/devices?format=csv|xlsx` → файл `text/csv` или
`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.

Колонки: Компьютер, ОС, Процессор, Ядра/потоки, ОЗУ, Накопители, IP, MAC,
Аудитория, Статус, Последний контакт, Пользователь.
Перед выгрузкой сервер убирает дубликаты по MAC и записи без имени.

---

## 8. Логика статусов (сервер)

```
если now - last_seen > offlineSeconds        → offline   (событие offline, критично)
иначе если cpu ≥ cpuThreshold
      или ram ≥ ramThreshold
      или любой диск used/total*100 ≥ diskThreshold
      или temp_c ≥ 80                         → warning   (событие warning)
иначе                                         → online
```

Пороги по умолчанию: CPU 85 %, RAM 80 %, диск 90 %, Offline 60 с.
Гистерезис: чтобы не «дребезжать», warning снимается, когда значение ниже порога
на 3 пункта; offline восстанавливается первым же пакетом.

---

## 9. Роли и права

| Право | admin | moderator | viewer |
|---|:--:|:--:|:--:|
| `view` — дашборд и карточки | ✓ | ✓ | ✓ |
| `events` — журнал событий | ✓ | ✓ | ✓ |
| `thresholds` — менять пороги | ✓ | ✓ | — |
| `export` — CSV/Excel | ✓ | ✓ | — |
| `commands` — команды агентам | ✓ | — | — |
| `users` — пользователи | ✓ | — | — |
| `roles` — роли и права | ✓ | — | — |
| `audit` — журнал аудита | ✓ | — | — |

---

## 10. WebSocket для интерфейса

`GET /ws/ui` (токен в query или в первом кадре).

Сервер шлёт:

```json
{ "type": "metrics", "device": "PC-LAB-04", "payload": { "cpu": 93, "ramLoad": 42, "disk": 84, "temp": 71, "rx": 2.8, "tx": 0.4 } }
{ "type": "status", "device": "PC-LAB-08", "from": "online", "to": "offline" }
{ "type": "event", "event": { "id": "EV-4821", "dev": "PC-LAB-08", "type": "offline", "title": "Устройство не выходит на связь", "status": "open" } }
```

Интерфейс обновляет цифры без перезагрузки и показывает toast на `status`
(`offline` / `warning`). Опрос раз в 5 секунд (fallback) — `GET /api/stats/summary`.

---

## 11. Схема БД (минимум)

```sql
devices(id TEXT PK, name TEXT UNIQUE, mac TEXT UNIQUE, ip TEXT, room TEXT,
        os_name TEXT, os_build TEXT, os_arch TEXT,
        cpu_model TEXT, cores TEXT, ram_gb INT, ram_type TEXT, gpu TEXT, board TEXT,
        kernel TEXT, gateway TEXT, subnet_mask TEXT, dns TEXT, net_speed TEXT,
        agent_version TEXT, first_seen TIMESTAMPTZ, last_seen TIMESTAMPTZ,
        status TEXT, agent_token TEXT)

metrics(id BIGSERIAL PK, device_id TEXT REFERENCES devices(id), ts TIMESTAMPTZ,
        cpu SMALLINT, ram_load SMALLINT, ram_used_mb INT, temp SMALLINT,
        rx_mbps REAL, tx_mbps REAL, uptime_min INT)

disks(id BIGSERIAL PK, device_id TEXT, label TEXT, fs TEXT, kind TEXT,
      total_gb INT, used_gb INT, is_system BOOL)

events(id TEXT PK, device_id TEXT, type TEXT, title TEXT, status TEXT,
       metric TEXT, value TEXT, opened_at TIMESTAMPTZ, resolved_at TIMESTAMPTZ,
       acked_by TEXT)

users(id TEXT PK, name TEXT, initials TEXT, email TEXT UNIQUE, password_hash TEXT,
      role TEXT, status TEXT, last_active_at TIMESTAMPTZ, created_at TIMESTAMPTZ)

roles(key TEXT PK, name TEXT, description TEXT, perms JSONB)

audit(id BIGSERIAL PK, ts TIMESTAMPTZ, actor TEXT, action TEXT, description TEXT, ip INET)

settings(key TEXT PK, value JSONB)
```

Индексы: `metrics(device_id, ts DESC)`, `events(status, opened_at DESC)`,
`events(device_id, opened_at DESC)`, `audit(ts DESC)`.
Ретенция: метрики старше `historyRetentionDays` удаляются джобой раз в сутки.

---

## 12. Что уже готово на клиенте

- Все экраны и состояния: они ждут ровно эти структуры.
- Экспорт CSV/Excel работает на клиенте — серверный можно не делать в первой версии.
- Демо-данные для сидинга: `data/*.json` (24 устройства, 30 событий, пользователи,
  роли, аудит, пороги).
- Точки замены: `assets/js/data.js` (данные) и `assets/js/auth.js` (сессия).
