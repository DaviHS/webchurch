import { describe, expect, it } from "vitest";
import { getBook } from "./bible";
import { bookSlug, findBookBySlug, isPublicVersion, publicBibleHref, publicVersionFrom } from "./bible-public";

describe("bíblia pública", () => {
  it("só libera as versões de domínio público", () => {
    expect(isPublicVersion("TB")).toBe(true);
    expect(isPublicVersion("ARC")).toBe(false);
    expect(publicVersionFrom("nvi")).toBe("TB");
    expect(publicVersionFrom("alm1911")).toBe("ALM1911");
  });

  it("gera endereços legíveis para os livros", () => {
    const book = getBook(46);
    expect(book && bookSlug(book)).toBe("1-corintios");
    expect(findBookBySlug("cantares-de-salomao")?.id).toBe(22);
    expect(findBookBySlug("joao")?.id).toBe(43);
  });

  it("monta o link com a versão só quando não é a padrão", () => {
    const john = getBook(43);
    expect(publicBibleHref("TB", john, 3, 16)).toBe("/biblia/joao/3/16");
    expect(publicBibleHref("KJV", john, 3)).toBe("/biblia/joao/3?versao=kjv");
  });

  it("todos os livros têm endereço único", () => {
    const slugs = Array.from({ length: 66 }, (_, index) => {
      const book = getBook(index + 1);
      return book ? bookSlug(book) : "";
    });
    expect(new Set(slugs).size).toBe(66);
  });
});
