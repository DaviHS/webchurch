import { describe, expect, it } from "vitest";
import { matchSong } from "./playback-match";

const songs = [
  { id: 1, title: "Onde o Fogo Não Apaga", artist: "Lagoinha" },
  { id: 2, title: "Começo, Meio e Fim", artist: "Tiago Iorc" },
  { id: 3, title: "Santo", artist: "Fernandinho" },
  { id: 4, title: "Santo", artist: "Gabriela Rocha" },
  { id: 5, title: "Ousado Amor", artist: null },
  { id: 6, title: "Grande é o Senhor", artist: null },
];

const idOf = (name: string) => matchSong(name, songs)?.id ?? null;

describe("matchSong", () => {
  it("liga pelo título sem acento e sem extensão", () => {
    expect(idOf("onde o fogo nao apaga.mp3")).toBe(1);
    expect(idOf("Começo Meio e Fim.m4a")).toBe(2);
  });

  it("ignora artista antes do traço e palavras como playback", () => {
    expect(idOf("Lagoinha - Onde o Fogo Não Apaga (Playback).mp3")).toBe(1);
    expect(idOf("Ousado_Amor_PLAYBACK.mp3")).toBe(5);
  });

  it("usa o artista para desempatar títulos iguais", () => {
    expect(idOf("Santo - Gabriela Rocha.mp3")).toBe(4);
    expect(idOf("Fernandinho - Santo.mp3")).toBe(3);
  });

  it("acha o título dentro de um nome maior", () => {
    expect(idOf("01 Grande é o Senhor ao vivo pb.mp3")).toBe(6);
  });

  it("não liga quando nada combina", () => {
    expect(idOf("Faixa 07.mp3")).toBeNull();
  });
});
