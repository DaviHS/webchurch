import type { Metadata } from "next";
import Link from "next/link";
import { BIBLE_BOOKS } from "@/lib/bible";
import { publicBibleHref, publicVersionFrom } from "@/lib/bible-public";
import { getPublicVersions } from "@/server/bible-public";
import { GoToReference } from "./_components/go-to-reference";
import { VersionPicker } from "./_components/version-picker";

export const metadata: Metadata = {
  title: "Bíblia online",
  description: "Leia a Bíblia online em versões de domínio público, como a Tradução Brasileira e a Almeida 1911.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PublicBiblePage({ searchParams }: Props) {
  const version = publicVersionFrom((await searchParams).versao);
  const versions = await getPublicVersions();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Bíblia</h1>
        <p className="text-sm text-muted-foreground">Escolha um livro, digite uma referência como João 3:16 ou busque uma palavra.</p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <GoToReference version={version} />
        <VersionPicker versions={versions} current={version} path="/biblia" />
      </div>

      {(["AT", "NT"] as const).map((testament) => (
        <section key={testament} className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {testament === "AT" ? "Antigo Testamento" : "Novo Testamento"}
          </h2>
          <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {BIBLE_BOOKS.filter((book) => book.testament === testament).map((book) => (
              <li key={book.id}>
                <Link
                  href={publicBibleHref(version, book, 1)}
                  className="flex min-h-11 items-center rounded-md border px-3 text-sm transition-colors hover:bg-muted"
                >
                  {book.namePt}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
