"use client";

import { useRouter } from "next/navigation";
import { useSwipeNavigation } from "@/hooks/use-swipe-navigation";
import { useWakeLock } from "@/hooks/use-wake-lock";

export function ChapterGestures({ previousHref, nextHref }: { previousHref: string | null; nextHref: string | null }) {
  const router = useRouter();
  useWakeLock();
  useSwipeNavigation({
    onPrevious: previousHref ? () => router.push(previousHref) : undefined,
    onNext: nextHref ? () => router.push(nextHref) : undefined,
  });
  return null;
}
