import chromium from "@sparticuz/chromium";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import puppeteer, { type CookieParam, type Page } from "puppeteer-core";

type BrowserCookie = {
  domain?: string;
  expirationDate?: number;
  httpOnly?: boolean;
  name: string;
  path?: string;
  sameSite?: string | null;
  secure?: boolean;
  value: string;
};

function normalizeChannelUrl(input: string) {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("@")) return `https://www.youtube.com/${trimmed}`;
  if (/^UC[\w-]{20,}$/i.test(trimmed)) return `https://www.youtube.com/channel/${trimmed}`;
  return `https://www.youtube.com/@${trimmed.replace(/^@/, "")}`;
}

function toVideosUrl(input: string) {
  const url = new URL(normalizeChannelUrl(input));
  const parts = url.pathname.split("/").filter(Boolean);

  if (parts[parts.length - 1] !== "videos") {
    parts.push("videos");
  }

  url.pathname = `/${parts.join("/")}`;
  url.search = "";
  url.hash = "";

  return url.toString();
}

function mapSameSite(value?: string | null): CookieParam["sameSite"] | undefined {
  if (!value) return undefined;
  if (value === "no_restriction") return "None";
  if (value.toLowerCase() === "strict") return "Strict";
  if (value.toLowerCase() === "lax") return "Lax";
  return undefined;
}

function loadCookies(): CookieParam[] {
  const raw = process.env.YOUTUBE_COOKIES_JSON || (() => {
    const cookiePath = path.join(process.cwd(), "cookies.json");
    return existsSync(cookiePath) ? readFileSync(cookiePath, "utf8") : "";
  })();

  if (!raw) return [];

  try {
    const cookies = JSON.parse(raw) as BrowserCookie[];
    return cookies
      .filter((cookie) => cookie.name && cookie.value)
      .map((cookie) => ({
        name: cookie.name,
        value: cookie.value,
        domain: cookie.domain || ".youtube.com",
        path: cookie.path || "/",
        httpOnly: Boolean(cookie.httpOnly),
        secure: Boolean(cookie.secure),
        sameSite: mapSameSite(cookie.sameSite),
        expires: cookie.expirationDate ? Math.floor(cookie.expirationDate) : undefined,
      }));
  } catch {
    console.warn("[scrape] cookies.json okunamadi; oturumsuz devam ediliyor.");
    return [];
  }
}

async function getExecutablePath() {
  if (process.env.CHROME_EXECUTABLE_PATH) return process.env.CHROME_EXECUTABLE_PATH;

  const localCandidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  ];

  const localPath = localCandidates.find((candidate) => existsSync(candidate));
  if (localPath) return localPath;

  return chromium.executablePath();
}

async function acceptCookieDialog(page: Page) {
  const labels = ["Tümünü kabul et", "Accept all", "I agree", "Kabul et"];

  for (const label of labels) {
    const buttons = await page.$$("button");
    for (const button of buttons) {
      const text = await page.evaluate((element: HTMLElement) => element.innerText, button).catch(() => "");
      if (text?.includes(label)) {
        await button.click().catch(() => undefined);
        await new Promise((resolve) => setTimeout(resolve, 700));
        return;
      }
    }
  }
}

export async function captureChannelScreenshot(channelUrl: string) {
  const targetUrl = toVideosUrl(channelUrl);
  const executablePath = await getExecutablePath();

  const browser = await puppeteer.launch({
    executablePath,
    args: [
      ...chromium.args,
      "--disable-blink-features=AutomationControlled",
      "--lang=tr-TR,tr",
      "--window-size=1440,1100",
    ],
    defaultViewport: {
      width: 1440,
      height: 1100,
      deviceScaleFactor: 1,
    },
    headless: true,
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    );
    await page.setExtraHTTPHeaders({
      "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
    });

    const cookies = loadCookies();
    if (cookies.length) {
      console.log(`[scrape] ${cookies.length} YouTube cookie yuklendi.`);
      await page.setCookie(...cookies);
    }

    console.log(`[scrape] Kanal sayfasi aciliyor: ${targetUrl}`);
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForSelector("ytd-app, body", { timeout: 20_000 });
    await acceptCookieDialog(page);
    await page.mouse.move(320, 420, { steps: 16 });
    await new Promise((resolve) => setTimeout(resolve, 1800));
    await page.mouse.wheel({ deltaY: 420 });
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await page.mouse.wheel({ deltaY: -260 });
    await page.mouse.move(12, 12, { steps: 18 });
    await new Promise((resolve) => setTimeout(resolve, 1800));

    const buffer = await page.screenshot({
      type: "jpeg",
      quality: 84,
      fullPage: false,
    });

    return {
      fileName: "kanal-ekran-goruntusu.jpg",
      dataUrl: `data:image/jpeg;base64,${Buffer.from(buffer).toString("base64")}`,
    };
  } finally {
    await browser.close();
  }
}
