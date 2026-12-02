"use client";

import { CheckCircle2, Loader2, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface PreloadStatusProps {
  total: number;
  ready: number;
  failed: number;
  loading: number;
}

export function PreloadStatus({ total, ready, failed, loading }: PreloadStatusProps) {
  if (total === 0) return null;
  const label = total === 1 ? "áudio" : "áudios";

  return (
    <p
      role="status"
      className={cn(
        "mb-2 flex items-center gap-1.5 text-xs",
        failed > 0 ? "text-warning" : loading > 0 ? "text-muted-foreground" : "text-success",
      )}
    >
      {loading > 0 ? (
        <Loader2 className="size-3.5 shrink-0 animate-spin" />
      ) : failed > 0 ? (
        <WifiOff className="size-3.5 shrink-0" />
      ) : (
        <CheckCircle2 className="size-3.5 shrink-0" />
      )}
      {loading > 0
        ? `Baixando os ${label} do culto: ${ready} de ${total} prontos`
        : failed > 0
          ? `${failed} de ${total} ${label} não baixaram e vão tocar pela internet`
          : `${total} ${label} do culto prontos neste computador`}
    </p>
  );
}
