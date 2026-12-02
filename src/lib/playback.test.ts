import { describe, expect, it } from "vitest";
import { formatSeconds, lyricsHash, parseSeconds, shiftFrom, slideAtTime, timingMatches } from "./playback";

const slides = ["\u0001Título\nArtista", "Primeira estrofe", "Segunda estrofe"];

describe("lyricsHash", () => {
  it("ignora o slide de título", () => {
    expect(lyricsHash(slides)).toBe(lyricsHash(["\u0001Outro título", ...slides.slice(1)]));
  });

  it("muda quando a letra muda", () => {
    expect(lyricsHash(slides)).not.toBe(lyricsHash([slides[0]!, "Primeira estrofe", "Segunda estrofe editada"]));
  });
});

describe("timingMatches", () => {
  it("confere quantidade de slides e letra", () => {
    const timing = { starts: [0, 5, 20], lyricsHash: lyricsHash(slides) };
    expect(timingMatches(timing, slides)).toBe(true);
    expect(timingMatches(timing, [...slides, "Terceira"])).toBe(false);
    expect(timingMatches(null, slides)).toBe(false);
  });
});

describe("slideAtTime", () => {
  it("devolve o último slide que já começou", () => {
    const starts = [0, 5, 20];
    expect(slideAtTime(starts, 0)).toBe(0);
    expect(slideAtTime(starts, 4.9)).toBe(0);
    expect(slideAtTime(starts, 5)).toBe(1);
    expect(slideAtTime(starts, 300)).toBe(2);
  });
});

describe("formatSeconds", () => {
  it("formata minutos e segundos com um décimo", () => {
    expect(formatSeconds(65.25)).toBe("1:05.3");
    expect(formatSeconds(3)).toBe("0:03.0");
  });
});

describe("parseSeconds", () => {
  it("aceita minutos e segundos com ponto ou vírgula", () => {
    expect(parseSeconds("1:05.3")).toBe(65.3);
    expect(parseSeconds("1:05,3")).toBe(65.3);
    expect(parseSeconds("0:07")).toBe(7);
  });

  it("aceita só segundos", () => {
    expect(parseSeconds("72.5")).toBe(72.5);
  });

  it("recusa o que não é tempo", () => {
    expect(parseSeconds("1:75")).toBeNull();
    expect(parseSeconds("abc")).toBeNull();
    expect(parseSeconds("")).toBeNull();
  });
});

describe("shiftFrom", () => {
  it("move o slide e todos os seguintes pela mesma diferença", () => {
    expect(shiftFrom([0, 10, 20, 30], 1, 12.5)).toEqual([0, 12.5, 22.5, 32.5]);
  });

  it("também adianta os seguintes", () => {
    expect(shiftFrom([0, 10, 20, 30], 2, 18)).toEqual([0, 10, 18, 28]);
  });
});
