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
