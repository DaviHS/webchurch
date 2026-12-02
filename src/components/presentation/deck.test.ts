import { describe, expect, it } from "vitest";
import { fitLyricSlides, passageToDeckSong, plainSlideText, wrapText } from "./deck";

describe("wrapText", () => {
  it("não deixa uma palavra sozinha na última linha", () => {
    const lines = wrapText("⁶ E Deus disse: — Haja um firmamento no meio das águas e separação entre águas e águas.", 40).split("\n");
    expect(lines).toHaveLength(3);
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(40);
    expect(Math.min(...lines.map((line) => line.length))).toBeGreaterThan(20);
  });

  it("mantém numa linha o texto que cabe", () => {
    expect(wrapText("Jesus chorou.", 40)).toBe("Jesus chorou.");
  });

  it("não perde nem reordena palavras", () => {
    const text = "No princípio criou Deus os céus e a terra e a terra era sem forma e vazia";
    expect(wrapText(text, 40).replace(/\n/g, " ")).toBe(text);
  });

  it("aceita palavra maior que a largura", () => {
    expect(wrapText("abc inconstitucionalissimamente def", 10).split("\n")).toContain("inconstitucionalissimamente");
  });
});

describe("fitLyricSlides", () => {
  it("quebra na palavra toda linha com mais de 36 letras, em partes equilibradas", () => {
    const [slide] = fitLyricSlides(["Tu és muito além do que eu posso imaginar\nTu és tudo para mim"]);
    expect(slide).toBe("Tu és muito além do\nque eu posso imaginar\nTu és tudo para mim");
  });

  it("quebra só a linha que foge do padrão da música", () => {
    const slides = [
      "Eu sou Teu Pai, Eu sou Teu Pai\nTe amo e te conheço\nEu cuido de você\nEstou contigo",
      "Amigo, confidente, o Pai que sempre sabe te aconselhar\nNão há ninguém igual\nEu estou aqui\nNão vou te deixar",
      "Eu sou Teu Pai\nTe guardo em minhas mãos\nVem descansar\nEm mim",
    ];
    const result = fitLyricSlides(slides);
    expect(result[0]).toBe(slides[0]);
    expect(result[2]).toBe(slides[2]);
    const lines = (result[1] ?? "").split("\n");
    expect(lines).toHaveLength(5);
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThan(54);
    expect(lines.join(" ")).toBe((slides[1] ?? "").split("\n").join(" "));
  });

  it("não mexe quando as linhas têm tamanhos parecidos", () => {
    const slides = ["Onde o fogo não apaga\nO amor não falha\nOnde a paz reina\nÉ o melhor lugar"];
    expect(fitLyricSlides(slides)).toEqual(slides);
  });
});

describe("passageToDeckSong", () => {
  const passage = {
    title: "Gênesis 1:6-7",
    bookChapter: "Gênesis 1",
    version: { code: "NAA", name: "Nova Almeida Atualizada" },
    verses: [
      { verse: 6, text: "E Deus disse: — Haja um firmamento no meio das águas e separação entre águas e águas." },
      { verse: 7, text: "E Deus fez o firmamento." },
    ],
  };

  it("usa 1 versículo por slide como padrão", () => {
    const song = passageToDeckSong(passage, "uid");
    expect(song.slides).toHaveLength(2);
    expect(song.slideLabels).toEqual(["Gênesis 1:6", "Gênesis 1:7"]);
  });

  it("mostra a versão só na referência do slide", () => {
    const song = passageToDeckSong(passage, "uid");
    expect(song.title).toBe("Gênesis 1:6-7");
    expect(song.artist).toBeNull();
    expect(plainSlideText(song.slides[0] ?? "")).not.toContain("NAA");
  });
});
