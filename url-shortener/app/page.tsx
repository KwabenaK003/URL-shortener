import { ShortenForm } from "@/components/shorten-form";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-5 py-16">
      <section className="w-full max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">Short links, clear signals</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl">Shorten, share, measure.</h1>
        <p className="mt-4 max-w-xl text-lg leading-8 text-zinc-600">Create fast short links with optional aliases and expiry. Redirects are cached; click events are queued outside the redirect path.</p>
        <ShortenForm />
      </section>
    </main>
  );
}
