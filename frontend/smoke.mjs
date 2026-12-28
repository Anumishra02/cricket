import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  await page.goto("http://127.0.0.1:7860");
  await page.getByText("863", { exact: true }).waitFor();
  await page.getByLabel("Match", { exact: true }).selectOption("1312200");
  await page.getByText("Over 20", { exact: true }).waitFor();
  await page
    .getByLabel("Question", { exact: true })
    .fill("Runs in last five overs");
  await page.getByLabel("Ask question").click();
  await page.getByText("36 runs").waitFor();
  await page.getByLabel("Source data").click();
  await page.locator("table").waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  if (
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  )
    throw Error("Mobile overflow");
  console.log("Browser smoke passed");
} finally {
  await browser.close();
}
