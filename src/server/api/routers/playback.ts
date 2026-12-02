import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { can, createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { deleteAudioFile, getPlayback, getPlaybacks, listSongsForAudio, savePlayback, uploadKeyFromUrl } from "@/server/playback";
import { playbackTimingSchema } from "@/lib/playback";

const editSongs = can("songs.edit");

function assertOrdered(starts: number[]) {
  for (let index = 1; index < starts.length; index++) {
    if ((starts[index] ?? 0) < (starts[index - 1] ?? 0)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Os tempos precisam estar em ordem." });
    }
  }
}
const songId = z.number().int().positive();

export const playbackRouter = createTRPCRouter({
  get: protectedProcedure.input(songId).query(({ input }) => getPlayback(input)),

  songsForAudio: editSongs.query(() => listSongsForAudio()),

  many: protectedProcedure.input(z.array(songId).max(200)).query(({ input }) => getPlaybacks([...new Set(input)])),

  setAudio: editSongs
    .input(z.object({ songId, url: z.string().url().max(500), name: z.string().max(200), size: z.number().int().min(0) }))
    .mutation(async ({ input }) => {
      const key = uploadKeyFromUrl(input.url);
      if (!key) throw new TRPCError({ code: "BAD_REQUEST", message: "Arquivo de áudio inválido." });
      const current = await getPlayback(input.songId);
      if (current.audio && current.audio.key !== key) await deleteAudioFile(current.audio.key);
      await savePlayback(input.songId, { ...current, audio: { url: input.url, key, name: input.name, size: input.size }, timing: null });
      return { success: true };
    }),

  removeAudio: editSongs.input(z.object({ songId })).mutation(async ({ input }) => {
    const current = await getPlayback(input.songId);
    if (current.audio) await deleteAudioFile(current.audio.key);
    await savePlayback(input.songId, { ...current, audio: null, timing: null });
    return { success: true };
  }),

  setTiming: editSongs.input(z.object({ songId, timing: playbackTimingSchema })).mutation(async ({ input }) => {
    const current = await getPlayback(input.songId);
    if (!current.audio) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Envie o áudio antes de marcar os tempos." });
    assertOrdered(input.timing.starts);
    await savePlayback(input.songId, { ...current, timing: { starts: input.timing.starts, lyricsHash: input.timing.lyricsHash } });
    return { success: true };
  }),

  clearTiming: editSongs.input(z.object({ songId })).mutation(async ({ input }) => {
    const current = await getPlayback(input.songId);
    await savePlayback(input.songId, { ...current, timing: null });
    return { success: true };
  }),

  setVolume: editSongs.input(z.object({ songId, volume: z.number().min(0).max(1) })).mutation(async ({ input }) => {
    const current = await getPlayback(input.songId);
    if (!current.audio) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Envie o áudio antes de ajustar o volume." });
    await savePlayback(input.songId, { ...current, volume: Number(input.volume.toFixed(2)) });
    return { success: true };
  }),
});
