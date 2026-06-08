# YouTube Kanal Kazıyıcı

Modern siyah-kırmızı iOS glass tasarımlı, Next.js tabanlı kişisel YouTube kanal scrape aracı.

## Özellikler

- YouTube kanal linki, kanal ID veya `@handle` kabul eder.
- Arka planda kanal sayfasını açıp ekran görüntüsü üretir.
- YouTube Data API ile kanal adı, açıklaması ve toplam izlenmesini çeker.
- Kanalın en popüler videosunu bulur.
- Transkripti önce açık kaynak `youtube-transcript` paketiyle dener, gerekirse Apify fallback kullanır.
- Kanal adıyla isimlendirilmiş indirilebilir TXT dosyası üretir.
- Ekran görüntüsü arayüzden kopyalanabilir ve indirilebilir.

## Lokal Çalıştırma

```bash
npm install
npm run dev
```

Uygulama varsayılan olarak `http://127.0.0.1:3000` adresinde açılır.

## Environment Variables

Lokal geliştirmede mevcut `docs.txt` ve `cookies.json` otomatik okunur. Vercel için Project Settings > Environment Variables alanına şunları ekleyin:

```env
YOUTUBE_API_KEY=
APIFY_API_TOKEN=
APIFY_ACTOR_ID=pintostudio/youtube-transcript-scraper
YOUTUBE_COOKIES_JSON=
```

`YOUTUBE_COOKIES_JSON`, `cookies.json` içindeki tüm JSON dizisinin tek satır olarak yapıştırılmış halidir.

## Deploy

```bash
npm run build
```

Build başarılıysa projeyi Vercel’e import edin. API route Node.js runtime kullanır ve `vercel.json` içinde 60 saniyelik fonksiyon süresi tanımlıdır.
