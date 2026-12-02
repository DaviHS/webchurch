import { describe, expect, it } from "vitest";
import { lyricsToSlides, titleSlide } from "./deck";
import { measureEm, slideFit, songFit } from "./slide-fit";

const lyrics = [
  "És a fonte, o meu destino\nÉs começo, meio e fim\nTu és muito além do que eu posso imaginar\nTu és tudo para mim",
  "Nem a morte e nem a vida\nNem o presente ou o porvir",
].join("\n\n");

describe("songFit", () => {
  it("usa a linha mais longa e o maior número de linhas da música toda", () => {
    const slides = [titleSlide("Começo, Meio e Fim", "Morada"), ...lyricsToSlides(lyrics)];
    expect(songFit(slides)).toEqual({ widest: "Tu és muito além do que eu posso imaginar", lines: 4 });
  });

  it("ignora o slide de título", () => {
    expect(songFit([titleSlide("Um título muito, muito, muito comprido", null)])).toBeNull();
  });

  it("dá o mesmo tamanho a todos os slides da música", () => {
    const slides = lyricsToSlides(lyrics);
    const fit = songFit(slides);
    expect(slides.map((slide) => slideFit(slide).lines)).toEqual([4, 2]);
    expect(fit?.lines).toBe(4);
  });
});

describe("measureEm", () => {
  it("sem navegador, estima pela quantidade de letras", () => {
    expect(measureEm("abcde", 600, "server")).toBeCloseTo(3);
  });
});
