"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { slideAtTime, timingMatches, type Playback, type PlaybackTiming } from "@/lib/playback";
import type { Deck, Position } from "../deck";
import type { MediaHandle } from "../media-player";

export const NEXT_SONG_DELAY_MS = 5000;
const FADE_MS = 4000;
const CONTINUOUS_KEY = "webchurch-playback-continuous";

export interface PlaybackOption {
  index: number;
  uid: string;
  title: string;
  url: string;
  timing: PlaybackTiming | null;
  volume: number;
}

interface Active {
  uid: string;
  url: string;
  timing: PlaybackTiming | null;
  auto: boolean;
}

interface Pending {
  index: number;
  at: number;
}

function readContinuous(): boolean {
  try {
    return window.localStorage.getItem(CONTINUOUS_KEY) !== "0";
  } catch {
    return true;
  }
}

export function playbackOptionAt(
  deck: Deck | null,
  playbacks: Record<number, Playback> | undefined,
  index: number,
  resolveUrl: (url: string) => string = (url) => url,
): PlaybackOption | null {
  const song = deck?.songs[index];
  if (song?.kind !== "song" || song.id <= 0) return null;
  const playback = playbacks?.[song.id];
  if (!playback?.audio) return null;
  return {
    index,
    uid: song.uid,
    title: song.title,
    url: resolveUrl(playback.audio.url),
    timing: timingMatches(playback.timing, song.slides) ? playback.timing : null,
    volume: playback.volume ?? 1,
  };
}

interface UsePlaybackOptions {
  deck: Deck | null;
  playbacks: Record<number, Playback> | undefined;
  onGoTo: (position: Position) => void;
  resolveUrl?: (url: string) => string;
}

