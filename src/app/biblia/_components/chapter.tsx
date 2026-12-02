import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatChapterTitle, getBook, neighborChapter, type BibleBookInfo } from "@/lib/bible";
import { findBookBySlug, publicBibleHref, publicVersionFrom } from "@/lib/bible-public";
import { getPublicChapter, getPublicVersions } from "@/server/bible-public";
import { SelectableVerses } from "./selectable-verses";
import { ReadingSettings } from "@/app/app/bible/_components/reading-settings";
import { VersionPicker } from "./version-picker";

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
    <article className="space-y-5">
      <nav className="flex flex-wrap items-center gap-2 text-sm">
        <Link href={publicBibleHref(version)} className="text-primary hover:underline">
          Livros
        </Link>
        <span className="text-muted-foreground">/</span>
        <span>{book.namePt}</span>
        <span className="text-muted-foreground">·</span>
        <Link href={version === "TB" ? "/biblia/busca" : `/biblia/busca?versao=${version.toLowerCase()}`} className="text-primary hover:underline">
          Buscar
        </Link>
        <div className="ml-auto w-full sm:w-auto">
          <VersionPicker versions={versions} current={version} path={publicBibleHref("TB", book, chapter, verse ?? undefined)} />
        </div>
      </nav>

      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-sm text-muted-foreground">{data.version.name}</p>
        </div>
        <ReadingSettings memberOptions={false} className="shrink-0" />
      </header>

      <details className="rounded-md border">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Capítulos de {book.namePt}</summary>
        <div className="grid grid-cols-6 gap-1 p-2 sm:grid-cols-10">
          {Array.from({ length: book.chapters }, (_, index) => index + 1).map((number) => (
            <Link
              key={number}
              href={publicBibleHref(version, book, number)}
              aria-current={number === chapter ? "page" : undefined}
              className={
                number === chapter
                  ? "flex h-10 items-center justify-center rounded bg-primary text-sm font-semibold text-primary-foreground"
                  : "flex h-10 items-center justify-center rounded text-sm tabular-nums hover:bg-muted"
              }
            >
              {number}
            </Link>
          ))}
        </div>
      </details>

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
