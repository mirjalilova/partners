"""Run the Telegram bot in long-polling mode: python -m app.bot"""
import asyncio
import logging

from aiogram import Bot, Dispatcher

from app.bot.handlers import router
from app.core.config import settings

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("contractflow.bot")


async def main() -> None:
    if not settings.telegram_bot_token:
        log.warning("TELEGRAM_BOT_TOKEN not set — bot disabled.")
        return
    bot = Bot(settings.telegram_bot_token)
    dp = Dispatcher()
    dp.include_router(router)
    log.info("ContractFlow bot started (long-polling)…")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
