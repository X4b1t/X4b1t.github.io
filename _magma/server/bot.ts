import { bookCommand } from "./reading";
import { setTimeout as pause } from "node:timers/promises";
import { openStore } from "./store";
import { Problem } from "../src/domain";
const { BOT_TOKEN, APP_URL, DB_PATH = "magma.db" } = process.env;
if (!BOT_TOKEN || !APP_URL || new URL(APP_URL).protocol !== "https:")
  throw Error("Проверьте BOT_TOKEN и APP_URL");
const store = openStore(DB_PATH);
async function api(method: string, body: object) {
  const res = await fetch(
    "https://api.telegram.org/bot" + BOT_TOKEN + "/" + method,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(40000),
    },
  );
  const json = await res.json();
  if (!json.ok) throw Error(method + " failed");
  return json.result;
}
const button = { text: "Открыть Магму", web_app: { url: APP_URL } };
async function poll() {
  await api("setChatMenuButton", {
    menu_button: { type: "web_app", ...button },
  });
  let offset = 0;
  for (;;) {
    try {
      const updates = await api("getUpdates", {
        offset,
        timeout: 25,
        allowed_updates: ["message"],
      });
      for (const u of updates) {
        const m = u.message;
        if (
          m?.chat.type === "private" &&
          m.from?.id === m.chat.id &&
          /^\/(start|gift|id|fact|ask)(\s|$)/.test(m.text ?? "")
        ) {
          const actor = {
            id: String(m.from.id),
            name: [m.from.first_name, m.from.last_name].join(" ").trim(),
            admin: false,
          };
          let text = "Ваш Telegram ID — " + actor.id;
          const [command, ...words] = m.text.split(/\s+/);
          if (command === "/fact" || command === "/ask") {
            text = bookCommand(command, words.join(" "), u.update_id);
          } else if (command !== "/id") {
            try {
              const { me, bookings } = store.run(actor, { type: "gift" });
              text = me.used
                ? "Вы уже получили чай. До встречи в Магме!"
                : bookings.some((b) => b.status === "done")
                  ? "Первый визит завершён. Выберите стол на следующий вечер."
                  : "Магма · 18+\n\nНа первый визит дарим чайник чая. Покажите код " +
                    me.code +
                    " администратору. Получить подарок можно один раз.\n\nВыберите стол в приложении.\n\n/fact — история от сомелье\n/ask — задать вопрос о кальянах";
            } catch (e) {
              if (e instanceof Problem) text = e.message;
              else throw e;
            }
          }
          try {
            await api("sendMessage", {
              chat_id: m.chat.id,
              text,
              reply_markup: { inline_keyboard: [[button]] },
            });
          } catch {
            console.error("Не удалось доставить ответ бота");
          }
        }
        offset = u.update_id + 1;
      }
    } catch {
      console.error("Ошибка опроса Telegram");
      await pause(5000);
    }
  }
}
poll().catch(() => {
  console.error("Не удалось запустить бота");
  process.exitCode = 1;
});
