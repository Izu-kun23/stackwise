export const CURRENCIES = { USD: "US dollars", GBP: "British pounds", EUR: "Euros", NGN: "Nigerian naira", GHS: "Ghanaian cedi", KES: "Kenyan shillings", ZAR: "South African rand", INR: "Indian rupees" } as const;
export type Currency = keyof typeof CURRENCIES;
export type Rates = Record<Currency, number>;

export function money(usd: number, currency: Currency, rate: number, exact = false): string {
  const v = usd * rate;
  const digits = exact && v < 100 && v % 1 > 0.004 ? 2 : 0;
  if (v > 0 && v < 1 && !digits) return `under ${new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(1)}`;
  return new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}
export const count = (n: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n);
export const day = (d: string | Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
export const moment = (d: string | Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

const STALE_DAYS = 90;
export function checked(verifiedAt: string | null): { text: string; stale: boolean } {
  if (!verifiedAt) return { text: "Not yet checked against the provider", stale: true };
  return { text: `Checked ${day(verifiedAt)}`, stale: (Date.now() - new Date(verifiedAt).getTime()) / 86_400_000 > STALE_DAYS };
}
export function download(name: string, content: string | Blob, type = "text/markdown;charset=utf-8") {
  const url = typeof content === "string" && content.startsWith("data:") ? content : URL.createObjectURL(typeof content === "string" ? new Blob([content], { type }) : content);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  if (url.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const fileName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
