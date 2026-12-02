"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_PUBLIC_VERSION } from "@/lib/bible-public";

interface VersionPickerProps {
  versions: { code: string; name: string }[];
  current: string;
  path: string;
}

export function VersionPicker({ versions, current, path }: VersionPickerProps) {
  const router = useRouter();
  return (
    <Select
      value={current}
      onValueChange={(code) => router.push(code === DEFAULT_PUBLIC_VERSION ? path : `${path}?versao=${code.toLowerCase()}`)}
    >
      <SelectTrigger className="h-11 w-full sm:h-10 sm:w-64" aria-label="Versão da Bíblia">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {versions.map((version) => (
          <SelectItem key={version.code} value={version.code}>
            {version.code} · {version.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
