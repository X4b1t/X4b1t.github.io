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
  await expect(page.getByRole("main").getByText("Чай выдан")).toBeVisible();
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
  await page.getByText(/^Все миксы/).click();
  await expect(page.getByText(/Капля · Карбон · Кокос/).first()).toBeVisible();
});
test("Detail view and table camera load on a phone", async ({ page }) => {
  await page.goto("/?builder");
  await expect(page.locator(".studio.ready canvas")).toBeVisible();
  await page.getByRole("button", { name: "Чаша крупно" }).click();
  await page.getByRole("button", { name: "Ананас", exact: true }).click();
  await page.getByRole("button", { name: "Весь кальян" }).click();
  await page.goto("/?booking");
  await page.getByRole("button", { name: "Основной зал" }).click();
  await page.getByRole("button", { name: "Стол №4", exact: true }).click();
  await expect(page.locator(".lens.ready canvas")).toHaveAccessibleName(
    "Вид из-за стола №4",
  );
  await page.getByRole("button", { name: "Собрать кальян" }).click();
  await page.getByRole("button", { name: "Кокос", exact: true }).click();
  await page.getByRole("button", { name: /На стол ·/ }).click();
  await page.getByRole("button", { name: "Продолжить" }).click();
  await expect(page.getByText(/Конус · Сталь · Кокос/)).toBeVisible();
});
test("Wheel, voucher and CRM", async ({ page }) => {
  await page.goto("/?wheel");
  await page.getByRole("button", { name: /Крутить ·/ }).click();
  const code = await page.locator(".reward-code").innerText();
  await page.getByText("Моя карта и призы").click();
  await expect(page.getByText(code)).toBeVisible();
  await page.getByRole("button", { name: "CRM", exact: true }).click();
  await page.getByLabel("Поиск гостей").fill(code);
  await page.getByText("Выдать приз").click();
  await page.getByText("Подтвердить приз").click();
  await expect(page.getByText("Приз выдан")).toBeVisible();
  await page.goto("/?club");
  await expect(page.getByText("Пока нет активных призов")).toBeVisible();
});

test("Interior tour, cutaway and selected seat share a booking", async ({
  page,
}) => {
  await page.goto("/?booking&tour");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  for (const name of ["Вход", "Бар", "Кабинки", "У окон"]) {
    await button(name).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(
      page.locator(".tour:not(.flying) canvas:not(.halos)"),
    ).toBeVisible();
  }
  await button("К выбору стола").click();
  await button("Основной зал").click();
  await button("Стол №4").click();
  await button("Вид в 3D").click();
  await expect(page.getByLabel("Интерактивная 3D-модель Магмы")).toBeVisible();
  await button("Фоторакурс").click();
  await expect(page.locator(".lens.ready canvas")).toHaveAccessibleName(
    "Вид из-за стола №4",
  );
  await button("Продолжить").click();
  await expect(button("Подтвердить бронь")).toBeVisible();
});
