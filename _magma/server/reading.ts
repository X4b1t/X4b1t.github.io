import { intent } from "../src/conversation";
import { library, sources, stories } from "../src/library";

export function bookCommand(command: string, query: string, sequence: number) {
  const id =
    command === "/fact"
      ? stories[sequence % stories.length]
      : intent(query.slice(0, 220));
  if (!id || id === "mix")
    return "Задай вопрос после /ask, например «/ask Почему мята холодит?». Для короткой истории отправь /fact. Подбор вкуса доступен в приложении.";
  const { title, body, refs } = library[id];
  return [title, body, ...refs.map((key) => sources[key].join("\n"))].join(
    "\n\n",
  );
}
