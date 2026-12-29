import { test as base, expect, type Page } from "@playwright/test";

declare global {
  const F: typeof import("../../src/core/index");
  const T: Window["T"];
}

export interface Seen {
  messages: string[];
  errors(): string[];
  warnings(): string[];
}

const heard = new WeakMap<Page, string[]>();

export const test = base.extend<{ seen: Seen }>({
  page: async ({ page }, use) => {
    const messages: string[] = [];
    heard.set(page, messages);
    page.on("pageerror", (e) => messages.push(`error: ${e.message}`));
    page.on("console", (m) => {
      if (m.location().url.endsWith("/favicon.ico")) return;
      if (m.type() === "error" || m.type() === "warning") messages.push(`${m.type()}: ${m.text()}`);
    });
    await page.goto("/test.html");
    await page.waitForSelector("html[data-ready]", { state: "attached" });
    await use(page);
  },
  seen: async ({ page }, use) => {
    const messages = heard.get(page)!;
    await use({
      messages,
      errors: () => messages.filter((m) => m.startsWith("error")),
      warnings: () => messages.filter((m) => m.startsWith("warning")),
    });
  },
});

export { expect };

export async function drag(page: Page, from: number, to: number, release = true) {
  const b = (await page.locator("button").first().boundingBox())!;
  const y = b.y + b.height * 0.12;
  await page.mouse.move(b.x + b.width * from, y);
  await page.mouse.down();
  for (let i = 1; i <= 16; i++) {
    await page.mouse.move(b.x + b.width * (from + ((to - from) * i) / 16), y);
    await page.waitForTimeout(16);
  }
  if (release) await page.mouse.up();
}
