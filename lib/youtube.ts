import { getYoutubeApiKey } from "@/lib/config";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

export type ChannelInfo = {
  id: string;
  title: string;
  description: string;
  viewCount: string;
  subscriberCount?: string;
  videoCount?: string;
  thumbnailUrl?: string;
  url: string;
};

export type VideoInfo = {
  id: string;
  title: string;
  description: string;
  viewCount: string;
  thumbnailUrl?: string;
  url: string;
};

type ChannelLookup =
  | { type: "id"; value: string }
  | { type: "handle"; value: string }
  | { type: "username"; value: string }
  | { type: "search"; value: string };

function pickThumbnail(thumbnails?: Record<string, { url?: string }>) {
  return (
    thumbnails?.maxres?.url ||
    thumbnails?.high?.url ||
    thumbnails?.medium?.url ||
    thumbnails?.default?.url
  );
}

async function youtubeFetch<T>(pathName: string, params: Record<string, string>) {
  const url = new URL(`${YOUTUBE_API_BASE}/${pathName}`);
  url.searchParams.set("key", getYoutubeApiKey());

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url, { cache: "no-store" });
  const data = (await response.json()) as T & { error?: { message?: string } };

  if (!response.ok) {
    throw new Error(data.error?.message || `YouTube API hatasi: ${response.status}`);
  }

  return data;
}

function normalizeInput(input: string) {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("@")) return `https://www.youtube.com/${trimmed}`;
  if (/^UC[\w-]{20,}$/i.test(trimmed)) return `https://www.youtube.com/channel/${trimmed}`;
  return `https://www.youtube.com/@${trimmed.replace(/^@/, "")}`;
}

function parseChannelLookup(input: string): ChannelLookup {
  const normalized = normalizeInput(input);
  const url = new URL(normalized);
  const segments = url.pathname.split("/").filter(Boolean);
  const first = segments[0] || "";

  if (first.startsWith("@")) return { type: "handle", value: first };
  if (first === "channel" && segments[1]) return { type: "id", value: segments[1] };
  if (first === "user" && segments[1]) return { type: "username", value: segments[1] };
  if ((first === "c" || first) && segments[1]) return { type: "search", value: segments.slice(1).join(" ") };
  if (first) return { type: "search", value: first.replace(/^@/, "") };

  throw new Error("Gecerli bir YouTube kanal linki girin.");
}

function mapChannel(item: any): ChannelInfo {
  return {
    id: item.id,
    title: item.snippet?.title || "Bilinmeyen Kanal",
    description: item.snippet?.description || "",
    viewCount: item.statistics?.viewCount || "0",
    subscriberCount: item.statistics?.subscriberCount,
    videoCount: item.statistics?.videoCount,
    thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
    url: `https://www.youtube.com/channel/${item.id}`,
  };
}

async function getChannelByParams(params: Record<string, string>) {
  const data = await youtubeFetch<{ items?: any[] }>("channels", {
    part: "snippet,statistics",
    ...params,
  });

  return data.items?.[0] ? mapChannel(data.items[0]) : null;
}

async function searchChannel(query: string) {
  const search = await youtubeFetch<{ items?: any[] }>("search", {
    part: "snippet",
    type: "channel",
    q: query,
    maxResults: "1",
  });

  const channelId = search.items?.[0]?.snippet?.channelId;
  if (!channelId) return null;

  return getChannelByParams({ id: channelId });
}

export async function resolveChannel(input: string) {
  const lookup = parseChannelLookup(input);
  let channel: ChannelInfo | null = null;

  if (lookup.type === "id") {
    channel = await getChannelByParams({ id: lookup.value });
    if (channel) return channel;
  }

  if (lookup.type === "handle") {
    channel = await getChannelByParams({ forHandle: lookup.value });
    if (channel) return channel;
    channel = await searchChannel(lookup.value);
    if (channel) return channel;
  }

  if (lookup.type === "username") {
    channel = await getChannelByParams({ forUsername: lookup.value });
    if (channel) return channel;
    channel = await searchChannel(lookup.value);
    if (channel) return channel;
  }

  channel = await searchChannel(lookup.value);
  if (channel) return channel;

  throw new Error("Kanal bulunamadi. Linki veya kanal adini kontrol edin.");
}

export async function getMostPopularVideo(channelId: string) {
  const videos = await getMostPopularVideos(channelId, 1);
  const video = videos[0];
  if (!video) throw new Error("Bu kanal icin populer video bulunamadi.");
  return video;
}

async function getVideoDetails(videoIds: string[]) {
  if (!videoIds.length) return [];

  const details = await youtubeFetch<{ items?: any[] }>("videos", {
    part: "snippet,statistics",
    id: videoIds.join(","),
  });

  const byId = new Map((details.items || []).map((item) => [item.id, item]));

  return videoIds
    .map((videoId): VideoInfo | null => {
      const item = byId.get(videoId);
      if (!item) return null;

      return {
        id: videoId,
        title: item.snippet?.title || "Bilinmeyen Video",
        description: item.snippet?.description || "",
        viewCount: item.statistics?.viewCount || "0",
        thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
        url: `https://www.youtube.com/watch?v=${videoId}`,
      };
    })
    .filter((video): video is VideoInfo => video !== null);
}

async function getVideosBySearch(channelId: string, order: "date" | "viewCount", limit: number) {
  const search = await youtubeFetch<{ items?: any[] }>("search", {
    part: "snippet",
    type: "video",
    channelId,
    order,
    maxResults: String(limit),
  });

  const videoIds = (search.items || [])
    .map((item) => item.id?.videoId)
    .filter((videoId): videoId is string => Boolean(videoId));

  return getVideoDetails(videoIds);
}

export async function getMostPopularVideos(channelId: string, limit = 10) {
  const videos = await getVideosBySearch(channelId, "viewCount", limit);
  if (!videos.length) throw new Error("Bu kanal icin populer video bulunamadi.");
  return videos;
}

export async function getLatestVideos(channelId: string, limit = 5) {
  const videos = await getVideosBySearch(channelId, "date", limit);
  if (!videos.length) throw new Error("Bu kanal icin son video bulunamadi.");
  return videos;
}
