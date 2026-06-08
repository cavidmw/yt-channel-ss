"use client";

import { AlertTriangle, ArrowUpRight, Clipboard, Download, FileText, ImageDown, Loader2, Send } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

type VideoSummary = {
  title: string;
  viewCount: string;
  url: string;
  thumbnailUrl?: string;
};

type ScrapeResult = {
  channel: {
    title: string;
    description: string;
    viewCount: string;
    subscriberCount?: string;
    thumbnailUrl?: string;
  };
  video: VideoSummary;
  popularVideos: VideoSummary[];
  latestVideos: VideoSummary[];
  screenshot: {
    fileName: string;
    dataUrl: string;
  };
  report: {
    fileName: string;
    text: string;
    dataUrl: string;
  };
};

const loadingMessages = [
  "Kanalın videolar sekmesi açılıyor",
  "Ekran görüntüsü hazırlanıyor",
  "YouTube API verileri çekiliyor",
  "TXT dosyası oluşturuluyor",
];

export default function Home() {
  const [channelUrl, setChannelUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScrapeResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);

  const avatarLetter = useMemo(() => result?.channel.title.trim().slice(0, 1).toUpperCase() || "K", [result]);

  useEffect(() => {
    if (!loading) return;

    setMessageIndex(0);
    const timer = window.setInterval(() => {
      setMessageIndex((current) => (current + 1) % loadingMessages.length);
    }, 1700);

    return () => window.clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [result?.channel.thumbnailUrl]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setResult(null);
    setError("");
    setCopied(false);

    try {
      const response = await fetch("/api/scrape", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ channelUrl }),
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "İşlem tamamlanamadı.");
      }

      setResult(data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }

  async function copyScreenshot() {
    if (!result?.screenshot.dataUrl) return;

    try {
      const sourceBlob = await (await fetch(result.screenshot.dataUrl)).blob();
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.getContext("2d")?.drawImage(image, 0, 0);
          canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Görsel dönüştürülemedi."))), "image/png");
        };
        image.onerror = () => reject(new Error("Görsel okunamadı."));
        image.src = URL.createObjectURL(sourceBlob);
      });
      const ClipboardItemCtor = (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;

      if (!ClipboardItemCtor || !navigator.clipboard?.write) {
        throw new Error("Görsel pano desteği yok.");
      }

      await navigator.clipboard.write([new ClipboardItemCtor({ "image/png": pngBlob })]);
    } catch {
      await navigator.clipboard.writeText(result.screenshot.dataUrl);
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <main className="shell">
      <div className="ambient" />
      <div className="noise" />

      <section className="search-stage">
        <h1>YouTube Kanal Kazıyıcı</h1>

        <form className="search-form" onSubmit={onSubmit}>
          <input
            aria-label="YouTube kanal linki"
            value={channelUrl}
            onChange={(event) => setChannelUrl(event.target.value)}
            placeholder="YouTube kanal linki veya @handle"
            disabled={loading}
          />
          <button type="submit" aria-label="Scrape et" disabled={loading || channelUrl.trim().length < 2}>
            {loading ? <Loader2 className="spin" size={23} /> : <Send size={22} />}
          </button>
        </form>

        {loading ? (
          <div className="loading-line">
            <span />
            {loadingMessages[messageIndex]}
          </div>
        ) : null}

        {error ? (
          <div className="alert">
            <AlertTriangle size={18} />
            {error}
          </div>
        ) : null}
      </section>

      {result ? (
        <section className="result-stage">
          <div className="channel-strip">
            {!avatarFailed && result.channel.thumbnailUrl ? (
              <img
                src={result.channel.thumbnailUrl}
                alt={result.channel.title}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <div className="avatar-fallback">{avatarLetter}</div>
            )}
            <div>
              <span>API ile çekilen kanal</span>
              <strong>{result.channel.title}</strong>
            </div>
          </div>

          <div className="result-grid">
            <article className="result-card screenshot-card">
              <div className="card-top">
                <div>
                  <ImageDown size={18} />
                  <span>Ekran görüntüsü</span>
                </div>
                <a href={result.screenshot.dataUrl} download={result.screenshot.fileName}>
                  <Download size={18} />
                  İndir
                </a>
              </div>
              <img className="screenshot" src={result.screenshot.dataUrl} alt="YouTube kanal videolar ekran görüntüsü" />
              <button className="copy-btn" type="button" onClick={copyScreenshot}>
                <Clipboard size={18} />
                {copied ? "Kopyalandı" : "Kopyala"}
              </button>
            </article>

            <article className="result-card file-card">
              <div className="card-top">
                <div>
                  <FileText size={18} />
                  <span>TXT önizleme</span>
                </div>
                <a href={result.report.dataUrl} download={result.report.fileName}>
                  <Download size={18} />
                  TXT indir
                </a>
              </div>
              <div className="file-name">
                {result.report.fileName}
                <ArrowUpRight size={18} />
              </div>
              <div className="preview-wrap">
                <pre>{result.report.text}</pre>
                <div className="preview-fade" />
              </div>
            </article>
          </div>
        </section>
      ) : null}
    </main>
  );
}
