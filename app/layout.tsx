import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kanal Kazıyıcı",
  description: "YouTube kanal ekran goruntusu, metadata ve transkript cikti araci.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
