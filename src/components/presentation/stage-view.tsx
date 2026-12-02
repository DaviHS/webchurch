import { cn } from "@/lib/utils";
import { formatClock, formatElapsed } from "./hooks";
import type { PresentationState, ProjectorMode } from "./protocol";
import { SlideText } from "./slide-text";
import { plainSlideText } from "./deck";

interface StageViewProps {
  state: PresentationState | null;
  now: number;
  operatorOnline: boolean;
  className?: string;
}

const MODE_BADGES: Partial<Record<ProjectorMode, { label: string; className: string }>> = {
  black: { label: "PROJETOR: TELA PRETA", className: "bg-zinc-700 text-white" },
  logo: { label: "PROJETOR: LOGO", className: "bg-amber-500 text-black" },
  clear: { label: "PROJETOR: SEM LETRA", className: "bg-sky-600 text-white" },
};

export function StageView({ state, now, operatorOnline, className }: StageViewProps) {
  const badge = state?.video && !state.video.blocked ? { label: "PROJETOR: VÍDEO", className: "bg-red-600 text-white" } : state ? MODE_BADGES[state.mode] : undefined;
  const nextLine = state?.next ? (plainSlideText(state.next.text).split("\n")[0]?.trim() ?? null) : null;
  const elapsed = state?.timerStartedAt != null && now > 0 ? formatElapsed(now - state.timerStartedAt) : null;
  const introSeconds = state?.introEndsAt != null && now > 0 ? Math.ceil((state.introEndsAt - now) / 1000) : 0;

  return (
    <div className={cn("@container/stage flex h-full w-full flex-col bg-zinc-950 text-white [container-type:size]", className)}>
      <header className="flex items-center justify-between gap-[2cqw] border-b border-zinc-800 px-[2.5cqw] py-[1.5cqh]">
        <div className="min-w-0">
          <p className="truncate text-[4.2cqh] font-bold leading-tight">
            {state?.song?.title ?? "Aguardando o painel de controle"}
          </p>
          {state?.song && (
            <p className="truncate text-[2.6cqh] text-zinc-400">
              {state.song.artist ? `${state.song.artist} · ` : ""}
              Música {state.song.position}/{state.song.total}
              {state.live ? ` · ${state.live.label}` : ""}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-[2cqw] text-right tabular-nums">
          {elapsed && (
            <div>
              <p className="text-[2cqh] uppercase tracking-wider text-zinc-500">Culto</p>
              <p className="text-[4.2cqh] font-semibold text-emerald-400">{elapsed}</p>
            </div>
          )}
          <div>
            <p className="text-[2cqh] uppercase tracking-wider text-zinc-500">Hora</p>
            <p className="text-[4.2cqh] font-semibold">{now > 0 ? formatClock(now) : "--:--"}</p>
          </div>
        </div>
      </header>

      {state?.stageMessage && (
        <div className="animate-pulse bg-yellow-400 px-[2.5cqw] py-[1.2cqh] text-center text-[4cqh] font-bold text-black">
          {state.stageMessage}
        </div>
      )}

      <main className="relative flex min-h-0 flex-1 items-center justify-center">
        {badge && (
          <span className={cn("absolute right-[2cqw] top-[1.5cqh] rounded px-[1cqw] py-[0.4cqh] text-[2.2cqh] font-bold", badge.className)}>
            {badge.label}
          </span>
        )}
        {introSeconds > 0 && (
          <div className="absolute left-1/2 top-[2cqh] z-10 -translate-x-1/2 rounded-full bg-emerald-500 px-[2.5cqw] py-[0.8cqh] text-[4.5cqh] font-bold tabular-nums text-black">
            Letra em {introSeconds}s
          </div>
        )}
        <div className="@container/slide h-full w-full [container-type:size]">
          <div className="flex h-full items-center justify-center">
            {state?.live ? (
              <SlideText text={state.live.text} fit={state.live.fit} maxHeight={88} maxFont={15} className="px-[3cqw]" />
            ) : (
              <p className="text-[5cqh] text-zinc-600">—</p>
            )}
          </div>
        </div>
      </main>

      <section className="flex shrink-0 flex-col items-center gap-[0.4cqh] border-t border-zinc-800 bg-zinc-900/60 px-[2.5cqw] py-[1.6cqh] text-center">
        <p className="text-[2.2cqh] font-semibold uppercase tracking-wider text-zinc-500">
          {nextLine ? "Próxima" : state?.nextSongTitle ? "Próxima música" : "Fim do repertório"}
        </p>
        {(nextLine ?? state?.nextSongTitle) && (
          <p className="w-full truncate text-[min(8cqh,5.5cqw)] font-semibold leading-tight text-zinc-300">{nextLine ?? state?.nextSongTitle}</p>
        )}
      </section>

      {!operatorOnline && (
        <footer className="bg-red-700 px-[2.5cqw] py-[0.8cqh] text-center text-[2.4cqh] font-semibold">
          Painel de controle desconectado — exibindo o último conteúdo recebido
        </footer>
      )}
    </div>
  );
}
