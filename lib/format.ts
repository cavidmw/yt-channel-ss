export function formatNumber(value?: string | number) {
  const number = typeof value === "string" ? Number(value) : value;

  if (number === undefined || !Number.isFinite(number)) return "0";

  return new Intl.NumberFormat("tr-TR").format(number);
}

export function safeFileName(name: string) {
  const cleaned = name
    .normalize("NFKC")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return `${cleaned || "youtube-kanal"}.txt`;
}
