"use client";

import { useEffect, useRef, useState } from "react";

const CACHE_NAME = "webchurch-playback-v1";
const INDEX_KEY = "webchurch-playback-cache";
const KEEP_DAYS = 45;

type Status = "loading" | "ready" | "failed";

function readIndex(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(INDEX_KEY) ?? "{}");
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeIndex(index: Record<string, number>) {
  try {
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {}
}

async function openCache(): Promise<Cache | null> {
  try {
    return "caches" in window ? await caches.open(CACHE_NAME) : null;
  } catch {
    return null;
  }
}

async function loadBlob(cache: Cache | null, url: string, signal: AbortSignal): Promise<Blob> {
  const cached = await cache?.match(url).catch(() => undefined);
  if (cached) return cached.blob();
  const response = await fetch(url, { signal, mode: "cors" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  await cache?.put(url, response.clone()).catch(() => undefined);
  return response.blob();
}

async function prune(cache: Cache | null, keep: readonly string[]) {
  const index = readIndex();
  const now = Date.now();
  for (const url of keep) index[url] = now;
  const limit = now - KEEP_DAYS * 24 * 60 * 60 * 1000;
  for (const [url, usedAt] of Object.entries(index)) {
    if (usedAt >= limit) continue;
    delete index[url];
    await cache?.delete(url).catch(() => false);
  }
  writeIndex(index);
}

const SEPARATOR = "|";

export function useAudioPreload(urls: readonly string[]) {
  const key = [...new Set(urls)].sort().join(SEPARATOR);
  const [entries, setEntries] = useState<Record<string, { status: Status; local?: string }>>({});
  const locals = useRef(new Map<string, string>());

  useEffect(() => {
    const created = locals.current;
    return () => {
      for (const local of created.values()) URL.revokeObjectURL(local);
      created.clear();
    };
  }, []);

  useEffect(() => {
    const list = key ? key.split(SEPARATOR) : [];
    if (list.length === 0) return;
    const controller = new AbortController();

    const run = async () => {
      const cache = await openCache();
      await prune(cache, list);
      for (const url of list) {
        if (controller.signal.aborted) return;
        if (locals.current.has(url)) continue;
        setEntries((current) => ({ ...current, [url]: { status: "loading" } }));
        try {
          const blob = await loadBlob(cache, url, controller.signal);
          if (controller.signal.aborted) return;
          const local = URL.createObjectURL(blob);
          locals.current.set(url, local);
          setEntries((current) => ({ ...current, [url]: { status: "ready", local } }));
        } catch {
          if (controller.signal.aborted) return;
          setEntries((current) => ({ ...current, [url]: { status: "failed" } }));
        }
      }
    };
    void run();

    return () => controller.abort();
  }, [key]);

  const list = key ? key.split(SEPARATOR) : [];
  const ready = list.filter((url) => entries[url]?.status === "ready").length;
  const failed = list.filter((url) => entries[url]?.status === "failed").length;

  return {
    resolve: (url: string) => entries[url]?.local ?? url,
    total: list.length,
    ready,
    failed,
    loading: list.length - ready - failed,
  };
}