export function usePlayback({ deck, playbacks, onGoTo, resolveUrl }: UsePlaybackOptions) {
  const media = useRef<MediaHandle>(null);
  const lastSlide = useRef(-1);
  const fadeFrame = useRef(0);
  const [active, setActive] = useState<Active | null>(null);
  const [playing, setPlayingState] = useState(false);
  const [volume, setVolumeState] = useState(1);
  const [fading, setFading] = useState(false);
  const [continuous, setContinuousState] = useState(readContinuous);
  const [pending, setPending] = useState<Pending | null>(null);
  const [clock, setClock] = useState(0);
  const [introEndsAt, setIntroEndsAt] = useState<number | null>(null);

  const activeIndex = active && deck ? deck.songs.findIndex((song) => song.uid === active.uid) : -1;
  const activeTitle = activeIndex >= 0 ? (deck?.songs[activeIndex]?.title ?? null) : null;

  const optionAt = (index: number) => playbackOptionAt(deck, playbacks, index, resolveUrl);

  const nextPlayable = (from: number) => {
    if (!deck) return null;
    for (let index = from + 1; index < deck.songs.length; index++) {
      const option = playbackOptionAt(deck, playbacks, index, resolveUrl);
      if (option) return option;
    }
    return null;
  };

  const setPlaying = (value: boolean) => {
    setPlayingState(value);
    if (!value) setIntroEndsAt(null);
  };

  const cancelFade = () => {
    cancelAnimationFrame(fadeFrame.current);
    setFading(false);
  };

  const start = (option: PlaybackOption) => {
    cancelFade();
    lastSlide.current = -1;
    setPending(null);
    setVolumeState(option.volume);
    setActive({ uid: option.uid, url: option.url, timing: option.timing, auto: option.timing !== null });
    if (!option.timing) onGoTo({ song: option.index, slide: 0 });
  };

  const stop = () => {
    cancelFade();
    media.current?.pause();
    setPlaying(false);
    setPending(null);
    setActive(null);
  };

  const toggle = () => {
    const handle = media.current;
    if (!handle) return;
    if (handle.paused()) handle.play();
    else handle.pause();
  };

  const fadeOut = () => {
    const handle = media.current;
    if (!handle || fading) return;
    if (handle.paused()) {
      stop();
      return;
    }
    setFading(true);
    const from = volume;
    const began = performance.now();
    const step = () => {
      const progress = Math.min(1, (performance.now() - began) / FADE_MS);
      media.current?.setVolume(from * (1 - progress));
      if (progress < 1) fadeFrame.current = requestAnimationFrame(step);
      else stop();
    };
    fadeFrame.current = requestAnimationFrame(step);
  };

  const setVolume = (value: number) => {
    cancelFade();
    setVolumeState(value);
  };

  const setAuto = (auto: boolean) => {
    lastSlide.current = -1;
    setActive((current) => (current ? { ...current, auto } : current));
  };

  const setContinuous = (value: boolean) => {
    setContinuousState(value);
    try {
      window.localStorage.setItem(CONTINUOUS_KEY, value ? "1" : "0");
    } catch {}
    if (!value) setPending(null);
  };

  const handleEnded = () => {
    if (activeIndex < 0) return;
    const next = nextPlayable(activeIndex);
    if (!next) return;
    onGoTo({ song: next.index, slide: 0 });
    if (continuous) {
      setClock(Date.now());
      setPending({ index: next.index, at: Date.now() + NEXT_SONG_DELAY_MS });
    }
  };

  const playSong = (index: number) => {
    if (activeIndex === index && active) {
      media.current?.play();
      return;
    }
    const option = optionAt(index);
    if (option) start(option);
  };

  const follow = useEffectEvent(() => {
    const handle = media.current;
    if (!handle || !active) return;
    const time = handle.time();
    if (active.auto && active.timing && activeIndex >= 0) {
      const slide = slideAtTime(active.timing.starts, time);
      if (slide !== lastSlide.current) {
        lastSlide.current = slide;
        onGoTo({ song: activeIndex, slide });
      }
      const firstLyric = active.timing.starts[1];
      const endsAt = firstLyric !== undefined && time < firstLyric ? Date.now() + (firstLyric - time) * 1000 : null;
      setIntroEndsAt((current) => (endsAt === null ? null : current !== null && Math.abs(current - endsAt) < 400 ? current : endsAt));
    }
  });

  useEffect(() => {
    if (!playing || !active) return;
    let frame = 0;
    const tick = () => {
      follow();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, active]);

  const begin = useEffectEvent(() => {
    media.current?.setVolume(volume);
    media.current?.seek(0);
    media.current?.play();
  });
  const activeKey = active ? `${active.uid}:${active.url}` : null;
  useEffect(() => {
    if (activeKey) begin();
  }, [activeKey]);

  useEffect(() => {
    if (!fading) media.current?.setVolume(volume);
  }, [volume, fading]);

  const playPending = () => {
    if (!pending) return;
    const option = optionAt(pending.index);
    if (option) start(option);
    else setPending(null);
  };
  const startPending = useEffectEvent(playPending);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setClock(now);
      if (now >= pending.at) startPending();
    }, 200);
    return () => window.clearInterval(timer);
  }, [pending]);

  useEffect(() => () => cancelAnimationFrame(fadeFrame.current), []);

  const pendingOption = pending ? optionAt(pending.index) : null;

  return {
    media,
    active,
    activeIndex,
    activeTitle,
    playing,
    volume,
    fading,
    continuous,
    introEndsAt,
    pending: pending && pendingOption ? { title: pendingOption.title, seconds: Math.max(0, Math.ceil((pending.at - clock) / 1000)) } : null,
    optionAt,
    start,
    stop,
    toggle,
    fadeOut,
    setVolume,
    setAuto,
    setContinuous,
    setPlaying,
    handleEnded,
    playSong,
    cancelPending: () => setPending(null),
    startPendingNow: playPending,
  };
}

export type PlaybackEngine = ReturnType<typeof usePlayback>;
