import { baseTitle, normalizeText } from "@/lib/text";

export interface MatchableSong {
  id: number;
  title: string;
  artist: string | null;
}

const NOISE =
  /\b(playback|pb|vs|instrumental|karaoke|backing track|guia|com guia|sem guia|oficial|official|audio|video|clipe|lyric|lyrics|letra|cover|mp3|hq|hd)\b/g;

function cleanName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[A-Za-z0-9]{2,4}$/, "");
  const withoutBrackets = withoutExtension.replace(/[([{][^)\]}]*[)\]}]/g, " ").replace(/_/g, " ");
  return normalizeText(withoutBrackets).replace(NOISE, " ").replace(/\s+/g, " ").trim();
}

function candidates(fileName: string): string[] {
  const withoutExtension = fileName.replace(/\.[A-Za-z0-9]{2,4}$/, "").replace(/_/g, " ");
  const parts = withoutExtension.split(/\s+[-–—|]\s+/).map(cleanName);
  return [cleanName(fileName), ...parts].map((part) => baseTitle(part)).filter((part) => part.length > 0);
}

const containsWords = (haystack: string, needle: string) => ` ${haystack} `.includes(` ${needle} `);

function preferArtist(options: MatchableSong[], cleaned: string): MatchableSong | undefined {
  if (options.length <= 1) return options[0];
  return options.find((song) => song.artist && containsWords(cleaned, normalizeText(song.artist))) ?? options[0];
}

export function matchSong(fileName: string, songs: readonly MatchableSong[]): MatchableSong | null {
  const cleaned = cleanName(fileName);
  if (!cleaned) return null;
  const byTitle = new Map<string, MatchableSong[]>();
  for (const song of songs) {
    const key = baseTitle(song.title);
    if (!key) continue;
    byTitle.set(key, [...(byTitle.get(key) ?? []), song]);
  }

  for (const candidate of candidates(fileName)) {
    const exact = byTitle.get(candidate);
    if (exact) return preferArtist(exact, cleaned) ?? null;
  }

  let best: { key: string; songs: MatchableSong[] } | null = null;
  for (const [key, options] of byTitle) {
    if (key.length < 4 || !containsWords(cleaned, key)) continue;
    if (!best || key.length > best.key.length) best = { key, songs: options };
  }
  return best ? (preferArtist(best.songs, cleaned) ?? null) : null;
}
