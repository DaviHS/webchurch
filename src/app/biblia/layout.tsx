import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSiteSettings } from "@/server/site-settings";

export default async function PublicBibleLayout({ children }: { children: ReactNode }) {
  const settings = await getSiteSettings();

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b bg-primary text-primary-foreground shadow-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 object-contain" />
            <span className="truncate text-sm font-semibold">{settings.name}</span>
          </Link>
          <Link href="/biblia" className="ml-auto flex shrink-0 items-center gap-1.5 text-sm font-semibold">
            <BookOpen className="size-4" />
            Bíblia
          </Link>
          <Button asChild size="sm" variant="secondary" className="shrink-0">
            <Link href="/app/bible">Área do membro</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6">{children}</main>
    </div>
  );
}
