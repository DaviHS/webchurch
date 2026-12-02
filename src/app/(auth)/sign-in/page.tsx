import Link from "next/link"
import { BookOpen } from "lucide-react"
import { SignInForm } from "./_components/sign-in-form"

export default function SignInPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-md mx-auto">
        <SignInForm />
      </div>

      <div className="mx-auto mt-4 w-full max-w-md">
        <Link
          href="/biblia"
          className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm transition-colors hover:bg-muted"
        >
          <BookOpen className="size-5 shrink-0 text-primary" />
          <span className="flex-1">
            <span className="block font-medium">Ler a Bíblia</span>
            <span className="block text-muted-foreground">Sem precisar entrar</span>
          </span>
        </Link>
      </div>

      <div className="mt-6 text-center">
        <Link href="/" className="text-sm text-primary hover:underline">
          ← Voltar para a página inicial
        </Link>
      </div>
    </div>
  )
}
