import { NextResponse } from "next/server";
import { z } from "zod";
import { captureChannelScreenshot } from "@/lib/screenshot";
import { createChannelReport } from "@/lib/report";
import { fetchTranscriptText } from "@/lib/transcript";
import { getLatestVideos, getMostPopularVideos, resolveChannel } from "@/lib/youtube";

export const runtime = "nodejs";
export const maxDuration = 60;

const scrapeSchema = z.object({
  channelUrl: z.string().trim().min(3, "Kanal linki bos olamaz."),
});

export async function POST(request: Request) {
  const startedAt = Date.now();

  try {
    const body = await request.json();
    const { channelUrl } = scrapeSchema.parse(body);

    console.log(`[scrape] Basladi: ${channelUrl}`);
    console.log("[scrape] Kanal sayfasi arka planda aciliyor ve ekran goruntusu hazirlaniyor.");
    const screenshotPromise = captureChannelScreenshot(channelUrl);

    console.log("[scrape] YouTube API ile kanal bilgileri cekiliyor.");
    const channel = await resolveChannel(channelUrl);

    console.log(`[scrape] Kanal bulundu: ${channel.title} (${channel.id})`);
    const [popularVideos, latestVideos] = await Promise.all([
      getMostPopularVideos(channel.id, 10),
      getLatestVideos(channel.id, 5),
    ]);
    const video = popularVideos[0];
    if (!video) throw new Error("Bu kanal icin populer video bulunamadi.");

    console.log(`[scrape] En populer video bulundu: ${video.title} (${video.viewCount} izlenme)`);
    const transcript = await fetchTranscriptText(video.url);

    console.log("[scrape] Ekran goruntusu bekleniyor.");
    const screenshot = await screenshotPromise;

    console.log("[scrape] TXT dosyasi uretiliyor.");
    const report = createChannelReport({ channel, video, popularVideos, latestVideos, transcript });

    console.log(`[scrape] Tamamlandi: ${Date.now() - startedAt}ms`);

    return NextResponse.json({
      ok: true,
      channel,
      video,
      popularVideos,
      latestVideos,
      screenshot,
      report,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen hata olustu.";
    console.error("[scrape] Hata:", message);

    return NextResponse.json(
      {
        ok: false,
        error: message,
      },
      { status: 400 },
    );
  }
}
