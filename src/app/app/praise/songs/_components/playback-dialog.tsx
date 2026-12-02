"use client";

import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { skipToken } from "@tanstack/react-query";
import {
  Check,
  ListRestart,
  Loader2,
  LocateFixed,
  Minus,
  Play,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { useConfirm } from "@/components/confirm-dialog";
import { plainSlideText, toDeckSong } from "@/components/presentation/deck";
import {
  AudioMedia,
  MediaControls,
  type MediaHandle,
} from "@/components/presentation/media-player";
import {
  formatSeconds,
  lyricsHash,
  MAX_AUDIO_MB,
  parseSeconds,
  shiftFrom,
  slideAtTime,
  timingMatches,
} from "@/lib/playback";
import { toastError } from "@/lib/toast";
import { useUploadThing } from "@/lib/uploadthing";
import { SongVolume } from "./playback-extras";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

interface PlaybackSong {
  id: number;
  title: string;
  artist: string;
  lyrics?: string;
}

interface PlaybackDialogProps {
  song: PlaybackSong | null;
  onOpenChange: (open: boolean) => void;
}

const NUDGE = 0.5;

export function PlaybackDialog({ song, onOpenChange }: PlaybackDialogProps) {
  return (
    <ResponsiveDialog open={song !== null} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent size="xl">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            Playback{song ? ` · ${song.title}` : ""}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Marque quando cada slide começa. Na projeção, os slides passam
            sozinhos acompanhando o áudio.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {song && <PlaybackEditor key={song.id} song={song} />}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function SongPlaybackDialog({
  songId,
  onClose,
}: {
  songId: number | null;
  onClose: () => void;
}) {
  const { data } = api.song.getById.useQuery(songId ?? skipToken, {
    staleTime: 0,
  });
  const song =
    songId !== null && data?.id === songId
      ? {
          id: data.id,
          title: data.title,
          artist: data.artist ?? "",
          lyrics: data.lyrics ?? undefined,
        }
      : null;
  return (
    <PlaybackDialog
      song={songId === null ? null : song}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}

function PlaybackEditor({ song }: { song: PlaybackSong }) {
  const utils = api.useUtils();
  const confirm = useConfirm();
  const { data: playback, isLoading } = api.playback.get.useQuery(song.id, {
    staleTime: 0,
  });
  const slides = useMemo(
    () =>
      toDeckSong(
        {
          id: song.id,
          title: song.title,
          artist: song.artist,
          lyrics: song.lyrics ?? null,
        },
        "playback",
      ).slides,
    [song.id, song.title, song.artist, song.lyrics],
  );
  const media = useRef<MediaHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [recording, setRecording] = useState<number[] | null>(null);
  const [draft, setDraft] = useState<number[] | null>(null);

  const refresh = () => utils.playback.invalidate();
  const slideRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const time = media.current?.time() ?? 0;
      setNow((previous) =>
        Math.abs(previous - time) > 0.05 ? time : previous,
      );
    }, 150);
    return () => window.clearInterval(timer);
  }, []);
  const setAudio = api.playback.setAudio.useMutation({ onSuccess: refresh });
  const removeAudio = api.playback.removeAudio.useMutation({
    onSuccess: refresh,
  });
  const setTiming = api.playback.setTiming.useMutation({ onSuccess: refresh });
  const { startUpload, isUploading } = useUploadThing("songAudio");

  const audio = playback?.audio ?? null;
  const storedTiming = audio ? playback?.timing : null;
  const savedTiming = timingMatches(storedTiming, slides) ? storedTiming : null;
  const outdated = Boolean(storedTiming) && !savedTiming;
  const starts = draft ?? savedTiming?.starts ?? null;
  const hasMedia = Boolean(audio);

  const upload = async (file: File) => {
    if (file.size > MAX_AUDIO_MB * 1024 * 1024) {
      toastError(`O áudio pode ter até ${MAX_AUDIO_MB} MB.`);
      return;
    }
    try {
      const [result] = (await startUpload([file])) ?? [];
      if (!result) throw new Error("O envio não terminou.");
      await setAudio.mutateAsync({
        songId: song.id,
        url: result.serverData.url,
        name: result.serverData.name,
        size: result.serverData.size,
      });
      setDraft(null);
      toast.success("Áudio enviado. Agora marque os tempos.");
    } catch (error) {
      toastError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar o áudio.",
      );
    }
  };

  const startRecording = () => {
    if (!media.current) return;
    media.current.seek(0);
    media.current.play();
    setDraft(null);
    setRecording([0]);
  };

  const markNext = () => {
    if (!media.current || !recording || recording.length >= slides.length)
      return;
    const time = Math.max(
      media.current.time(),
      recording[recording.length - 1] ?? 0,
    );
    const next = [...recording, Number(time.toFixed(2))];
    setRecording(next);
    if (next.length === slides.length) {
      media.current.pause();
      setDraft(next);
      setRecording(null);
    }
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!recording) return;
    if (
      event.key === " " ||
      event.key === "ArrowRight" ||
      event.key === "Enter"
    ) {
      event.preventDefault();
      markNext();
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const setStart = (index: number, seconds: number) => {
    if (!starts || index === 0) return;
    const low = starts[index - 1] ?? 0;
    const value = Number(Math.max(low, seconds).toFixed(2));
    if (value !== Number(seconds.toFixed(2))) toast.info("Ajustado para não ficar antes do slide anterior.");
    setDraft(shiftFrom(starts, index, value));
  };

  const nudge = (index: number, delta: number) =>
    setStart(index, (starts?.[index] ?? 0) + delta);

  const takeCurrentTime = (index: number) => {
    if (media.current) setStart(index, media.current.time());
  };

  const recordFrom = (index: number) => {
    if (!media.current || !starts || index === 0) return;
    const kept = starts.slice(0, index);
    const target = starts[index] ?? kept[kept.length - 1] ?? 0;
    media.current.seek(Math.max(kept[kept.length - 1] ?? 0, target - 5));
    media.current.play();
    setRecording(kept);
  };

  const seek = (seconds: number) => {
    media.current?.seek(seconds);
    media.current?.play();
  };

  const save = async () => {
    if (!draft) return;
    const timing = { starts: draft, lyricsHash: lyricsHash(slides) };
    try {
      await setTiming.mutateAsync({ songId: song.id, timing });
      setDraft(null);
      toast.success("Tempos salvos.");
    } catch (error) {
      toastError(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar os tempos.",
      );
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: "Remover o áudio?",
      description: "O arquivo e os tempos marcados para ele serão apagados.",
      confirmLabel: "Remover",
      destructive: true,
    });
    if (!ok) return;
    media.current?.pause();
    setDraft(null);
    setRecording(null);
    await removeAudio.mutateAsync({ songId: song.id });
  };

  const isRecording = recording !== null;
  const followIndex = recording
    ? Math.min(recording.length, slides.length - 1)
    : starts
      ? slideAtTime(starts, now)
      : -1;
  useEffect(() => {
    if (followIndex < 0 || document.activeElement instanceof HTMLInputElement)
      return;
    slideRefs.current[followIndex]?.scrollIntoView({
      block: isRecording ? "center" : "nearest",
      behavior: "smooth",
    });
  }, [followIndex, isRecording]);

  if (isLoading) {
    return (
      <ResponsiveDialogBody className="flex justify-center py-10">
        <Loader2 className="text-muted-foreground size-6 animate-spin" />
      </ResponsiveDialogBody>
    );
  }

  if (slides.length === 0) {
    return (
      <ResponsiveDialogBody className="pb-6">
        <p className="text-muted-foreground text-sm">
          Cadastre a letra da música antes de configurar o playback.
        </p>
      </ResponsiveDialogBody>
    );
  }

  const busy = isUploading || setAudio.isPending;
  const saving = setTiming.isPending;
  const times = recording ?? starts;
  const highlighted = recording
    ? recording.length - 1
    : starts
      ? slideAtTime(starts, now)
      : -1;
  const status = draft
    ? "Alterações não salvas"
    : savedTiming
      ? "Tempos marcados"
      : outdated
        ? "A letra mudou: marque de novo"
        : "Ainda não marcados";

  return (
    <>
      <ResponsiveDialogBody className="pb-0">
        <input
          ref={fileInput}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />

        <div className="grid gap-4 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
          <aside className="space-y-3 self-start sm:sticky sm:top-0">
            {audio ? (
              <div className="space-y-2">
                <AudioMedia ref={media} src={audio.url} />
                <MediaControls media={media} markers={times} />
                <p
                  className="text-muted-foreground truncate text-xs"
                  title={audio.name}
                >
                  {audio.name} · {(audio.size / 1024 / 1024).toFixed(1)} MB
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    disabled={busy || recording !== null}
                    onClick={() => fileInput.current?.click()}
                  >
                    {busy ? <Loader2 className="animate-spin" /> : <Upload />}
                    Trocar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy || recording !== null}
                    onClick={() => void remove()}
                  >
                    <Trash2 />
                    Remover
                  </Button>
                </div>
                {!recording && <SongVolume songId={song.id} saved={playback?.volume ?? 1} media={media} />}
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-auto w-full py-3 whitespace-normal"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
              >
                {busy ? <Loader2 className="animate-spin" /> : <Upload />}
                {busy
                  ? "Enviando…"
                  : `Enviar áudio (MP3 ou M4A, até ${MAX_AUDIO_MB} MB)`}
              </Button>
            )}

            {hasMedia && (
              <div className="space-y-2 border-t pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">Tempos</span>
                  <span
                    className={cn(
                      "text-xs",
                      savedTiming && !draft
                        ? "text-success"
                        : draft || outdated
                          ? "text-warning"
                          : "text-muted-foreground",
                    )}
                  >
                    {status}
                  </span>
                </div>
                {recording ? (
                  <p className="text-sm">
                    Marcando: slide{" "}
                    <strong className="tabular-nums">{recording.length}</strong>{" "}
                    de <span className="tabular-nums">{slides.length}</span>
                  </p>
                ) : (
                  <Button
                    type="button"
                    className="w-full"
                    onClick={startRecording}
                  >
                    {starts ? "Marcar tudo de novo" : "Marcar tempos"}
                  </Button>
                )}
                <p className="text-muted-foreground text-xs leading-relaxed">
                  {recording
                    ? "Aperte Próximo slide, Espaço, Enter ou → no momento em que cada slide deve entrar."
                    : starts
                      ? "Clique no tempo de um slide para digitar. Ao mudar um tempo, os slides seguintes andam junto. Os botões ajustam meio segundo, usam o ponto atual do áudio ou remarcam dali em diante."
                      : "O áudio começa do início. A cada slide, aperte Próximo slide no momento em que ele deve entrar."}
                </p>
              </div>
            )}
          </aside>

          {hasMedia ? (
            <ol className="space-y-2 pb-4">
              {slides.map((slide, index) => {
                const time = times?.[index];
                const isHighlighted = index === highlighted;
                const isNext = recording !== null && index === recording.length;
                const editable = !recording && starts !== null && index > 0;
                return (
                  <li
                    key={index}
                    ref={(element) => {
                      slideRefs.current[index] = element;
                    }}
                    className={cn(
                      "rounded-md border p-2.5 transition-colors",
                      isHighlighted &&
                        "border-primary bg-primary/5 ring-primary ring-1",
                      isNext && "border-primary/60 border-dashed",
                      recording !== null &&
                        index > recording.length &&
                        "opacity-60",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-muted-foreground w-6 shrink-0 text-center text-xs tabular-nums">
                        {index + 1}
                      </span>
                      {editable ? (
                        <TimeField
                          key={time}
                          value={time ?? 0}
                          onCommit={(seconds) => setStart(index, seconds)}
                        />
                      ) : (
                        <span
                          className={cn(
                            "w-20 shrink-0 px-2 font-mono text-xs tabular-nums",
                            time === undefined
                              ? "text-muted-foreground"
                              : "text-primary",
                          )}
                        >
                          {time === undefined ? "—" : formatSeconds(time)}
                        </span>
                      )}
                      {isNext && (
                        <span className="text-primary text-xs font-medium">
                          próximo
                        </span>
                      )}
                      {!recording && starts && (
                        <span className="ml-auto flex shrink-0">
                          <IconAction
                            label="Ouvir a partir daqui"
                            onClick={() => seek(time ?? 0)}
                          >
                            <Play />
                          </IconAction>
                          {index > 0 && (
                            <>
                              <IconAction
                                label="Adiantar meio segundo"
                                onClick={() => nudge(index, -NUDGE)}
                              >
                                <Minus />
                              </IconAction>
                              <IconAction
                                label="Atrasar meio segundo"
                                onClick={() => nudge(index, NUDGE)}
                              >
                                <Plus />
                              </IconAction>
                              <IconAction
                                label="Usar o ponto atual do áudio"
                                onClick={() => takeCurrentTime(index)}
                              >
                                <LocateFixed />
                              </IconAction>
                              <IconAction
                                label="Marcar de novo a partir daqui"
                                onClick={() => recordFrom(index)}
                              >
                                <ListRestart />
                              </IconAction>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        "mt-1.5 pl-7 text-sm leading-relaxed whitespace-pre-line",
                        index === 0 && "font-semibold",
                      )}
                    >
                      {plainSlideText(slide) || "(slide vazio)"}
                    </p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-muted-foreground text-sm">
              Envie o áudio para marcar os tempos.
            </p>
          )}
        </div>
      </ResponsiveDialogBody>

      {recording ? (
        <div className="bg-background grid grid-cols-2 gap-2 border-t p-3">
          <Button type="button" className="h-14 text-base" onClick={markNext}>
            Próximo slide
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-14"
            onClick={() => {
              media.current?.pause();
              setRecording(null);
            }}
          >
            Cancelar
          </Button>
        </div>
      ) : (
        draft && (
          <div className="bg-background grid grid-cols-2 gap-2 border-t p-3">
            <Button type="button" disabled={saving} onClick={() => void save()}>
              {saving ? <Loader2 className="animate-spin" /> : <Check />}
              Salvar tempos
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft(null)}
            >
              Descartar
            </Button>
          </div>
        )
      )}
    </>
  );
}

function IconAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  );
}

function TimeField({
  value,
  onCommit,
}: {
  value: number;
  onCommit: (seconds: number) => void;
}) {
  const [text, setText] = useState(formatSeconds(value));

  const commit = () => {
    const seconds = parseSeconds(text);
    if (seconds === null) {
      toastError("Tempo inválido. Use minutos:segundos, por exemplo 1:05.3.");
      setText(formatSeconds(value));
      return;
    }
    if (seconds !== value) onCommit(seconds);
    else setText(formatSeconds(value));
  };

  return (
    <Input
      value={text}
      inputMode="decimal"
      aria-label="Tempo de início do slide"
      className="h-8 w-20 shrink-0 px-2 font-mono text-xs tabular-nums"
      onChange={(event) => setText(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          setText(formatSeconds(value));
          event.stopPropagation();
        }
      }}
    />
  );
}
