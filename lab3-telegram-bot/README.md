# ЛР3. Telegram-бот з меню та запитом до AI

Бот з клавіатурою-меню з чотирьох пунктів:

| Кнопка | Що робить |
|---|---|
| 👨‍🎓 Студент | ПІБ, група, варіант |
| 💻 IT-технології | Перелік технологій |
| 📞 Контакти | Телефон, e-mail (з `CONTACT_PHONE`, `CONTACT_EMAIL`) |
| 🤖 Prompt AI | Вмикає режим AI: кожне наступне повідомлення йде в Groq (`openai/gpt-oss-120b`), відповідь повертається в чат |

AI — Groq (безкоштовний ключ, OpenAI-сумісний API). Бібліотека — `python-telegram-bot` 22 (async). Методичка показує `revChatGPT` і старий `Updater`: обидва вже не працюють, тому тут сучасний `Application`.

## Підготовка (один раз, руками)

1. У [@BotFather](https://t.me/BotFather): `/newbot`, отримати токен.
2. На https://console.groq.com/keys створити API-ключ.
3. Скопіювати `.env.example` у `.env` і вписати обидва ключі та свої контакти.

## Локальний запуск (polling)

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
```

```bash
.venv/bin/python bot.py
```

## Деплой (вимога ЛР) — Render, безкоштовно

На хостингу бот працює через вебхук: Telegram сам надсилає оновлення на HTTPS-адресу, тож безкоштовний веб-сервіс, що засинає, прокидається від повідомлення.

1. Запушити папку в GitHub-репозиторій.
2. https://render.com → New → Web Service → вибрати репозиторій (Root Directory: `lab3-telegram-bot`, якщо пушиться вся папка курсу).
3. Build Command: `pip install -r requirements.txt`; Start Command: `python bot.py`; Instance Type: Free.
4. Environment: `TELEGRAM_TOKEN`, `GROQ_API_KEY`, `CONTACT_PHONE`, `CONTACT_EMAIL`, `WEBHOOK_URL` = адреса сервісу (`https://<назва>.onrender.com`, без `/` в кінці).
5. Після деплою в логах `Webhook mode on port …`. Перевірити: `https://api.telegram.org/bot<TOKEN>/getWebhookInfo` показує `url` на `/telegram`.

Перше повідомлення після сну сервісу приходить із затримкою ~30–50 с — це нормально для Free.

Альтернатива: PythonAnywhere (Always-on task, платний) або будь-який VPS із `python bot.py` без `WEBHOOK_URL` (polling).

## Що показати на захисті

- `/start` → з'являється меню.
- Кожна кнопка меню; «Prompt AI» → запит («Що таке WebSocket?») → бот показує «друкує…» і відповідає.
- Що бот задеплоєний: зупинити локальний процес, бот усе одно відповідає; показати Render Logs.
- Код: [bot.py](bot.py) — `Menu` (пункти меню), `build_app` (маршрутизація кнопок), `ask_groq` (HTTP-запит до AI).
