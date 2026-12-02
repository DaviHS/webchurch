"use client";

import { useRef, useState } from "react";
import { AlertTriangle, Check, FolderUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MAX_AUDIO_MB } from "@/lib/playback";
import { matchSong } from "@/lib/playback-match";
import { useUploadThing } from "@/lib/uploadthing";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

type Status = "ready" | "uploading" | "done" | "error";

interface Row {
  uid: string;
  file: File;
  songId: number | null;
  status: Status;
  message?: string;
}

const NONE = "none";
const MAX_BYTES = MAX_AUDIO_MB * 1024 * 1024;
const isAudio = (file: File) => file.type.startsWith("audio/") || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(file.name);

interface BulkPlaybackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BulkPlaybackDialog({ open, onOpenChange }: BulkPlaybackDialogProps) {
  const [sending, setSending] = useState(false);
  return (
    <ResponsiveDialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <ResponsiveDialogContent size="lg">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Enviar playbacks</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Escolha vários arquivos de uma vez. Cada um é ligado à música pelo nome do arquivo; confira a lista antes de enviar.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {open && <BulkUploader sending={sending} onSendingChange={setSending} onClose={() => onOpenChange(false)} />}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function BulkUploader({ sending, onSendingChange, onClose }: { sending: boolean; onSendingChange: (sending: boolean) => void; onClose: () => void }) {
  const utils = api.useUtils();
  const { data: songs, isLoading } = api.playback.songsForAudio.useQuery(undefined, { staleTime: 0 });
  const setAudio = api.playback.setAudio.useMutation();
  const { startUpload } = useUploadThing("songAudio");
  const fileInput = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [dragging, setDragging] = useState(false);

  const songById = new Map((songs ?? []).map((song) => [song.id, song]));

  const addFiles = (files: FileList | null) => {
    if (!files || !songs) return;
    const audioFiles = [...files].filter(isAudio);
    const skipped = files.length - audioFiles.length;
    if (skipped > 0) toast.info(`${skipped} ${skipped === 1 ? "arquivo ignorado por não ser áudio" : "arquivos ignorados por não serem áudio"}.`);
    setRows((current) => {
      const known = new Set(current.map((row) => `${row.file.name}:${row.file.size}`));
      const added = audioFiles
        .filter((file) => !known.has(`${file.name}:${file.size}`))
        .map((file) => ({
          uid: crypto.randomUUID(),
          file,
          songId: file.size > MAX_BYTES ? null : (matchSong(file.name, songs)?.id ?? null),
          status: "ready" as const,
        }));
      return [...current, ...added];
    });
  };

  const update = (uid: string, patch: Partial<Row>) => setRows((current) => current.map((row) => (row.uid === uid ? { ...row, ...patch } : row)));

  const counts = new Map<number, number>();
  for (const row of rows) if (row.songId !== null && row.status !== "done") counts.set(row.songId, (counts.get(row.songId) ?? 0) + 1);
  const repeated = (row: Row) => row.songId !== null && row.status !== "done" && (counts.get(row.songId) ?? 0) > 1;

  const toSend = rows.filter((row) => row.songId !== null && row.status !== "done" && row.file.size <= MAX_BYTES);
  const hasRepeated = rows.some(repeated);
  const matched = rows.filter((row) => row.songId !== null).length;
  const replacing = toSend.filter((row) => row.songId !== null && songById.get(row.songId)?.hasAudio).length;

  const send = async () => {
    onSendingChange(true);
    let ok = 0;
    for (const row of toSend) {
      if (row.songId === null) continue;
      update(row.uid, { status: "uploading", message: undefined });
      try {
        const [result] = (await startUpload([row.file])) ?? [];
        if (!result) throw new Error("O envio não terminou.");
        await setAudio.mutateAsync({ songId: row.songId, url: result.serverData.url, name: result.serverData.name, size: result.serverData.size });
        update(row.uid, { status: "done" });
        ok++;
      } catch (error) {
        update(row.uid, { status: "error", message: error instanceof Error ? error.message : "Falhou." });
      }
    }
    onSendingChange(false);
    await utils.playback.invalidate();
    if (ok === toSend.length) toast.success(ok === 1 ? "1 playback enviado. Marque os tempos na janela Playback da música." : `${ok} playbacks enviados. Marque os tempos na janela Playback de cada música.`);
    else toast.error(`${ok} de ${toSend.length} enviados. Veja os que falharam na lista.`);
  };

  return (
    <>
      <ResponsiveDialogBody className="space-y-3 pb-4">
        <input
          ref={fileInput}
          type="file"
          accept="audio/*"
          multiple
          className="hidden"
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={isLoading || sending}
          onClick={() => fileInput.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!sending) addFiles(event.dataTransfer.files);
          }}
          className={cn(
            "flex w-full flex-col items-center gap-1 rounded-md border-2 border-dashed p-5 text-center text-sm transition-colors disabled:opacity-50",
            dragging ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
          )}
        >
          {isLoading ? <Loader2 className="size-6 animate-spin text-muted-foreground" /> : <FolderUp className="size-6 text-primary" />}
          <span className="font-medium">Arraste os arquivos aqui ou clique para escolher</span>
          <span className="text-xs text-muted-foreground">Na pasta, use Ctrl+A para selecionar todos. MP3 ou M4A, até {MAX_AUDIO_MB} MB cada.</span>
        </button>

        {rows.length > 0 && (
          <>
            <p className="text-xs text-muted-foreground">
              {rows.length} {rows.length === 1 ? "arquivo" : "arquivos"} · {matched} {matched === 1 ? "ligado" : "ligados"} a músicas
              {replacing > 0 && ` · ${replacing} ${replacing === 1 ? "substitui o áudio atual" : "substituem o áudio atual"}`}
            </p>
            <ul className="divide-y rounded-md border">
              {rows.map((row) => {
                const song = row.songId === null ? undefined : songById.get(row.songId);
                const tooBig = row.file.size > MAX_BYTES;
                const locked = sending || row.status === "done" || row.status === "uploading";
                return (
                  <li key={row.uid} className="space-y-1.5 p-2.5">
                    <div className="flex items-center gap-2">
                      <StatusIcon status={row.status} />
                      <span className="min-w-0 flex-1 truncate text-sm" title={row.file.name}>
                        {row.file.name}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{(row.file.size / 1024 / 1024).toFixed(1)} MB</span>
                      {!locked && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="size-7"
                          aria-label="Tirar da lista"
                          onClick={() => setRows((current) => current.filter((item) => item.uid !== row.uid))}
                        >
                          <X />
                        </Button>
                      )}
                    </div>
                    {tooBig ? (
                      <p className="text-xs text-destructive">Maior que {MAX_AUDIO_MB} MB. Não será enviado.</p>
                    ) : (
                      <Select
                        value={row.songId === null ? NONE : String(row.songId)}
                        disabled={locked}
                        onValueChange={(value) => update(row.uid, { songId: value === NONE ? null : Number(value), status: "ready", message: undefined })}
                      >
                        <SelectTrigger className={cn("h-9 w-full", row.songId === null && "text-muted-foreground")}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>Não enviar</SelectItem>
                          {(songs ?? []).map((option) => (
                            <SelectItem key={option.id} value={String(option.id)}>
                              {option.title}
                              {option.artist ? ` · ${option.artist}` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {row.status === "error" && <p className="text-xs text-destructive">{row.message}</p>}
                    {repeated(row) && <p className="text-xs text-warning">Outro arquivo da lista também está ligado a esta música.</p>}
                    {row.status === "ready" && song?.hasAudio && !repeated(row) && (
                      <p className="text-xs text-muted-foreground">Esta música já tem áudio. O novo substitui o atual e os tempos marcados.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button type="button" variant="outline" className="sm:min-w-44" disabled={sending} onClick={onClose}>
          {rows.length > 0 && toSend.length === 0 ? "Concluir" : "Cancelar"}
        </Button>
        <Button type="button" className="sm:min-w-44" disabled={sending || toSend.length === 0 || hasRepeated} onClick={() => void send()}>
          {sending && <Loader2 className="animate-spin" />}
          {sending ? "Enviando…" : toSend.length === 1 ? "Enviar 1 playback" : `Enviar ${toSend.length} playbacks`}
        </Button>
      </ResponsiveDialogFooter>
    </>
  );
}

function StatusIcon({ status }: { status: Status }) {
  if (status === "uploading") return <Loader2 className="size-4 shrink-0 animate-spin text-primary" />;
  if (status === "done") return <Check className="size-4 shrink-0 text-success" />;
  if (status === "error") return <AlertTriangle className="size-4 shrink-0 text-destructive" />;
  return <span className="size-4 shrink-0" />;
}
