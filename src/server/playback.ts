import { inArray, like } from "drizzle-orm";
import { UTApi } from "uploadthing/server";
import { db } from "@/server/db";
import { appSettings, songs } from "@/server/db/schema";
import { deleteSetting, getSetting, setSetting } from "@/server/settings";
import { logError } from "@/server/log";
import { playbackSchema, timingMatches, type Playback, type PlaybackTiming } from "@/lib/playback";
import { toDeckSong } from "@/components/presentation/deck";

const PREFIX = "song_playback:";
const keyOf = (songId: number) => `${PREFIX}${songId}`;

const EMPTY: Playback = { audio: null, timing: null };

function parse(raw: string | null | undefined): Playback | null {
  if (!raw) return null;
  try {
    const parsed = playbackSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const uploadKeyFromUrl = (url: string) => /^https:\/\/[^/]+\.(?:ufs\.sh|utfs\.io)\/f\/([^/?#]+)/.exec(url)?.[1] ?? null;

export async function getPlayback(songId: number): Promise<Playback> {
  return parse(await getSetting(keyOf(songId))) ?? EMPTY;
}

export async function getPlaybacks(songIds: number[]): Promise<Record<number, Playback>> {
  if (songIds.length === 0) return {};
  const rows = await db
    .select({ key: appSettings.key, value: appSettings.value })
    .from(appSettings)
    .where(inArray(appSettings.key, songIds.map(keyOf)));
  const result: Record<number, Playback> = {};
  for (const row of rows) {
    const songId = Number(row.key.slice(PREFIX.length));
    const playback = parse(row.value);
    if (!playback) continue;
    if (playback.audio) result[songId] = playback;
  }
  return result;
}

export async function savePlayback(songId: number, playback: Playback): Promise<void> {
  if (!playback.audio && !playback.timing) await deleteSetting(keyOf(songId));
  else await setSetting(keyOf(songId), JSON.stringify(playback));
}

export async function deleteAudioFile(fileKey: string): Promise<void> {
  try {
    await new UTApi().deleteFiles([fileKey]);
  } catch (error) {
    logError("playback: arquivo de áudio não apagado no UploadThing", error);
  }
}

type TimingState = "ok" | "outdated" | "none";

function timingState(timing: PlaybackTiming | null | undefined, slides: string[]): TimingState {
  if (!timing) return "none";
  return timingMatches(timing, slides) ? "ok" : "outdated";
}

export async function listSongsForAudio() {
  const [rows, settings] = await Promise.all([
    db
      .select({ id: songs.id, title: songs.title, artist: songs.artist, lyrics: songs.lyrics })
      .from(songs)
      .orderBy(songs.title),
    db.select({ key: appSettings.key, value: appSettings.value }).from(appSettings).where(like(appSettings.key, `${PREFIX}%`)),
  ]);
  const playbacks = new Map(settings.map((row) => [Number(row.key.slice(PREFIX.length)), parse(row.value)]));
  return rows.map((song) => {
    const playback = playbacks.get(song.id) ?? null;
    const slides = toDeckSong({ id: song.id, title: song.title, artist: song.artist, lyrics: song.lyrics }, "overview").slides;
    return {
      id: song.id,
      title: song.title,
      artist: song.artist,
      hasLyrics: slides.length > 0,
      hasAudio: Boolean(playback?.audio),
      audio: playback?.audio ? { name: playback.audio.name, size: playback.audio.size } : null,
      audioTiming: playback?.audio ? timingState(playback.timing, slides) : ("none"),
    };
  });
}

export async function deleteSongMedia(songIds: number[]): Promise<void> {
  for (const songId of songIds) {
    const playback = await getPlayback(songId);
    if (playback.audio) await deleteAudioFile(playback.audio.key);
    await deleteSetting(keyOf(songId));
  }
}

export async function mergeSongMedia(keepId: number, removeIds: number[]): Promise<void> {
  const keep = await getPlayback(keepId);
  const merged: Playback = { ...keep };
  const moved = new Set<string>();
  for (const songId of removeIds) {
    const playback = await getPlayback(songId);
    if (!merged.audio && playback.audio) {
      merged.audio = playback.audio;
      merged.timing = playback.timing;
      merged.volume = playback.volume;
      moved.add(playback.audio.key);
    }
  }
  if (moved.size > 0) await savePlayback(keepId, merged);
  for (const songId of removeIds) {
    const playback = await getPlayback(songId);
    if (playback.audio && !moved.has(playback.audio.key)) await deleteAudioFile(playback.audio.key);
    await deleteSetting(keyOf(songId));
  }
}
