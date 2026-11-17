# ЛР1. WebSocket і Socket.IO — чат

Чат у реальному часі: учасники вводять ім'я, обмінюються повідомленнями, бачать список онлайн і системні повідомлення про вхід/вихід. Сервер кожні **26 с** (10 + N, N = 16) розсилає всім:

> Автоматичне повідомлення від ст. Туболев М. Р. гр. ІП-34 Варіант 16

## Запуск

```bash
bun install
```

```bash
bun run start
```

Відкрити http://localhost:3000 у двох вкладках (або в двох браузерах), увійти під різними іменами.

## Що показати на захисті

- Повідомлення з однієї вкладки миттєво з'являються в іншій (`io.emit` у [server.ts](server.ts)).
- Привітання новому учаснику (`socket.emit`) і повідомлення решті про вхід (`socket.broadcast.emit`).
- Автоповідомлення (жовте) кожні 26 с — `setInterval` у кінці [server.ts](server.ts).
- DevTools → Network → WS: видно WebSocket-з'єднання і кадри Socket.IO (`42["chat message",…]`).

## Як це працює

1. Express віддає статичну сторінку `public/index.html`, Socket.IO підключається до того ж HTTP-сервера і сам віддає клієнтську бібліотеку `/socket.io/socket.io.js`.
2. Клієнт викликає `io()`: спершу HTTP long-polling, потім upgrade до WebSocket.
3. Події типізовані (`ServerToClient`, `ClientToServer`): `join`, `chat message`, `online`.
