import { notFound, redirect } from "next/navigation";
import { findBookBySlug, publicBibleHref, publicVersionFrom } from "@/lib/bible-public";

type Props = { params: Promise<{ livro: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function BookPage({ params, searchParams }: Props) {
  const book = findBookBySlug((await params).livro);
  if (!book) notFound();
  redirect(publicBibleHref(publicVersionFrom((await searchParams).versao), book, 1));
}
