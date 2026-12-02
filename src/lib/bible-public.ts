import { BIBLE_BOOKS, type BibleBookInfo } from "@/lib/bible";
import { fold } from "@/lib/text";

export const PUBLIC_BIBLE_VERSIONS = ["TB", "ALM1911", "BLIVRE", "KJV", "ARC", "NVI"] as const;
export const DEFAULT_PUBLIC_VERSION = "TB";

export const isPublicVersion = (code: string): boolean => (PUBLIC_BIBLE_VERSIONS as readonly string[]).includes(code);

export function publicVersionFrom(value: string | string[] | undefined): string {
  const code = (Array.isArray(value) ? value[0] : value)?.toUpperCase() ?? "";
  return isPublicVersion(code) ? code : DEFAULT_PUBLIC_VERSION;
}

export const bookSlug = (book: BibleBookInfo): string =>
  fold(book.namePt)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const findBookBySlug = (slug: string): BibleBookInfo | null => BIBLE_BOOKS.find((book) => bookSlug(book) === slug) ?? null;

export function publicBibleHref(version: string, book?: BibleBookInfo, chapter?: number, verse?: number): string {
  const path = book ? `/biblia/${bookSlug(book)}${chapter ? `/${chapter}` : ""}${chapter && verse ? `/${verse}` : ""}` : "/biblia";
  return version === DEFAULT_PUBLIC_VERSION ? path : `${path}?versao=${version.toLowerCase()}`;
}
