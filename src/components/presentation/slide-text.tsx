"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { parseTitleSlide, splitReference } from "./deck";
import { measureEm, slideFit, useFontsStatus, type SlideFit } from "./slide-fit";

const LINE_HEIGHT = 1.25;
const USABLE_WIDTH = 92;
const TITLE_ONE_LINE_MAX = 24;

interface SlideTextProps {
  text: string;
  fit?: SlideFit | null;
  maxHeight?: number;
  maxFont?: number;
  className?: string;
  style?: CSSProperties;
}

function balancedHalves(title: string): string[] {
  const words = title.split(" ");
  let best = [title];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const parts = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...parts.map((part) => part.length));
    if (width < bestWidth) {
      best = parts;
      bestWidth = width;
    }
  }
  return best;
}

export function SlideText({ text, fit, maxHeight = 86, maxFont = 11, className, style }: SlideTextProps) {
  const fonts = useFontsStatus();
  const opening = parseTitleSlide(text);

  if (opening) {
    const parts = opening.title.length > TITLE_ONE_LINE_MAX ? balancedHalves(opening.title) : [opening.title];
    const widestEm = Math.max(...parts.map((part) => measureEm(part, 700, fonts)));
    const titleHeight = Math.min(maxFont * 0.8, (maxHeight * 0.7) / (parts.length * 1.2));
    const titleFont = `min(${titleHeight.toFixed(2)}cqh, ${(USABLE_WIDTH / widestEm).toFixed(2)}cqw)`;
    const artistFont = `min(${(titleHeight * 0.5).toFixed(2)}cqh, ${(USABLE_WIDTH / Math.max(1, measureEm(opening.artist, 500, fonts))).toFixed(2)}cqw)`;
    return (
      <div className={cn("flex flex-col items-center justify-center text-center", className)} style={style}>
        <p className="whitespace-pre-line font-bold leading-tight" style={{ fontSize: titleFont }}>
          {parts.join("\n")}
        </p>
        {opening.artist && (
          <p className="mt-[1.5cqh] font-medium opacity-80" style={{ fontSize: artistFont }}>
            {opening.artist}
          </p>
        )}
      </div>
    );
  }

  const { body, reference } = splitReference(text);
  const sizing = fit ?? slideFit(text);
  const byHeight = (reference ? maxHeight * 0.82 : maxHeight) / (sizing.lines * LINE_HEIGHT);
  const byWidth = USABLE_WIDTH / measureEm(sizing.widest, 600, fonts);

  const paragraph = (
    <p
      className={cn("whitespace-pre-line text-center font-semibold", !reference && className)}
      style={{
        fontSize: `min(${byHeight.toFixed(2)}cqh, ${byWidth.toFixed(2)}cqw, ${maxFont}cqh)`,
        lineHeight: LINE_HEIGHT,
        ...(reference ? undefined : style),
      }}
    >
      {body}
    </p>
  );
  if (!reference) return paragraph;

  return (
    <div className={cn("flex flex-col items-center", className)} style={style}>
      {paragraph}
      <p className="mt-[2cqh] text-center font-medium opacity-75" style={{ fontSize: `min(${(maxFont * 0.45).toFixed(2)}cqh, 4cqw)` }}>
        {reference}
      </p>
    </div>
  );
}
