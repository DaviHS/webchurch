"use client";

import { useState } from "react";
import { AudioLines, ChevronRight, FolderUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorDisplay } from "@/components/ui/error-display";
import { LoadingState } from "@/components/ui/loading-state";
import { PageContainer, PageHeader } from "@/components/page-header";
import { SearchInput } from "@/components/search-input";
import { usePermissions } from "@/hooks/use-permissions";
import { normalizeText } from "@/lib/text";
import { cn } from "@/lib/utils";
import { api, type RouterOutputs } from "@/trpc/react";
import { BulkPlaybackDialog } from "../songs/_components/bulk-playback-dialog";
import { SongPlaybackDialog } from "../songs/_components/playback-dialog";

type Row = RouterOutputs["playback"]["songsForAudio"][number];
type Filter = "all" | "ready" | "pending" | "outdated" | "none";

const isReady = (row: Row) => row.audioTiming === "ok";
const isOutdated = (row: Row) => row.audioTiming === "outdated";

const FILTERS: { value: Filter; label: string; test: (row: Row) => boolean }[] = [
  { value: "all", label: "Todas", test: () => true },
  { value: "ready", label: "Prontas", test: isReady },
  { value: "pending", label: "Falta marcar", test: (row) => row.hasAudio && row.audioTiming === "none" },
  { value: "outdated", label: "Letra mudou", test: isOutdated },
  { value: "none", label: "Sem áudio", test: (row) => !row.hasAudio },
];

export default function PlaybacksPage() {
  const canEdit = usePermissions().can("songs.edit");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [songId, setSongId] = useState<number | null>(null);
  const { data, isLoading, error, refetch } = api.playback.songsForAudio.useQuery(undefined, { enabled: canEdit, staleTime: 0 });

  if (!canEdit) {
    return (
      <PageContainer>
        <PageHeader title="Playbacks" icon={AudioLines} />
        <EmptyState icon={AudioLines} title="Sem acesso" description="Só quem pode editar músicas configura os playbacks." />
      </PageContainer>
    );
  }

  const rows = data ?? [];
  const term = normalizeText(search);
  const active = FILTERS.find((item) => item.value === filter) ?? FILTERS[0];
  const visible = rows.filter(
    (row) => active?.test(row) !== false && (!term || normalizeText(`${row.title} ${row.artist ?? ""}`).includes(term)),
  );

  return (
    <PageContainer>
      <BulkPlaybackDialog open={bulkOpen} onOpenChange={setBulkOpen} />
      <SongPlaybackDialog songId={songId} onClose={() => setSongId(null)} />

      <PageHeader
        title="Playbacks"
        icon={AudioLines}
        description="Áudio e tempos de cada louvor para os slides passarem sozinhos na projeção."
        actions={
          <Button onClick={() => setBulkOpen(true)}>
            <FolderUp />
            Enviar playbacks
          </Button>
        }
      />

      {error ? (
        <ErrorDisplay title="Não foi possível carregar os playbacks" message={error.message} onRetry={() => void refetch()} className="mt-0" />
      ) : isLoading ? (
        <LoadingState />
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((item) => {
              const count = rows.filter(item.test).length;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
                    filter === item.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {item.label}
                  <span className={cn("tabular-nums", filter === item.value ? "opacity-80" : "text-muted-foreground")}>{count}</span>
                </button>
              );
            })}
          </div>

          <SearchInput value={search} onChange={setSearch} placeholder="Buscar louvor ou artista…" className="sm:max-w-sm" />

          {visible.length === 0 ? (
            <EmptyState icon={AudioLines} title="Nenhum louvor aqui" description="Troque o filtro ou a busca." />
          ) : (
            <ul className="divide-y rounded-md border">
              {visible.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => setSongId(row.id)}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{row.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {row.artist ?? "Sem artista"}
                        {!row.hasLyrics && " · sem letra"}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                      <SourceChip icon={AudioLines} label="Áudio" present={row.hasAudio} state={row.audioTiming} />
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </PageContainer>
  );
}

function SourceChip({
  icon: Icon,
  label,
  present,
  state,
}: {
  icon: typeof AudioLines;
  label: string;
  present: boolean;
  state: "ok" | "outdated" | "none";
}) {
  if (!present) return null;
  const text = state === "ok" ? "tempos ok" : state === "outdated" ? "letra mudou" : "sem tempos";
  return (
    <span
      title={`${label}: ${text}`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs",
        state === "ok" && "border-success/40 bg-success/10 text-success",
        state === "outdated" && "border-warning/40 bg-warning/10 text-warning",
        state === "none" && "text-muted-foreground",
      )}
    >
      <Icon className="size-3.5" />
      <span className="hidden sm:inline">{label} · </span>
      {text}
    </span>
  );
}
