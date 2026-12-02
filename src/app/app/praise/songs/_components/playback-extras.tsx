"use client";

import { useEffect, useState, type RefObject } from "react";
import { Volume2 } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import type { MediaHandle } from "@/components/presentation/media-player";
import { toastError } from "@/lib/toast";
import { api } from "@/trpc/react";

export function SongVolume({ songId, saved, media }: { songId: number; saved: number; media: RefObject<MediaHandle | null> }) {
  const utils = api.useUtils();
  const [value, setValue] = useState<number | null>(null);
  const setVolume = api.playback.setVolume.useMutation({
    onSuccess: () => utils.playback.invalidate(),
    onError: (error) => toastError(error.message),
  });
  const shown = value ?? saved;

  useEffect(() => {
    media.current?.setVolume(shown);
  }, [media, shown]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium">
          <Volume2 className="size-3.5" />
          Volume deste áudio
        </span>
        <span className="tabular-nums text-muted-foreground">{Math.round(shown * 100)}%</span>
      </div>
      <Slider
        value={[Math.round(shown * 100)]}
        max={100}
        step={1}
        aria-label="Volume deste áudio"
        onValueChange={([next]) => setValue((next ?? 100) / 100)}
        onValueCommit={([next]) => {
          const volume = (next ?? 100) / 100;
          setVolume.mutate({ songId, volume }, { onSettled: () => setValue(null) });
        }}
      />
      <p className="text-xs text-muted-foreground">É o volume com que o áudio começa na projeção. Use para igualar arquivos mais altos ou mais baixos.</p>
    </div>
  );
}
