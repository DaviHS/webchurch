"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/hooks/use-permissions";
import { toastError } from "@/lib/toast";
import { api } from "@/trpc/react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LiveBadge } from "../live-badge";
import { plainSlideText, samePosition, VERSES_PER_SLIDE_OPTIONS, type Deck, type DeckSong, type PassageSource, type Position } from "../deck";

interface SlideGridProps {
  deck: Deck;
  songIndex: number;
  live: Position | null;
  next: Position | null;
  onGoTo: (position: Position) => void;
  onVersesPerSlide: (uid: string, perSlide: number | null) => void;
  onPassage: (uid: string, passage: PassageSource) => void;
  onEditSong: (songId: number) => void;
  onEditTiming: (songId: number) => void;
}

export function VersesPerSlideSelect({
  value,
  onChange,
  className,
  compact = false,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <Select value={value === null ? "auto" : String(value)} onValueChange={(v) => onChange(v === "auto" ? null : Number(v))}>
      <SelectTrigger className={className} aria-label="Versículos por slide">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="auto">{compact ? "Auto" : "Automático"}</SelectItem>
        {VERSES_PER_SLIDE_OPTIONS.map((n) => (
          <SelectItem key={n} value={String(n)}>
            {compact ? `${n} por slide` : `${n} ${n === 1 ? "versículo" : "versículos"} por slide`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function PassageVersionSelect({
  song,
  onPassage,
}: {
  song: DeckSong;
  onPassage: (uid: string, passage: PassageSource) => void;
}) {
  const utils = api.useUtils();
  const { data: versions } = api.bible.versions.useQuery(undefined, { staleTime: Infinity });
  const [loading, setLoading] = useState(false);
  const current = song.source?.version.code;

  const change = async (code: string) => {
    if (!song.source || code === current) return;
    setLoading(true);
    try {
      const passage = await utils.bible.getPassage.fetch({ version: code, reference: song.source.title });
      onPassage(song.uid, passage);
    } catch (error) {
      toastError(error instanceof Error ? error.message : "Não foi possível trocar a versão.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Select value={current} onValueChange={(code) => void change(code)} disabled={loading}>
      <SelectTrigger className="w-full sm:w-28" aria-label="Versão da passagem">
        <SelectValue>{current}</SelectValue>
      </SelectTrigger>
      <SelectContent className="max-h-[min(20rem,var(--radix-select-content-available-height))]">
        {versions?.map((v) => (
          <SelectItem key={v.code} value={v.code}>
            {v.code} · {v.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SlideGrid({ deck, songIndex, live, next, onGoTo, onVersesPerSlide, onPassage, onEditSong, onEditTiming }: SlideGridProps) {
  const song = deck.songs[songIndex];
  const liveRef = useRef<HTMLButtonElement>(null);
  const canEditSongs = usePermissions().can("songs.edit");

  const rootRef = useRef<HTMLDivElement>(null);
  const songUid = song?.uid;

  useEffect(() => {
    rootRef.current?.closest("[data-radix-scroll-area-viewport]")?.scrollTo({ top: 0 });
  }, [songUid]);

  useEffect(() => {
    liveRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [live]);

  if (!song) {
    return <p className="p-6 text-sm text-muted-foreground">Selecione uma música no repertório.</p>;
  }

  if (song.slides.length === 0) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">{song.title}</p>
        <p>Esta música não tem letra cadastrada. Cadastre a letra em Músicas, separando as estrofes com uma linha em branco.</p>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-3">
      <div data-tour="slides-header" className="sticky top-0 z-10 flex flex-wrap items-end justify-between gap-2 bg-background pb-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{song.title}</h2>
          {song.artist && <p className="text-sm text-muted-foreground">{song.artist}</p>}
        </div>
        {song.kind === "song" && song.id > 0 && canEditSongs && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onEditTiming(song.id)}>
              <AudioLines />
              Tempos
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onEditSong(song.id)}>
              <Pencil />
              Editar música
            </Button>
          </div>
        )}
        {song.kind === "bible" && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {song.source && <PassageVersionSelect song={song} onPassage={onPassage} />}
            <VersesPerSlideSelect
              className="w-full sm:w-60"
              value={song.versesPerSlide}
              onChange={(value) => onVersesPerSlide(song.uid, value)}
            />
          </div>
        )}
      </div>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(220px,100%),1fr))]">
        {song.slides.map((text, slide) => {
          const position = { song: songIndex, slide };
          const isLive = samePosition(position, live);
          const isNext = samePosition(position, next);
          return (
            <button
              key={slide}
              ref={isLive ? liveRef : undefined}
              type="button"
              onClick={() => onGoTo(position)}
              className={cn(
                "relative flex min-h-28 flex-col rounded-md border-2 p-3 pt-6 text-left text-sm leading-snug transition-colors",
                isLive
                  ? "border-red-500 bg-red-500/10"
                  : isNext
                    ? "border-sky-500/70 bg-sky-500/5"
                    : "border-border hover:border-primary/60 hover:bg-accent"
              )}
            >
              <span className="absolute left-2 top-1.5 text-xs font-bold text-muted-foreground">
                {slide + 1}
                {song.slideLabels?.[slide] && <span className="ml-1 font-normal">· {song.slideLabels[slide]}</span>}
                {isLive && <LiveBadge kind="live" className="ml-2" />}
                {isNext && <LiveBadge kind="next" className="ml-2" />}
              </span>
              <span className={song.kind === "bible" ? undefined : "whitespace-pre-line"}>
                {song.kind === "bible" ? plainSlideText(text).replace(/\n/g, " ") : plainSlideText(text)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
