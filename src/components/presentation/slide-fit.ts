import { useSyncExternalStore } from "react";
import { parseTitleSlide, splitReference } from "./deck";

export interface SlideFit {
  widest: string;
  lines: number;
}

export const FALLBACK_CHAR_EM = 0.6;
const SAFETY = 1.06;

const lyricLines = (text: string) => splitReference(text).body.split("\n");

export function slideFit(text: string): SlideFit {
  const lines = lyricLines(text);
  const widest = lines.reduce((best, line) => (line.length > best.length ? line : best), "");
  return { widest, lines: Math.max(1, lines.length) };
}

export function songFit(slides: readonly string[]): SlideFit | null {
  const body = slides.filter((slide) => !parseTitleSlide(slide));
  if (body.length === 0) return null;
  return body.map(slideFit).reduce((acc, fit) => ({
    widest: fit.widest.length > acc.widest.length ? fit.widest : acc.widest,
    lines: Math.max(acc.lines, fit.lines),
  }));
}

let canvas: HTMLCanvasElement | null = null;
const cache = new Map<string, number>();

export function measureEm(text: string, weight: number, fontsStatus: string): number {
  const fallback = Math.max(1, text.length) * FALLBACK_CHAR_EM;
  if (typeof document === "undefined" || text === "") return fallback;
  const family = getComputedStyle(document.body).fontFamily;
  const key = `${fontsStatus}|${weight}|${family}|${text}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  canvas ??= document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return fallback;
  context.font = `${weight} 100px ${family}`;
  const em = (context.measureText(text).width / 100) * SAFETY;
  if (cache.size > 2000) cache.clear();
  cache.set(key, em);
  return em;
}

function subscribeFonts(listener: () => void) {
  if (typeof document === "undefined" || !("fonts" in document)) return () => undefined;
  document.fonts.addEventListener("loadingdone", listener);
  void document.fonts.ready.then(listener);
  return () => document.fonts.removeEventListener("loadingdone", listener);
}

export function useFontsStatus(): string {
  return useSyncExternalStore(
    subscribeFonts,
    () => (typeof document !== "undefined" && "fonts" in document ? `${document.fonts.status}:${document.fonts.size}` : "server"),
    () => "server",
  );
}
