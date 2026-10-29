// HTML to PDF with headless Chromium. On Vercel (and other serverless hosts) it uses
// @sparticuz/chromium, which unpacks a Lambda-ready Chromium into /tmp; locally it uses
// CHROME_PATH or the Chrome / Edge already installed on the machine.
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const serverless = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const LOCAL_BROWSERS = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

async function launch() {
  if (serverless) {
    const chromium = (await import("@sparticuz/chromium")).default;
    chromium.setGraphicsMode = false;
    return puppeteer.launch({
      args: puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
      executablePath: await chromium.executablePath(),
      headless: "shell",
    });
  }
  const executablePath = process.env.CHROME_PATH || LOCAL_BROWSERS.find(path => existsSync(path));
  if (!executablePath) throw new Error("No local Chrome or Edge found for PDF rendering. Set CHROME_PATH.");
  return puppeteer.launch({ executablePath, headless: true });
}

// Renders a self-contained HTML document (A4 sizes come from its own @page CSS).
export async function htmlToPdf(html: string) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    // Web fonts load from Google Fonts; don't let a slow font hold the PDF hostage.
    await page.setContent(html, { waitUntil: "load", timeout: 20_000 }).catch(() => undefined);
    await page.evaluate(() => document.fonts.ready).catch(() => undefined);
    return await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, timeout: 30_000 });
  } finally {
    await browser.close().catch(() => undefined);
  }
}
