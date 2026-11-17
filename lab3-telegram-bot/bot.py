import logging
import os
from enum import StrEnum

import httpx
from dotenv import load_dotenv
from telegram import ReplyKeyboardMarkup, Update
from telegram.constants import ChatAction, ParseMode
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters

load_dotenv()

TELEGRAM_TOKEN = os.environ["TELEGRAM_TOKEN"]
GROQ_API_KEY = os.environ["GROQ_API_KEY"]
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

# Set on the hosting service for webhook mode; locally the bot uses polling.
WEBHOOK_URL = os.getenv("WEBHOOK_URL")
PORT = int(os.getenv("PORT", "8080"))

STUDENT = {
    "name": "Туболев М. Р.",
    "group": "ІП-34",
    "variant": 16,
    "phone": os.getenv("CONTACT_PHONE", "+380 XX XXX XX XX"),
    "email": os.getenv("CONTACT_EMAIL", "student@lll.kpi.ua"),
}


class Menu(StrEnum):
    STUDENT = "👨‍🎓 Студент"
    IT = "💻 IT-технології"
    CONTACTS = "📞 Контакти"
    AI = "🤖 Prompt AI"


KEYBOARD = ReplyKeyboardMarkup(
    [[Menu.STUDENT, Menu.IT], [Menu.CONTACTS, Menu.AI]],
    resize_keyboard=True,
)

AI_MODE = "ai_mode"

logging.basicConfig(format="%(asctime)s %(levelname)s %(name)s: %(message)s", level=logging.INFO)
logging.getLogger("httpx").setLevel(logging.WARNING)
log = logging.getLogger("bot")


async def ask_groq(prompt: str) -> str:
    payload = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": "Ти корисний асистент. Відповідай українською, стисло і по суті."},
            {"role": "user", "content": prompt},
        ],
    }
    headers = {"Authorization": f"Bearer {GROQ_API_KEY}"}
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(GROQ_URL, json=payload, headers=headers)
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    context.user_data[AI_MODE] = False
    await update.message.reply_text(
        "Вітаю! Це бот ЛР3 з курсу «Основи WEB технологій».\nОберіть пункт меню 👇",
        reply_markup=KEYBOARD,
    )


async def show_student(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    context.user_data[AI_MODE] = False
    await update.message.reply_text(
        f"<b>Студент:</b> {STUDENT['name']}\n<b>Група:</b> {STUDENT['group']}\n<b>Варіант:</b> {STUDENT['variant']}",
        parse_mode=ParseMode.HTML,
    )


async def show_it(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    context.user_data[AI_MODE] = False
    await update.message.reply_text(
        "<b>IT-технології, з якими працюю:</b>\n"
        "• Backend: TypeScript, Node.js, NestJS, Express\n"
        "• Python: FastAPI, python-telegram-bot\n"
        "• Бази даних: PostgreSQL, MongoDB, SQLite, Prisma\n"
        "• Frontend: React, Vite, Tailwind CSS\n"
        "• Інфраструктура: Docker, Git, CI/CD\n"
        "• AI: LLM API (Groq, Claude), MCP",
        parse_mode=ParseMode.HTML,
    )


async def show_contacts(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    context.user_data[AI_MODE] = False
    await update.message.reply_text(
        f"<b>Телефон:</b> {STUDENT['phone']}\n<b>E-mail:</b> {STUDENT['email']}",
        parse_mode=ParseMode.HTML,
    )


async def enter_ai_mode(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    context.user_data[AI_MODE] = True
    await update.message.reply_text(
        f"Режим AI ({GROQ_MODEL} через Groq). Напишіть свій запит.\nЩоб вийти — оберіть інший пункт меню."
    )


async def handle_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not context.user_data.get(AI_MODE):
        await update.message.reply_text("Оберіть пункт меню або натисніть «🤖 Prompt AI».", reply_markup=KEYBOARD)
        return

    await context.bot.send_chat_action(chat_id=update.effective_chat.id, action=ChatAction.TYPING)
    try:
        answer = await ask_groq(update.message.text)
    except httpx.HTTPError:
        log.exception("Groq request failed")
        await update.message.reply_text("Не вдалося отримати відповідь від AI. Спробуйте ще раз.")
        return

    # Telegram limits one message to 4096 characters.
    for start_index in range(0, len(answer), 4096):
        await update.message.reply_text(answer[start_index : start_index + 4096])


def build_app() -> Application:
    app = Application.builder().token(TELEGRAM_TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    menu_handlers = {
        Menu.STUDENT: show_student,
        Menu.IT: show_it,
        Menu.CONTACTS: show_contacts,
        Menu.AI: enter_ai_mode,
    }
    for item, handler in menu_handlers.items():
        app.add_handler(MessageHandler(filters.Text([item]), handler))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_text))
    return app


def main() -> None:
    app = build_app()
    if WEBHOOK_URL:
        log.info("Webhook mode on port %s", PORT)
        app.run_webhook(listen="0.0.0.0", port=PORT, url_path="telegram", webhook_url=f"{WEBHOOK_URL}/telegram")
    else:
        log.info("Polling mode")
        app.run_polling()


if __name__ == "__main__":
    main()
