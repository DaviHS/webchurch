"use client";

import { AudioLines, ListMusic, Play, SkipForward, Square, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { AudioMedia, MediaControls } from "../media-player";
import { useNow } from "../hooks";
import type { PlaybackEngine } from "./use-playback";

interface PlaybackBarProps {
  engine: PlaybackEngine;
  selectedSong: number;
}

export function PlaybackBar({ engine, selectedSong }: PlaybackBarProps) {
  const { active, activeIndex, activeTitle, media } = engine;
  const selected = engine.optionAt(selectedSong);

  const continuousSwitch = (
    <label className="flex items-center gap-2 text-sm" title="Ao terminar, prepara o próximo louvor com playback e toca depois de 5 segundos">
      <Switch checked={engine.continuous} onCheckedChange={engine.setContinuous} />
      <ListMusic className="size-4 text-muted-foreground" />
      Tocar o próximo
    </label>
  );

  if (active && activeTitle) {
    const timed = active.timing !== null;
    return (
      <div className="mb-3 space-y-2 rounded-md border-2 border-primary/50 bg-primary/5 p-2">
        <AudioMedia ref={media} src={active.url} onPlayingChange={engine.setPlaying} onEnded={engine.handleEnded} />
        <div className="flex items-center gap-2">
          <AudioLines className="size-4 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 truncate text-sm font-medium">
            {activeTitle}
            {activeIndex !== selectedSong && <span className="font-normal text-muted-foreground"> · tocando</span>}
          </p>
          <IntroBadge endsAt={engine.introEndsAt} />
        </div>
        <MediaControls media={media} markers={active.timing?.starts} className="bg-background" />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button type="button" size="sm" variant="outline" disabled={engine.fading} onClick={engine.fadeOut}>
            <VolumeX />
            {engine.fading ? "Encerrando…" : (
              <>
                <span className="sm:hidden">Fade</span>
                <span className="hidden sm:inline">Encerrar com fade</span>
              </>
            )}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={engine.stop}>
            <Square />
            Parar
          </Button>
          <div className="flex min-w-32 flex-1 items-center gap-2 sm:max-w-48">
            <Volume2 className="size-4 shrink-0 text-muted-foreground" />
            <Slider
              value={[Math.round(engine.volume * 100)]}
              max={100}
              step={1}
              aria-label="Volume"
              onValueChange={([value]) => engine.setVolume((value ?? 100) / 100)}
            />
            <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{Math.round(engine.volume * 100)}%</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className={cn("flex items-center gap-2 text-sm", !timed && "opacity-50")}>
            <Switch checked={active.auto && timed} disabled={!timed} onCheckedChange={engine.setAuto} />
            Slides automáticos
          </label>
          {continuousSwitch}
        </div>
        {!timed && <p className="text-xs text-muted-foreground">Os tempos desta música não estão marcados. O áudio toca, mas os slides não passam sozinhos.</p>}
        {engine.pending && <PendingNotice engine={engine} />}
      </div>
    );
  }

  if (engine.pending) {
    return (
      <div className="mb-3 rounded-md border-2 border-primary/50 bg-primary/5 p-2">
        <PendingNotice engine={engine} />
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
      {continuousSwitch}
      <Button type="button" size="sm" className="w-full sm:w-auto" onClick={() => engine.start(selected)}>
        <Play />
        {selected.timing ? "Tocar com slides automáticos" : "Tocar áudio"}
      </Button>
    </div>
  );
}

function PendingNotice({ engine }: { engine: PlaybackEngine }) {
  if (!engine.pending) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md bg-background p-2 text-sm">
      <SkipForward className="size-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        Próximo: <strong>{engine.pending.title}</strong> em <span className="tabular-nums">{engine.pending.seconds}s</span>
      </span>
      <Button type="button" size="sm" onClick={engine.startPendingNow}>
        <Play />
        Tocar agora
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={engine.cancelPending}>
        <X />
        Cancelar
      </Button>
    </div>
  );
}

function IntroBadge({ endsAt }: { endsAt: number | null }) {
  const now = useNow();
  if (endsAt === null || now === 0) return null;
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  if (seconds <= 0) return null;
  return (
    <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold tabular-nums text-primary-foreground">Letra em {seconds}s</span>
  );
}
