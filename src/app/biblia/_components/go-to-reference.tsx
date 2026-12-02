"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseReference } from "@/lib/bible";
import { DEFAULT_PUBLIC_VERSION, publicBibleHref } from "@/lib/bible-public";

export function GoToReference({ version }: { version: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  return (
    <form
      className="flex flex-1 gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const text = value.trim();
        const ref = parseReference(text);
        if (ref) {
          router.push(publicBibleHref(version, ref.book, ref.chapter, ref.verseStart ?? undefined));
          return;
        }
        if (text.length < 2) {
          setError(true);
          return;
        }
        const search = new URLSearchParams({ q: text });
        if (version !== DEFAULT_PUBLIC_VERSION) search.set("versao", version.toLowerCase());
        router.push(`/biblia/busca?${search.toString()}`);
      }}
    >
      <Input
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setError(false);
        }}
        placeholder="Ex.: Salmos 23, Jo 3:16 ou graça"
        aria-label="Referência ou palavra"
        aria-invalid={error}
        className="h-11 sm:h-10"
      />
      <Button type="submit" className="h-11 w-11 shrink-0 px-0 sm:h-10 sm:w-10" aria-label="Ir ou buscar">
        <Search />
      </Button>
    </form>
  );
}
