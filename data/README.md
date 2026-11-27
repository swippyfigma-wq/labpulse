# Демо-данные LabPulse

Снимок данных прототипа в JSON — чтобы бэкенд мог сразу засидить БД и увидеть
реальные формы ответов. Файлы сгенерированы из `assets/js/data.js`
(скрипт `tools/export-data.js`), даты — ISO 8601 UTC.

| Файл | Записей | Что внутри |
|---|---|---|
| `devices.json` | 24 | Устройства лаборатории: железо, сеть, текущие метрики |
| `events.json` | 30 | История событий: offline / warning / online / info |
| `users.json` | 6 | Аккаунты панели (роли, статусы, последняя активность) |
| `roles.json` | 3 | Роли с набором прав |
| `permissions.json` | 8 | Справочник прав для матрицы |
| `audit.json` | 14 | Журнал действий |
| `rooms.json` | 5 | Агрегаты по аудиториям |
| `summary.json` | — | Сводка для дашборда |
| `thresholds.json` | — | Пороги по умолчанию |

Структура списков: `{ "meta": {…}, "items": [ … ] }`. У одиночных объектов —
`{ "meta": {…}, "data": {…} }`.

---

## Устройство (`devices.json`)

| Поле | Тип | Ед. | Описание |
|---|---|---|---|
| `id`, `name` | string | — | Hostname, он же идентификатор: `PC-LAB-04`, `SRV-LAB-01` |
| `room` | string | — | Аудитория: `Каб. 101` … `Серверная` |
| `ip` | string | — | IPv4 |
| `mac` | string | — | MAC активного адаптера, уникален |
| `os` | object | — | `{ name, build, arch, family }`, family: `win` / `nix` |
| `osKey` | string | — | `win11`, `win10`, `ubuntu`, `ubuntu-server` (для иконок) |
| `cpuModel` | string | — | Модель процессора |
| `cores` | string | — | Строкой для UI: `"6 / 12"` (ядра / потоки) |
| `ram` | number | ГБ | Объём ОЗУ |
| `ramType` | string | — | `DDR4 3200 МГц` |
| `gpu`, `board`, `kernel` | string | — | Видео, плата, версия ядра/сборки |
| `disks` | array | — | `[{ label, fs, type, total, used, system }]`, ГБ |
| `diskTotal`, `diskUsed` | number | ГБ | Сумма по системному тому |
| `disk` | number | % | Заполнение системного тома (для сортировки/полос) |
| `status` | enum | — | `online` / `warning` / `offline` |
| `cpu` | number | % | Текущая загрузка CPU |
| `ramLoad` | number | % | Текущая загрузка RAM |
| `temp` | number | °C | Температура CPU |
| `user` | string | — | Залогиненный пользователь (`system` для серверов) |
| `uptimeMin`, `uptimeMinNow` | number | мин | Аптайм на момент снимка |
| `lastSeen` | string | ISO | Последний пакет агента |
| `lastSeenSec` | number | с | Давность последнего пакета |
| `agent` | string | — | Версия агента |
| `gateway`, `mask`, `dns` | string | — | Сетевая конфигурация |
| `netSpeed` | string | — | `1 Гбит/с` / `10 Гбит/с` |
| `netDown`, `netUp` | number | Мбит/с | Трафик |
| `sessions` | number | — | Активные сессии |
| `seed` | number | — | **Служебное**, только для генерации демо-графиков — в БД не нужно |

> `cpu`, `ramLoad`, `disk`, `lastSeenSec` — снимок «на сейчас». В реальной системе
> это последняя точка из таблицы `metrics`, а `disk` считается из `disks`.

## Событие (`events.json`)

| Поле | Тип | Описание |
|---|---|---|
| `id` | string | `EV-4820` |
| `dev` | string | Hostname |
| `room` | string | Аудитория (денормализация для таблицы) |
| `type` | enum | `offline` / `warning` / `online` / `info` |
| `title` | string | Текст события для таблицы и шторки |
| `status` | enum | `open` / `resolved` |
| `metric` | string? | `CPU`, `RAM`, `Диск`, `Темп.` |
| `value` | string? | `93%`, `79 °C` |
| `opened` | ISO | Начало |
| `resolved` | ISO? | Конец |
| `durationMin` | number? | Длительность в минутах |

## Пользователь (`users.json`)

`id`, `name`, `initials`, `email`, `role` (`Администратор` / `Модератор` /
`Наблюдатель`), `tone` (цвет аватара для UI), `status`
(`active` / `idle` / `invited`), `lastActive` (человекочитаемо), `created`.

## Роль (`roles.json`)

`key` (`admin` / `moderator` / `viewer`), `name`, `desc`, `users` (сколько людей),
`perms` (массив ключей из `permissions.json`).

## Прочее

- `rooms.json` — `{ room, total, online, warn, off, avgCpu, avgRam }`.
- `summary.json` — `{ total, online, warn, off, avgCpu, avgRam, attention, rooms[] }`.
- `thresholds.json` — пороги: `cpu` 85, `ram` 80, `disk` 90, `offlineSeconds` 60.

---

## Как обновить снимок

```bash
node tools/export-data.js
```

Скрипт читает `assets/js/data.js` в песочнице Node и перезаписывает файлы в этой
папке. Правки данных прототипа делайте в `data.js`, затем повторите экспорт.
