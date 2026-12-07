"use client";

import { Fragment, useEffect, useState } from "react";
import { Copy, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DEFAULT_PUBLIC_VERSION } from "@/lib/bible-public";
import { verseLabel } from "@/lib/bible";
import { fontFamilyOf, READING_SIZES, useReadingPrefs } from "@/hooks/use-reading-prefs";
import { cn } from "@/lib/utils";

interface SelectableVersesProps {
  verses: { verse: number; text: string }[];
  headings: { verse: number; title: string }[];
  highlight: number | null;
  reference: string;
  versionCode: string;
  chapterPath: string;
}

function ranges(numbers: number[]): string {
  const parts: string[] = [];
  let start = numbers[0];
  let previous = numbers[0];
  for (const number of [...numbers.slice(1), Infinity]) {
    if (start === undefined || previous === undefined) break;
    if (number === previous + 1) {
      previous = number;
      continue;
    }
    parts.push(start === previous ? `${start}` : `${start}-${previous}`);
    start = number;
    previous = number;
  }
  return parts.join(", ");
}

export function SelectableVerses({ verses, headings, highlight, reference, versionCode, chapterPath }: SelectableVersesProps) {
  const [selected, setSelected] = useState<number[]>(highlight === null ? [] : [highlight]);
  const [reading] = useReadingPrefs();
  const onePerLine = reading.layout === "lines";
  const headingAt = new Map(headings.map((heading) => [heading.verse, heading.title]));

  useEffect(() => {
    if (highlight !== null) document.getElementById(`v${highlight}`)?.scrollIntoView({ block: "center" });
  }, [highlight]);

  const toggle = (verse: number) =>
    setSelected((current) => (current.includes(verse) ? current.filter((item) => item !== verse) : [...current, verse].sort((a, b) => a - b)));

  const label = selected.length > 0 ? `${reference}:${ranges(selected)}` : reference;
  const link = () => {
    const query = versionCode === DEFAULT_PUBLIC_VERSION ? "" : `?versao=${versionCode.toLowerCase()}`;
    return `${window.location.origin}${chapterPath}${selected[0] ? `/${selected[0]}` : ""}${query}`;
  };
  const text = () => {
    const body = verses
      .filter((item) => selected.includes(item.verse))
      .map((item) => item.text)
      .join(" ");
    return `“${body}”\n${label} (${versionCode})`;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${text()}\n${link()}`);
      toast.success("Versículos copiados");
    } catch {
      toast.error("Não foi possível copiar.");
    }
  };

  const share = async () => {
    if (!("share" in navigator)) {
      await copy();
      return;
    }
    try {
      await navigator.share({ title: label, text: text(), url: link() });
    } catch {}
  };

  return (
    <>
      <div
        className={cn("leading-relaxed", onePerLine && "space-y-1.5")}
        style={{ fontFamily: fontFamilyOf(reading.font), fontSize: READING_SIZES[reading.size] }}
      >
        {verses.map((item, index) => {
          const heading = headingAt.get(item.verse);
          const isSelected = selected.includes(item.verse);
          return (
            <Fragment key={item.verse}>
              {heading && <h2 className="block pb-1 pt-4 text-[0.85em] font-semibold text-primary first:pt-0">{heading}</h2>}
              <span
                id={`v${item.verse}`}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => toggle(item.verse)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    toggle(item.verse);
                  }
                }}
                className={cn(
                  "cursor-pointer rounded-sm decoration-primary/60 underline-offset-4 transition-colors",
                  onePerLine && "block px-1 py-0.5",
                  isSelected ? "bg-primary/15 underline decoration-2" : "hover:bg-muted",
                )}
              >
                <sup className="mr-1 select-none text-[0.7em] font-bold text-primary">{verseLabel(item.verse, verses[index + 1]?.verse)}</sup>
                {item.text}{" "}
              </span>
            </Fragment>
          );
        })}
      </div>

      {selected.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-lg backdrop-blur">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</span>
              <Button type="button" size="icon-sm" variant="ghost" className="shrink-0 sm:order-last" aria-label="Limpar seleção" onClick={() => setSelected([])}>
                <X />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button type="button" variant="outline" className="h-11 sm:h-8" onClick={() => void copy()}>
                <Copy />
                Copiar
              </Button>
              <Button type="button" className="h-11 sm:h-8" onClick={() => void share()}>
                <Share2 />
                Compartilhar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
