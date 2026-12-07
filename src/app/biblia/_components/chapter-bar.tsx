"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { ReadingSettings } from "@/app/app/bible/_components/reading-settings";
import { ChapterGestures } from "./chapter-gestures";
import { formatChapterTitle, getBook, neighborChapter } from "@/lib/bible";
import { DEFAULT_PUBLIC_VERSION, publicBibleHref } from "@/lib/bible-public";
import { cn } from "@/lib/utils";

interface ChapterBarProps {
  bookId: number;
  chapter: number;
  verse: number | null;
  version: string;
  versions: { code: string; name: string }[];
}

export function ChapterBar({
  bookId,
  chapter,
  verse,
  version,
  versions,
}: ChapterBarProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const book = getBook(bookId);
  if (!book) return null;

  const previous = neighborChapter(book.id, chapter, -1);
  const next = neighborChapter(book.id, chapter, 1);
  const previousBook = previous ? getBook(previous.bookId) : undefined;
  const nextBook = next ? getBook(next.bookId) : undefined;
  const previousHref =
    previous && previousBook
      ? publicBibleHref(version, previousBook, previous.chapter)
      : null;
  const nextHref =
    next && nextBook ? publicBibleHref(version, nextBook, next.chapter) : null;
  const searchHref =
    version === DEFAULT_PUBLIC_VERSION
      ? "/biblia/busca"
      : `/biblia/busca?versao=${version.toLowerCase()}`;
  const versionPath = publicBibleHref(
    DEFAULT_PUBLIC_VERSION,
    book,
    chapter,
    verse ?? undefined,
  );

  return (
    <div className="bg-background/95 sticky top-14 z-30 -mx-4 flex items-center gap-1.5 border-b px-4 py-2 backdrop-blur">
      <ChapterGestures previousHref={previousHref} nextHref={nextHref} />
      <h1 className="min-w-0 flex-1">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="hover:text-primary focus-visible:ring-ring flex max-w-full items-center gap-1 rounded-md text-left text-xl font-bold focus-visible:ring-2 focus-visible:outline-hidden"
              aria-haspopup="dialog"
              title="Escolher o capítulo"
            >
              <span className="truncate">
                {formatChapterTitle(book, chapter)}
              </span>
              <ChevronDown className="text-muted-foreground size-5 shrink-0" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-[min(22rem,calc(100vw-2rem))] space-y-3 p-3"
          >
            <p className="text-sm font-semibold">Capítulos de {book.namePt}</p>
            <div className="grid max-h-64 grid-cols-6 gap-1 overflow-y-auto">
              {Array.from(
                { length: book.chapters },
                (_, index) => index + 1,
              ).map((number) => (
                <Link
                  key={number}
                  href={publicBibleHref(version, book, number)}
                  onClick={() => setOpen(false)}
                  aria-current={number === chapter ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center justify-center rounded text-sm tabular-nums",
                    number === chapter
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "hover:bg-muted",
                  )}
                >
                  {number}
                </Link>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t pt-3">
              <Button asChild variant="outline" size="sm">
                <Link
                  href={publicBibleHref(version)}
                  onClick={() => setOpen(false)}
                >
                  <BookOpen />
                  Livros
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={searchHref} onClick={() => setOpen(false)}>
                  <Search />
                  Buscar
                </Link>
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </h1>

      <Select
        value={version}
        onValueChange={(code) =>
          router.push(
            code === DEFAULT_PUBLIC_VERSION
              ? versionPath
              : `${versionPath}?versao=${code.toLowerCase()}`,
          )
        }
      >
        <SelectTrigger
          className="h-10 w-auto shrink-0 gap-1 px-2 text-xs font-semibold sm:h-8"
          aria-label="Versão da Bíblia"
        >
          <span>{version}</span>
        </SelectTrigger>
        <SelectContent align="end">
          {versions.map((item) => (
            <SelectItem key={item.code} value={item.code}>
              {item.code} · {item.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <ReadingSettings
        memberOptions={false}
        className="size-10 shrink-0 sm:size-8"
      />

      <NavButton href={previousHref} label="Capítulo anterior">
        <ChevronLeft />
      </NavButton>
      <NavButton href={nextHref} label="Próximo capítulo">
        <ChevronRight />
      </NavButton>
    </div>
  );
}

function NavButton({
  href,
  label,
  children,
}: {
  href: string | null;
  label: string;
  children: React.ReactNode;
}) {
  if (!href) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        disabled
        aria-label={label}
      >
        {children}
      </Button>
    );
  }
  return (
    <Button
      asChild
      variant="outline"
      size="icon-sm"
      aria-label={label}
      title={label}
    >
      <Link href={href}>{children}</Link>
    </Button>
  );
}
