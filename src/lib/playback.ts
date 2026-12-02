import { z } from "zod";

export const MAX_AUDIO_MB = 16;
export const MAX_PLAYBACK_SLIDES = 400;
const MAX_SECONDS = 60 * 60;

export const playbackAudioSchema = z.object({
  url: z.string().url().max(500),
  key: z.string().min(1).max(200),
  name: z.string().max(200),
  size: z.number().int().min(0),
});

export const playbackTimingSchema = z.object({
  starts: z.array(z.number().min(0).max(MAX_SECONDS)).min(1).max(MAX_PLAYBACK_SLIDES),
  lyricsHash: z.string().min(1).max(40),
});

export const playbackSchema = z.object({
  audio: playbackAudioSchema.nullable(),
  timing: playbackTimingSchema.nullable(),
  volume: z.number().min(0).max(1).optional(),
});

export type PlaybackAudio = z.infer<typeof playbackAudioSchema>;
export type PlaybackTiming = z.infer<typeof playbackTimingSchema>;
export type Playback = z.infer<typeof playbackSchema>;

export function lyricsHash(slides: readonly string[]): string {
  const text = slides.slice(1).join("\u0003");
  let hash = 5381;
  for (let index = 0; index < text.length; index++) hash = ((hash << 5) + hash + text.charCodeAt(index)) | 0;
  return `${slides.length}:${(hash >>> 0).toString(36)}`;
}

export function timingMatches(timing: PlaybackTiming | null | undefined, slides: readonly string[]): timing is PlaybackTiming {
  return timing?.starts.length === slides.length && timing.lyricsHash === lyricsHash(slides);
}

export function slideAtTime(starts: readonly number[], seconds: number): number {
  let current = 0;
  for (let index = 0; index < starts.length; index++) {
    if ((starts[index] ?? Infinity) <= seconds) current = index;
    else break;
  }
  return current;
}

export function formatSeconds(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}

export function parseSeconds(text: string): number | null {
  const match = /^\s*(?:(\d+):)?(\d+(?:[.,]\d*)?)\s*$/.exec(text);
  if (!match) return null;
  const minutes = Number(match[1] ?? 0);
  const seconds = Number((match[2] ?? "").replace(",", "."));
  if (!Number.isFinite(seconds) || (match[1] !== undefined && seconds >= 60)) return null;
  return Number((minutes * 60 + seconds).toFixed(2));
}

export function shiftFrom(starts: readonly number[], index: number, seconds: number): number[] {
  const delta = seconds - (starts[index] ?? seconds);
  return starts.map((start, position) => (position < index ? start : Number(Math.min(MAX_SECONDS, Math.max(0, start + delta)).toFixed(2))));
}
