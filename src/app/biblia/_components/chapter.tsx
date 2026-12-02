import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatChapterTitle, getBook, neighborChapter, type BibleBookInfo } from "@/lib/bible";
import { findBookBySlug, publicBibleHref, publicVersionFrom } from "@/lib/bible-public";
import { getPublicChapter, getPublicVersions } from "@/server/bible-public";
import { SelectableVerses } from "./selectable-verses";
import { ChapterBar } from "./chapter-bar";

export type ChapterParams = Promise<{ livro: string; capitulo: string; versiculo?: string }>;
export type ChapterSearch = Promise<Record<string, string | string[] | undefined>>;

interface Resolved {
  book: BibleBookInfo;
  chapter: number;
  verse: number | null;
  version: string;
}

async function resolve(params: ChapterParams, searchParams: ChapterSearch): Promise<Resolved> {
  const { livro, capitulo, versiculo } = await params;
  const book = findBookBySlug(livro);
  const chapter = Number(capitulo);
  const verse = versiculo === undefined ? null : Number(versiculo);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) notFound();
  if (verse !== null && (!Number.isInteger(verse) || verse < 1)) notFound();
  return { book, chapter, verse, version: publicVersionFrom((await searchParams).versao) };
}

export async function chapterMetadata(params: ChapterParams, searchParams: ChapterSearch): Promise<Metadata> {
  const { book, chapter, verse, version } = await resolve(params, searchParams);
  const data = await getPublicChapter(version, book.id, chapter);
  const title = formatChapterTitle(book, chapter);
  if (verse !== null) {
    const text = data?.verses.find((item) => item.verse === verse)?.text;
    const reference = `${title}:${verse}`;
    return {
      title: `${reference} (${version})`,
      description: text ?? `Leia ${reference} na Bíblia online.`,
      openGraph: { title: `${reference} · ${data?.version.name ?? version}`, description: text, type: "article" },
    };
  }
  const preview = data?.verses
    .slice(0, 3)
    .map((item) => item.text)
    .join(" ");
  return {
    title: `${title} (${version})`,
    description: preview ?? `Leia ${title} na Bíblia online.`,
    openGraph: { title: `${title} · ${data?.version.name ?? version}`, description: preview, type: "article" },
  };
}

export async function ChapterPage({ params, searchParams }: { params: ChapterParams; searchParams: ChapterSearch }) {
  const { book, chapter, verse, version } = await resolve(params, searchParams);
  const [data, versions] = await Promise.all([getPublicChapter(version, book.id, chapter), getPublicVersions()]);
  if (!data) notFound();

  const previous = neighborChapter(book.id, chapter, -1);
  const next = neighborChapter(book.id, chapter, 1);
  const previousBook = previous ? getBook(previous.bookId) : undefined;
  const nextBook = next ? getBook(next.bookId) : undefined;
  const title = formatChapterTitle(book, chapter);

  return (
    <article className="-mt-6 space-y-4">
      <ChapterBar bookId={book.id} chapter={chapter} verse={verse} version={version} versions={versions} />

      <p className="text-sm text-muted-foreground">{data.version.name}</p>

      <SelectableVerses
        verses={data.verses}
        headings={data.headings}
        highlight={verse}
        reference={title}
        versionCode={version}
        chapterPath={publicBibleHref("TB", book, chapter)}
      />

      <div className="flex items-center justify-between gap-2 border-t pt-4">
        {previous && previousBook ? (
          <Button asChild variant="outline">
            <Link href={publicBibleHref(version, previousBook, previous.chapter)}>
              <ChevronLeft />
              {formatChapterTitle(previousBook, previous.chapter)}
            </Link>
          </Button>
        ) : (
          <span />
        )}
        {next && nextBook && (
          <Button asChild variant="outline">
            <Link href={publicBibleHref(version, nextBook, next.chapter)}>
              {formatChapterTitle(nextBook, next.chapter)}
              <ChevronRight />
            </Link>
          </Button>
        )}
      </div>

      <aside className="flex flex-col gap-3 rounded-md bg-muted/50 p-4 text-sm sm:flex-row sm:items-center">
        <p className="flex-1 text-muted-foreground">
          Membros da igreja leem em mais versões, marcam versículos e seguem um plano de leitura na Área do membro.
        </p>
        <Button asChild variant="outline" className="shrink-0">
          <Link href={`/app/bible?b=${book.id}&c=${chapter}`}>
            <LogIn />
            Entrar
          </Link>
        </Button>
      </aside>

      <p className="text-center text-xs text-muted-foreground">{data.version.name} · texto em domínio público</p>
    </article>
  );
}
