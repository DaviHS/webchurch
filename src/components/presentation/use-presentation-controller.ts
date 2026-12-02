"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from "react";
import { useBroadcastChannel } from "@/hooks/use-broadcast-channel";
import {
  isValidPosition,
  nextPosition,
  passageToDeckSong,
  previousPosition,
  slideAt,
  slideLabel,
  toDeckSong,
  type Deck,
  type DeckSong,
  type DeckSongSource,
  type PassageSource,
  type Position,
} from "./deck";
import { useNow } from "./hooks";
import { songFit } from "./slide-fit";
import { useProjectionTheme } from "./use-projection-theme";
import {
  CONNECTION_TIMEOUT_MS,
  HEARTBEAT_MS,
  OUTPUT_ROLES,
  PRESENTATION_CHANNEL,
  presentationMessageSchema,
  type OutputRole,
  type PresentationCommand,
  type PresentationMessage,
  type PresentationState,
  type ProjectorMode,
} from "./protocol";

interface ControllerState {
  live: Position | null;
  mode: ProjectorMode;
  stageMessage: string;
  projectorMessage: string;
  timerStartedAt: number | null;
  adHocSongs: DeckSong[];
  video: { id: string; playing: boolean; blocked?: boolean } | null;
  introEndsAt: number | null;
}

type Action =
  | { type: "goTo"; position: Position }
  | { type: "toggleMode"; mode: Exclude<ProjectorMode, "live"> }
  | { type: "setStageMessage"; message: string }
  | { type: "setProjectorMessage"; message: string }
  | { type: "startTimer"; at: number }
  | { type: "stopTimer" }
  | { type: "showVideo"; id: string }
  | { type: "toggleVideo" }
  | { type: "closeVideo" }
  | { type: "videoBlocked"; id: string }
  | { type: "addSong"; song: DeckSong }
  | { type: "removeSong"; uid: string }
  | { type: "refreshSong"; source: DeckSongSource }
  | { type: "replaceSong"; song: DeckSong; live: Position | null }
  | { type: "setIntro"; endsAt: number | null };

const initialState: ControllerState = {
  live: null,
  mode: "logo",
  stageMessage: "",
  projectorMessage: "",
  timerStartedAt: null,
  adHocSongs: [],
  video: null,
  introEndsAt: null,
};

function reducer(state: ControllerState, action: Action): ControllerState {
  switch (action.type) {
    case "goTo":
      return { ...state, live: action.position, mode: "live", video: null };
    case "toggleMode":
      return { ...state, mode: state.mode === action.mode ? "live" : action.mode };
    case "setStageMessage":
      return { ...state, stageMessage: action.message };
    case "setProjectorMessage":
      return { ...state, projectorMessage: action.message };
    case "startTimer":
      return { ...state, timerStartedAt: action.at };
    case "stopTimer":
      return { ...state, timerStartedAt: null };
    case "showVideo":
      return { ...state, video: { id: action.id, playing: true } };
    case "toggleVideo":
      return state.video ? { ...state, video: { ...state.video, playing: !state.video.playing } } : state;
    case "closeVideo":
      return { ...state, video: null };
    case "videoBlocked":
      return state.video?.id === action.id ? { ...state, video: { id: action.id, playing: false, blocked: true } } : state;
    case "addSong":
      return { ...state, adHocSongs: [...state.adHocSongs, action.song] };
    case "removeSong":
      return { ...state, adHocSongs: state.adHocSongs.filter((song) => song.uid !== action.uid) };
    case "refreshSong":
      return {
        ...state,
        adHocSongs: state.adHocSongs.map((song) =>
          song.kind === "song" && song.id === action.source.id ? toDeckSong(action.source, song.uid, true) : song,
        ),
      };
    case "setIntro":
      return state.introEndsAt === action.endsAt ? state : { ...state, introEndsAt: action.endsAt };
    case "replaceSong":
      return {
        ...state,
        adHocSongs: state.adHocSongs.map((song) => (song.uid === action.song.uid ? action.song : song)),
        live: action.live ?? state.live,
      };
  }
}

export type OutputConnections = Record<OutputRole, boolean>;

