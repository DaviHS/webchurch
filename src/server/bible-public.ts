import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { bibleHeadings, bibleVerses, bibleVersions } from "@/server/db/schema";
import { cleanVerses } from "@/server/bible-passage";
import { PUBLIC_BIBLE_VERSIONS, isPublicVersion } from "@/lib/bible-public";

export async function getPublicVersions() {
  const rows = await db
    .select({ code: bibleVersions.code, name: bibleVersions.name, language: bibleVersions.language })
    .from(bibleVersions)
    .where(and(inArray(bibleVersions.code, [...PUBLIC_BIBLE_VERSIONS]), eq(bibleVersions.isActive, true)));
  return PUBLIC_BIBLE_VERSIONS.flatMap((code) => rows.filter((row) => row.code === code));
}

export async function getPublicChapter(code: string, bookId: number, chapter: number) {
  if (!isPublicVersion(code)) return null;
  const [version] = await db
    .select({ id: bibleVersions.id, code: bibleVersions.code, name: bibleVersions.name })
    .from(bibleVersions)
    .where(and(eq(bibleVersions.code, code), eq(bibleVersions.isActive, true)))
    .limit(1);
  if (!version) return null;
  const where = (table: typeof bibleVerses | typeof bibleHeadings) =>
    and(eq(table.versionId, version.id), eq(table.bookId, bookId), eq(table.chapter, chapter));
  const [verses, headings] = await Promise.all([
    db.select({ verse: bibleVerses.verse, text: bibleVerses.text }).from(bibleVerses).where(where(bibleVerses)).orderBy(asc(bibleVerses.verse)),
    db.select({ verse: bibleHeadings.verse, title: bibleHeadings.title }).from(bibleHeadings).where(where(bibleHeadings)).orderBy(asc(bibleHeadings.verse)),
  ]);
  if (verses.length === 0) return null;
  return { version, verses: cleanVerses(verses), headings };
}

export const PUBLIC_SEARCH_PAGE = 30;

export type SearchScope = "all" | "ot" | "nt";

export async function searchPublic(code: string, query: string, scope: SearchScope, page: number) {
  const text = query.trim().slice(0, 100);
  if (!isPublicVersion(code) || text.length < 2) return { hits: [], hasMore: false };
  const [version] = await db
    .select({ id: bibleVersions.id, language: bibleVersions.language })
    .from(bibleVersions)
    .where(and(eq(bibleVersions.code, code), eq(bibleVersions.isActive, true)))
    .limit(1);
  if (!version) return { hits: [], hasMore: false };
  const config = sql.raw(version.language === "pt" ? "'portuguese'" : "'english'");
  const match = sql`to_tsvector(${config}, unaccent(${bibleVerses.text})) @@ websearch_to_tsquery(${config}, unaccent(${text}))`;
  const range = scope === "ot" ? lte(bibleVerses.bookId, 39) : scope === "nt" ? gte(bibleVerses.bookId, 40) : undefined;
  const rows = await db
    .select({ bookId: bibleVerses.bookId, chapter: bibleVerses.chapter, verse: bibleVerses.verse, text: bibleVerses.text })
    .from(bibleVerses)
    .where(and(eq(bibleVerses.versionId, version.id), range, match))
    .orderBy(asc(bibleVerses.bookId), asc(bibleVerses.chapter), asc(bibleVerses.verse))
    .offset((page - 1) * PUBLIC_SEARCH_PAGE)
    .limit(PUBLIC_SEARCH_PAGE + 1);
  return { hits: cleanVerses(rows.slice(0, PUBLIC_SEARCH_PAGE)), hasMore: rows.length > PUBLIC_SEARCH_PAGE };
}
