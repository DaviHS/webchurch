import type { Metadata } from "next";
import { ChapterPage, chapterMetadata, type ChapterParams, type ChapterSearch } from "../../../_components/chapter";

type Props = { params: ChapterParams; searchParams: ChapterSearch };

export function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return chapterMetadata(params, searchParams);
}

export default function Page({ params, searchParams }: Props) {
  return <ChapterPage params={params} searchParams={searchParams} />;
}
