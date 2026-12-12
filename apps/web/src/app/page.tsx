import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-app text-foreground">
      <header className="mx-auto flex h-14 max-w-6xl items-center justify-between border-b border-line px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-[15px] font-semibold"><span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-xs text-white">S</span>SyncFlow</Link>
        <Link href="/login" className="text-sm text-secondary hover:text-foreground">Sign in</Link>
      </header>
      <section className="mx-auto grid min-h-[calc(100vh-3.5rem)] max-w-6xl items-center gap-14 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_420px]">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Project and workflow management</p>
          <h1 className="mt-5 text-4xl font-medium leading-[1.08] tracking-[-0.045em] sm:text-6xl">Keep projects clear and teams in sync.</h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-secondary sm:text-lg">A focused workspace for planning projects, assigning work, and moving tasks through flexible team workflows.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="inline-flex h-10 items-center gap-2 rounded-md border border-accent bg-accent px-4 text-sm font-medium text-white hover:bg-[#7680e3]">Create account <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/login" className="inline-flex h-10 items-center rounded-md border border-line-strong px-4 text-sm font-medium text-secondary hover:bg-elevated hover:text-foreground">Sign in</Link>
          </div>
        </div>
        <div className="border-l border-line pl-0 lg:pl-10">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Built for focused delivery</p>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {['Isolated organization workspaces', 'Resource-scoped permissions', 'Task lists and Kanban boards', 'Labels, filters, and assignments'].map((item) => (
              <li key={item} className="flex items-center gap-3 py-4 text-sm text-secondary"><CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />{item}</li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
