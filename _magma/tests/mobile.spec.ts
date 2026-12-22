import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 390, height: 844 } });
test("Gift, profile, CRM and cancellation", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Подарок").click();
  await button("Получить код").click();
  const code = await page.getByText(/^M-[A-F0-9]+$/).innerText();
  await button("CRM").click();
  await page.getByLabel("Поиск гостей").fill(code);
  await button("Выдать чай").click();
  await button("Подтвердить выдачу").click();
  await expect(page.getByText("Чай выдан")).toBeVisible();
  await button("Сомелье").click();
  await button("Тропики без мяты").click();
  await button("Открыть в конструкторе").click();
  await button("Турка").click();
  await page.getByText(/К бронированию ·/).click();
  await button("VIP-зона").click();
  await button("Стол №6").click();
  await button("Продолжить").click();
  await button("Подтвердить бронь").click();
  await page.reload();
  await button("Профиль").click();
  await expect(page.getByText(/^Стол №6 ·/)).toBeVisible();
  await button("Отменить бронь").click();
  await button("Да, отменить").click();
  await expect(page.getByText(/Отменено ·/)).toBeVisible();
});
test("Booking tour, availability, navigation and guest limit", async ({
  page,
}) => {
  await page.goto("/?booking");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Основной зал").click();
  await button("Стол №1").click();
  await button("Следующий стол").click();
  await expect(
    page.getByRole("heading", { name: /Вид из-за стола №/ }),
  ).toBeVisible();
  await button("Назад").click();
  await button("Назад").click();
  await button("Дата, время и гости").click();
  for (let i = 2; i < 8; i++) await button("Увеличить").click();
  await page.getByRole("button", { name: /Показать зал/ }).click();
  await button("Список столов").click();
  await expect(button("Стол №1")).toBeDisabled();
  await button("Стол №6").click();
  await button("Продолжить").click();
  await expect(page.getByText(/Гостей — 8/)).toBeVisible();
  await button("Закрыть").click();
  await expect(button("Продолжить")).toBeVisible();
});
test("Equipment changes before and during a booking", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/?builder");
  await button("Набор").click();
  await button("Тропики").click();
  await button("К бронированию · 2850 ₽").click();
  await button("Все столы").click();
  await button("Стол №6").click();
  await button("Изменить кальян · 2850 ₽").click();
  await button("Кокос").click();
  await button("На стол · 2750 ₽").click();
  await button("Продолжить").click();
  await expect(page.getByText(/Капля · Карбон · Кокос/)).toBeVisible();
  await button("Подтвердить бронь").click();
  await expect(page.getByText(/Стол №6 ·/)).toBeVisible();
  await button("Открыть CRM").click();
  await page.getByLabel("Поиск гостей").fill("Кокос");
  await expect(page.getByText(/Капля · Карбон · Кокос/).first()).toBeVisible();
});
