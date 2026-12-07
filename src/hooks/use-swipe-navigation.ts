"use client";

import { useEffect, useEffectEvent } from "react";

const MIN_DISTANCE = 70;
const MAX_DURATION_MS = 600;
const EDGE_PX = 24;
const IGNORED = "input, textarea, select, [contenteditable], [role=dialog], [role=slider], [data-no-swipe]";

interface SwipeNavigation {
  onPrevious?: () => void;
  onNext?: () => void;
}

export function useSwipeNavigation({ onPrevious, onNext }: SwipeNavigation) {
  const previous = useEffectEvent(() => onPrevious?.());
  const next = useEffectEvent(() => onNext?.());

  useEffect(() => {
    let start: { x: number; y: number; time: number } | null = null;

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      start = null;
      if (event.touches.length !== 1 || !touch) return;
      if (touch.clientX < EDGE_PX || touch.clientX > window.innerWidth - EDGE_PX) return;
      if (event.target instanceof Element && event.target.closest(IGNORED)) return;
      start = { x: touch.clientX, y: touch.clientY, time: Date.now() };
    };

    const onEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      const origin = start;
      start = null;
      if (!origin || !touch || Date.now() - origin.time > MAX_DURATION_MS) return;
      const dx = touch.clientX - origin.x;
      const dy = touch.clientY - origin.y;
      if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2) return;
      if (window.getSelection()?.toString()) return;
      if (dx < 0) next();
      else previous();
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, []);
}
