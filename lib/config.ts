import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

let docsCache: Record<string, string> | null = null;

function readDocsEnv() {
  if (docsCache) return docsCache;

  docsCache = {};
  const docsPath = path.join(process.cwd(), "docs.txt");

  if (!existsSync(docsPath)) return docsCache;

  const lines = readFileSync(docsPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;

    const [key, ...valueParts] = trimmed.split("=");
    docsCache[key.trim()] = valueParts.join("=").trim();
  }

  return docsCache;
}

export function getConfigValue(...keys: string[]) {
  const docsEnv = readDocsEnv();

  for (const key of keys) {
    const envValue = process.env[key];
    if (envValue) return envValue;

    const docsValue = docsEnv[key];
    if (docsValue) return docsValue;
  }

  return "";
}

export function getYoutubeApiKey() {
  const key = getConfigValue("YOUTUBE_API_KEY", "youtube_api");
  if (!key) {
    throw new Error("YouTube API anahtari bulunamadi. .env.local veya docs.txt icine YOUTUBE_API_KEY ekleyin.");
  }

  return key;
}

export function getApifyConfig() {
  return {
    token: getConfigValue("APIFY_API_TOKEN"),
    actorId: getConfigValue("APIFY_ACTOR_ID") || "pintostudio/youtube-transcript-scraper",
  };
}
