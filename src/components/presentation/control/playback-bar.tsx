"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AudioLines, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { slideAtTime, timingMatches, type Playback, type PlaybackTiming } from "@/lib/playback";
import { cn } from "@/lib/utils";
import type { Deck, DeckSong, Position } from "../deck";
import { AudioMedia, MediaControls, type MediaHandle } from "../media-player";

interface PlaybackBarProps {
  deck: Deck;
  selectedSong: number;
  playbacks: Record<number, Playback> | undefined;
  onGoTo: (position: Position) => void;
}

interface Option {
  song: DeckSong;
  url: string;
  timing: PlaybackTiming | null;
}

interface Active {
  uid: string;
  url: string;
  timing: PlaybackTiming | null;
  auto: boolean;
}

function optionFor(song: DeckSong | undefined, playbacks: Record<number, Playback> | undefined): Option | null {
  if (song?.kind !== "song" || song.id <= 0) return null;
  const playback = playbacks?.[song.id];
  if (!playback?.audio) return null;
  return { song, url: playback.audio.url, timing: timingMatches(playback.timing, song.slides) ? playback.timing : null };
}

export function PlaybackBar({ deck, selectedSong, playbacks, onGoTo }: PlaybackBarProps) {
  const media = useRef<MediaHandle>(null);
  const lastSlide = useRef(-1);
  const [active, setActive] = useState<Active | null>(null);
  const [playing, setPlaying] = useState(false);

  const activeIndex = active ? deck.songs.findIndex((song) => song.uid === active.uid) : -1;
  const activeSong = activeIndex >= 0 ? deck.songs[activeIndex] : undefined;
  const selected = optionFor(deck.songs[selectedSong], playbacks);

  const follow = useEffectEvent(() => {
    const handle = media.current;
    if (!handle || !active?.auto || !active.timing || activeIndex < 0) return;
    const slide = slideAtTime(active.timing.starts, handle.time());
    if (slide !== lastSlide.current) {
      lastSlide.current = slide;
      onGoTo({ song: activeIndex, slide });
    }
  });

  useEffect(() => {
    if (!playing || !active) return;
    let frame = 0;
    const tick = () => {
      follow();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, active]);

  const startAudio = useEffectEvent(() => {
    media.current?.seek(0);
    media.current?.play();
  });
  const activeKey = active ? `${active.uid}:${active.url}` : null;
  useEffect(() => {
    if (activeKey) startAudio();
  }, [activeKey]);

  const start = (option: Option) => {
    lastSlide.current = -1;
    setActive({ uid: option.song.uid, url: option.url, timing: option.timing, auto: option.timing !== null });
  };

  const stop = () => {
    media.current?.pause();
    setPlaying(false);
    setActive(null);
  };

  if (active && activeSong) {
    const timed = active.timing !== null;
    return (
      <div className="mb-3 space-y-2 rounded-md border-2 border-primary/50 bg-primary/5 p-2">
        <AudioMedia ref={media} src={active.url} onPlayingChange={setPlaying} />
        <div className="flex items-center gap-2">
          <AudioLines className="size-4 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 truncate text-sm font-medium">
            {activeSong.title}
            {activeIndex !== selectedSong && <span className="font-normal text-muted-foreground"> · tocando</span>}
          </p>
        </div>
        <MediaControls media={media} markers={active.timing?.starts} className="bg-background" />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={stop}>
            <Square />
            Parar
          </Button>
          <label className={cn("ml-auto flex items-center gap-2 text-sm", !timed && "opacity-50")}>
            <Switch
              checked={active.auto && timed}
              disabled={!timed}
              onCheckedChange={(checked) => {
                lastSlide.current = -1;
                setActive({ ...active, auto: checked });
              }}
            />
            Slides automáticos
          </label>
        </div>
        {!timed && <p className="text-xs text-muted-foreground">Os tempos desta música não estão marcados. O áudio toca, mas os slides não passam sozinhos.</p>}
      </div>
    );
  }

  if (!selected) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
      <AudioLines className="size-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        Esta música tem playback
        {!selected.timing && <span className="text-muted-foreground"> · sem tempos marcados</span>}
      </span>
      <Button type="button" size="sm" onClick={() => start(selected)}>
        <Play />
        {selected.timing ? "Tocar com slides automáticos" : "Tocar áudio"}
      </Button>
    </div>
  );
}