export function usePresentationController(baseDeck: Deck | null) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [lastSeen, setLastSeen] = useState<Record<OutputRole, number>>({ projector: 0, stage: 0 });
  const now = useNow();
  const [theme, setTheme] = useProjectionTheme();

  const deck: Deck | null = useMemo(
    () => (baseDeck ? { ...baseDeck, songs: [...baseDeck.songs, ...state.adHocSongs] } : null),
    [baseDeck, state.adHocSongs]
  );

  const live = deck && isValidPosition(deck, state.live) ? state.live : null;
  const next = deck ? nextPosition(deck, live) : null;

  const liveRef = useRef<Position | null>(null);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);

  const goTo = (position: Position) => {
    liveRef.current = position;
    dispatch({ type: "goTo", position });
  };

  const liveSlides = live && deck ? deck.songs[live.song]?.slides : undefined;
  const liveFit = useMemo(() => (liveSlides ? songFit(liveSlides) : null), [liveSlides]);

  const broadcastState: PresentationState = useMemo(() => {
    const liveSong = live && deck ? deck.songs[live.song] : undefined;
    const showNextSlide = next !== null && (live === null || next.song === live.song);

    return {
      type: "STATE",
      mode: live === null && state.mode === "live" ? "logo" : state.mode,
      live: live && deck ? { text: slideAt(deck, live) ?? "", label: slideLabel(deck, live), fit: liveFit } : null,
      next: showNextSlide && deck ? { text: slideAt(deck, next) ?? "", label: slideLabel(deck, next) } : null,
      song:
        live && liveSong && deck
          ? { title: liveSong.title, artist: liveSong.artist, position: live.song + 1, total: deck.songs.length }
          : null,
      nextSongTitle: live && deck ? (deck.songs[live.song + 1]?.title ?? null) : null,
      stageMessage: state.stageMessage,
      projectorMessage: state.projectorMessage,
      timerStartedAt: state.timerStartedAt,
      theme,
      video: state.video,
      introEndsAt: state.introEndsAt,
    };
  }, [deck, live, next, state.mode, state.stageMessage, state.projectorMessage, state.timerStartedAt, theme, state.video, liveFit, state.introEndsAt]);

  const handleCommand = (command: PresentationCommand) => {
    if (!deck) return;
    if (command === "next") {
      const target = nextPosition(deck, liveRef.current);
      if (target) goTo(target);
    } else if (command === "previous") {
      const target = previousPosition(deck, liveRef.current);
      if (target) goTo(target);
    } else {
      dispatch({ type: "toggleMode", mode: command });
    }
  };

  const post = useBroadcastChannel<PresentationMessage>(PRESENTATION_CHANNEL, {
    schema: presentationMessageSchema,
    onMessage: (message, reply) => {
      switch (message.type) {
        case "HELLO":
          setLastSeen((prev) => ({ ...prev, [message.role]: Date.now() }));
          reply(broadcastState);
          break;
        case "BYE":
          setLastSeen((prev) => ({ ...prev, [message.role]: 0 }));
          break;
        case "COMMAND":
          handleCommand(message.command);
          break;
        case "VIDEO_BLOCKED":
          dispatch({ type: "videoBlocked", id: message.id });
          break;
        default:
          break;
      }
    },
    onClose: (send) => send({ type: "OPERATOR_OFFLINE" }),
  });

  useEffect(() => {
    post(broadcastState);
  }, [post, broadcastState]);

  const resend = useEffectEvent(() => post(broadcastState));
  useEffect(() => {
    const timer = setInterval(resend, HEARTBEAT_MS);
    const onPageHide = () => post({ type: "OPERATOR_OFFLINE" });
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [post]);

  const connections = Object.fromEntries(
    OUTPUT_ROLES.map((role) => [role, now > 0 && now - lastSeen[role] < CONNECTION_TIMEOUT_MS])
  ) as OutputConnections;

  const reslicePassage = (current: DeckSong, updated: DeckSong) => {
    const songIndex = deck ? deck.songs.findIndex((song) => song.uid === current.uid) : -1;
    let nextLive: Position | null = null;
    if (live?.song === songIndex) {
      const firstVerse = current.slideFirstVerse?.[live.slide] ?? 0;
      let slide = 0;
      (updated.slideFirstVerse ?? []).forEach((verse, index) => {
        if (verse <= firstVerse) slide = index;
      });
      nextLive = { song: songIndex, slide };
    }
    dispatch({ type: "replaceSong", song: updated, live: nextLive });
  };

  const setIntro = useCallback((endsAt: number | null) => dispatch({ type: "setIntro", endsAt }), []);

  return {
    deck,
    live,
    next,
    mode: broadcastState.mode,
    broadcastState,
    theme,
    setTheme,
    video: state.video,
    showVideo: (id: string) => dispatch({ type: "showVideo", id }),
    toggleVideoPlaying: () => dispatch({ type: "toggleVideo" }),
    closeVideo: () => dispatch({ type: "closeVideo" }),
    seekVideo: (delta: number) => post({ type: "VIDEO_SEEK", delta }),
    stageMessage: state.stageMessage,
    projectorMessage: state.projectorMessage,
    timerStartedAt: state.timerStartedAt,
    connections,
    now,
    goTo,
    goNext: () => handleCommand("next"),
    goPrevious: () => handleCommand("previous"),
    toggleMode: (mode: Exclude<ProjectorMode, "live">) => dispatch({ type: "toggleMode", mode }),
    setStageMessage: (message: string) => dispatch({ type: "setStageMessage", message }),
    setProjectorMessage: (message: string) => dispatch({ type: "setProjectorMessage", message }),
    startTimer: () => dispatch({ type: "startTimer", at: Date.now() }),
    stopTimer: () => dispatch({ type: "stopTimer" }),
    addSong: (source: DeckSongSource) =>
      dispatch({ type: "addSong", song: toDeckSong(source, `adhoc:${source.id}:${Date.now()}`, true) }),
    addPassage: (song: DeckSong) => dispatch({ type: "addSong", song }),
    setVersesPerSlide: (uid: string, perSlide: number | null) => {
      const current = state.adHocSongs.find((song) => song.uid === uid);
      if (!current?.source) return;
      reslicePassage(current, passageToDeckSong(current.source, uid, perSlide));
    },
    setPassageVersion: (uid: string, passage: PassageSource) => {
      const current = state.adHocSongs.find((song) => song.uid === uid);
      if (!current?.source) return;
      reslicePassage(current, passageToDeckSong(passage, uid, current.versesPerSlide));
    },
    removeSong: (uid: string) => dispatch({ type: "removeSong", uid }),
    refreshSong: (source: DeckSongSource) => dispatch({ type: "refreshSong", source }),
    closeOutputs: () => post({ type: "CLOSE" }),
    setIntro,
  };
}

export type PresentationController = ReturnType<typeof usePresentationController>;
