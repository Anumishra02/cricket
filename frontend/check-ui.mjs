import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const width of [1440, 390, 768, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: 960 },
      reducedMotion: width === 768 ? "reduce" : "no-preference",
      hasTouch: width === 390,
    });
    page.on("pageerror", (err) => console.log(err));
    await page.goto("http://127.0.0.1:7860");
    await page.getByText("863", { exact: true }).waitFor();
    await page.locator(".season").waitFor({ timeout: 4000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(tmpdir(), "crease-screen" + width + ".jpg"),
      quality: 80,
    });
    await page.mouse.move(60, 118);
    await page.locator("h1").hover();
    await page.waitForTimeout(480);
    const state = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      visible:
        Number(
          getComputedStyle(document.querySelector(".mix-blend-difference"))
            .opacity,
        ) > 0,
    }));
    if (
      state.width > width ||
      state.visible !== (width === 1440 || width === 320)
    )
      throw Error("Unexpected layout or cursor at " + width);
    console.log("Passed", width);
    await page.getByText("Champions", { exact: true }).click();
    await page
      .getByText("Gujarat Titans", { exact: true })
      .first()
      .waitFor({ timeout: 4000 });
    await page.getByText("17,912").waitFor({ timeout: 3000 });
    await page.getByText("Browse questions", { exact: true }).first().click();
    await page.getByRole("button", { name: "Bowling", exact: true }).click();
    await page
      .getByText("Best bowling figures in an innings", { exact: true })
      .click();
    await page
      .getByText("Jasprit Bumrah · 5/10", { exact: true })
      .waitFor({ timeout: 4000 });
    await page.close();
  }
} finally {
  await browser.close();
}
