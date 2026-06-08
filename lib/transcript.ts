import { getApifyConfig } from "@/lib/config";
import { fetchTranscript } from "youtube-transcript";

type TranscriptSegment = {
  text?: string;
};

function extractApifyTranscript(items: any[]) {
  const item = items.find(Boolean);
  if (!item) return "";

  if (typeof item.transcript === "string") return item.transcript;
  if (typeof item.transcriptText === "string") return item.transcriptText;
  if (typeof item.transcript_text === "string") return item.transcript_text;
  if (typeof item.text === "string") return item.text;

  const possibleSegments = item.segments || item.transcriptSegments || item.transcript_segments;
  if (Array.isArray(possibleSegments)) {
    return possibleSegments.map((segment: TranscriptSegment) => segment.text).filter(Boolean).join(" ");
  }

  return "";
}

async function fetchWithApify(videoUrl: string) {
  const { token, actorId } = getApifyConfig();
  if (!token || !actorId) return "";

  const actorPath = actorId.replace("/", "~");
  const url = new URL(`https://api.apify.com/v2/acts/${actorPath}/run-sync-get-dataset-items`);
  url.searchParams.set("token", token);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35_000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        videoUrl,
        targetLanguage: "tr",
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Apify transcript hatasi: ${response.status} ${detail.slice(0, 180)}`);
    }

    const items = (await response.json()) as any[];
    return extractApifyTranscript(items);
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchTranscriptText(videoUrl: string) {
  try {
    console.log("[scrape] Transcript acik kaynak paket ile deneniyor.");
    const transcript = await fetchTranscript(videoUrl, { lang: "tr" });
    const text = transcript.map((segment) => segment.text).filter(Boolean).join(" ").trim();

    if (text) return text;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Transcript paketi hata verdi.";
    console.warn("[scrape] Turkce transcript bulunamadi, varsayilan dil deneniyor:", message);
  }

  try {
    const transcript = await fetchTranscript(videoUrl);
    const text = transcript.map((segment) => segment.text).filter(Boolean).join(" ").trim();

    if (text) return text;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Varsayilan transcript alinamadi.";
    console.warn("[scrape] Acik kaynak transcript basarisiz, Apify fallback deneniyor:", message);
  }

  const apifyText = (await fetchWithApify(videoUrl)).trim();
  if (apifyText) return apifyText;

  throw new Error("Video transkripti alinamadi. Videoda altyazi olmayabilir veya transcript servisi yanit vermemis olabilir.");
}
