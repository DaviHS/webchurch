import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatChapterTitle, getBook } from "@/lib/bible";
import { DEFAULT_PUBLIC_VERSION, publicBibleHref, publicVersionFrom } from "@/lib/bible-public";
import { cn } from "@/lib/utils";
import { getPublicVersions, searchPublic, type SearchScope } from "@/server/bible-public";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

const SCOPES: { value: SearchScope; label: string }[] = [
  { value: "all", label: "Toda a Bíblia" },
  { value: "ot", label: "Antigo Testamento" },
  { value: "nt", label: "Novo Testamento" },
];

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = first((await searchParams).q).trim();
  return { title: query ? `“${query}” na Bíblia` : "Buscar na Bíblia", robots: { index: false } };
}

export default async function PublicBibleSearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 100);
  const version = publicVersionFrom(params.versao);
  const scopeValue = first(params.parte);
  const scope: SearchScope = scopeValue === "ot" || scopeValue === "nt" ? scopeValue : "all";
  const page = Math.max(1, Math.min(100, Number(first(params.pagina)) || 1));
  const [versions, result] = await Promise.all([getPublicVersions(), searchPublic(version, query, scope, page)]);

  const hrefFor = (changes: { parte?: SearchScope; pagina?: number }) => {
    const search = new URLSearchParams({ q: query });
    if (version !== DEFAULT_PUBLIC_VERSION) search.set("versao", version.toLowerCase());
    const nextScope = changes.parte ?? scope;
    if (nextScope !== "all") search.set("parte", nextScope);
    const nextPage = changes.pagina ?? 1;
    if (nextPage > 1) search.set("pagina", String(nextPage));
    return `/biblia/busca?${search.toString()}`;
  };

  return (
    <div className="space-y-5">
      <nav className="text-sm">
        <Link href={publicBibleHref(version)} className="text-primary hover:underline">
          Livros
        </Link>
        <span className="text-muted-foreground"> / Buscar</span>
      </nav>

      <form action="/biblia/busca" className="flex flex-col gap-2 sm:flex-row">
        <Input name="q" defaultValue={query} placeholder="Palavra ou frase, ex.: graça" aria-label="Buscar na Bíblia" className="h-11 flex-1 sm:h-10" minLength={2} required />
        <select
          name="versao"
          defaultValue={version.toLowerCase()}
          aria-label="Versão"
          className="h-11 rounded-md border border-input bg-background px-3 text-sm shadow-xs sm:h-10 sm:w-56"
        >
          {versions.map((item) => (
            <option key={item.code} value={item.code.toLowerCase()}>
              {item.code} · {item.name}
            </option>
          ))}
        </select>
        {scope !== "all" && <input type="hidden" name="parte" value={scope} />}
        <Button type="submit" className="h-11 sm:h-10">
          <Search />
          Buscar
        </Button>
      </form>

      {query.length >= 2 && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {SCOPES.map((item) => (
              <Link
                key={item.value}
                href={hrefFor({ parte: item.value })}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors",
                  item.value === scope ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {result.hits.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum versículo encontrado para “{query}”. Tente outra palavra ou outra versão.
            </p>
          ) : (
            <ol className="divide-y rounded-md border">
              {result.hits.map((hit) => {
                const book = getBook(hit.bookId);
                if (!book) return null;
                return (
                  <li key={`${hit.bookId}-${hit.chapter}-${hit.verse}`}>
                    <Link href={publicBibleHref(version, book, hit.chapter, hit.verse)} className="block space-y-1 px-3 py-3 transition-colors hover:bg-muted/50">
                      <span className="text-sm font-semibold text-primary">
                        {formatChapterTitle(book, hit.chapter)}:{hit.verse}
                      </span>
                      <span className="block font-[family-name:var(--font-book),Georgia,serif] leading-relaxed">{hit.text}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}

          {(page > 1 || result.hasMore) && (
            <div className="flex items-center justify-between gap-2">
              {page > 1 ? (
                <Button asChild variant="outline">
                  <Link href={hrefFor({ pagina: page - 1 })}>
                    <ChevronLeft />
                    Anteriores
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              <span className="text-xs text-muted-foreground">Página {page}</span>
              {result.hasMore ? (
                <Button asChild variant="outline">
                  <Link href={hrefFor({ pagina: page + 1 })}>
                    Próximos
                    <ChevronRight />
                  </Link>
                </Button>
              ) : (
                <span />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
