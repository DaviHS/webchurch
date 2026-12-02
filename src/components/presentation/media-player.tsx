"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref, type RefObject } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { formatSeconds } from "@/lib/playback";
import { cn } from "@/lib/utils";

export interface MediaHandle {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  time: () => number;
  duration: () => number;
  paused: () => boolean;
  setVolume: (volume: number) => void;
}

interface MediaEvents {
  onPlayingChange?: (playing: boolean) => void;
  onEnded?: () => void;
}

export function AudioMedia({
  ref,
  src,
  controls = false,
  className,
  onPlayingChange,
  onEnded,
}: MediaEvents & { ref?: Ref<MediaHandle>; src: string; controls?: boolean; className?: string }) {
  const element = useRef<HTMLAudioElement>(null);

  useImperativeHandle(ref, () => ({
    play: () => void element.current?.play(),
    pause: () => element.current?.pause(),
    seek: (seconds) => {
      if (element.current) element.current.currentTime = seconds;
    },
    time: () => element.current?.currentTime ?? 0,
    duration: () => (element.current && Number.isFinite(element.current.duration) ? element.current.duration : 0),
    paused: () => element.current?.paused ?? true,
    setVolume: (volume) => {
      if (element.current) element.current.volume = Math.min(1, Math.max(0, volume));
    },
  }));

  return (
    <audio
      ref={element}
      src={src}
      controls={controls}
      preload="auto"
      className={cn(!controls && "hidden", className)}
      onPlay={() => onPlayingChange?.(true)}
      onPause={() => onPlayingChange?.(false)}
      onEnded={() => {
        onPlayingChange?.(false);
        onEnded?.();
      }}
    />
  );
}

const SKIP = 5;

export function MediaControls({
  media,
  markers,
  className,
}: {
  media: RefObject<MediaHandle | null>;
  markers?: readonly number[] | null;
  className?: string;
}) {
  const [state, setState] = useState({ time: 0, duration: 0, paused: true });
  const [scrub, setScrub] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const handle = media.current;
      if (!handle) return;
      const next = { time: handle.time(), duration: handle.duration(), paused: handle.paused() };
      setState((previous) =>
        Math.abs(previous.time - next.time) > 0.05 || previous.duration !== next.duration || previous.paused !== next.paused ? next : previous,
      );
    }, 120);
    return () => window.clearInterval(timer);
  }, [media]);

  const duration = state.duration;
  const shown = scrub ?? Math.min(state.time, duration || state.time);
  const skip = (delta: number) => media.current?.seek(Math.max(0, Math.min(duration || Infinity, state.time + delta)));
  const toggle = () => {
    if (!media.current) return;
    if (media.current.paused()) media.current.play();
    else media.current.pause();
  };

  return (
    <div className={cn("space-y-2 rounded-md border bg-muted/30 p-2.5", className)}>
      <div className="relative py-1.5">
        <Slider
          value={[shown]}
          max={duration > 0 ? duration : 1}
          step={0.1}
          disabled={duration <= 0}
          aria-label="Posição"
          onValueChange={([value]) => setScrub(value ?? 0)}
          onValueCommit={([value]) => {
            media.current?.seek(value ?? 0);
            setScrub(null);
          }}
        />
        {duration > 0 &&
          markers?.slice(1).map((marker, index) => (
            <span
              key={index}
              aria-hidden
              className="pointer-events-none absolute top-1/2 h-3 w-px -translate-y-1/2 bg-foreground/40"
              style={{ left: `${Math.min(100, (marker / duration) * 100)}%` }}
            />
          ))}
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" size="icon-sm" variant="ghost" onClick={() => skip(-SKIP)} aria-label="Voltar 5 segundos" title="Voltar 5 segundos">
          <RotateCcw />
        </Button>
        <Button type="button" size="icon" className="rounded-full" onClick={toggle} aria-label={state.paused ? "Tocar" : "Pausar"}>
          {state.paused ? <Play /> : <Pause />}
        </Button>
        <Button type="button" size="icon-sm" variant="ghost" onClick={() => skip(SKIP)} aria-label="Avançar 5 segundos" title="Avançar 5 segundos">
          <RotateCw />
        </Button>
        <span className="ml-auto font-mono text-xs tabular-nums text-muted-foreground">
          {formatSeconds(shown)} / {formatSeconds(duration)}
        </span>
      </div>
    </div>
  );
}
