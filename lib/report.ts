import { formatNumber, safeFileName } from "@/lib/format";
import type { ChannelInfo, VideoInfo } from "@/lib/youtube";

type CreateReportInput = {
  channel: ChannelInfo;
  video: VideoInfo;
  popularVideos: VideoInfo[];
  latestVideos: VideoInfo[];
  transcript: string;
};

function formatVideoList(videos: VideoInfo[]) {
  return videos.map((item, index) => `${index + 1}. ${item.title} - ${formatNumber(item.viewCount)} izlenme`);
}

export function createChannelReport({ channel, video, popularVideos, latestVideos, transcript }: CreateReportInput) {
  const text = [
    `Kanal Adı: ${channel.title}`,
    "Kanal Açıklaması:",
    channel.description || "Açıklama bulunamadı.",
    `Toplam İzlenme: ${formatNumber(channel.viewCount)}`,
    "",
    "En Popüler Video",
    `Başlık: ${video.title}`,
    `İzlenme: ${formatNumber(video.viewCount)}`,
    `Link: ${video.url}`,
    "",
    "En Popüler 10 Video",
    ...formatVideoList(popularVideos),
    "",
    "Son Yüklenen 5 Video",
    ...formatVideoList(latestVideos),
    "",
    "Transkript:",
    transcript || "Transkript bulunamadı.",
    "",
  ].join("\n");

  return {
    fileName: safeFileName(channel.title),
    text,
    dataUrl: `data:text/plain;charset=utf-8;base64,${Buffer.from(text, "utf8").toString("base64")}`,
  };
}
