"use client";

import { FormEvent, useState } from "react";

type Result = { shortUrl: string; code: string };

export function ShortenForm() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setResult(null); setLoading(true);
    const form = new FormData(event.currentTarget);
    const expiresAt = form.get("expiresAt") as string;
    const response = await fetch("/api/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: form.get("url"), alias: form.get("alias") || undefined, expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined }) });
    const body = await response.json().catch(() => ({}));
    setLoading(false);
    if (!response.ok) { setError(body.error?.formErrors?.[0] ?? body.error ?? "Unable to create this link."); return; }
    setResult(body);
  }

  return <form onSubmit={submit} className="mt-10 w-full rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
    <label className="block text-sm font-medium text-zinc-800" htmlFor="url">Destination URL</label>
    <input required id="url" name="url" type="url" placeholder="https://example.com/a/very/long/link" className="mt-2 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-zinc-950 placeholder:text-zinc-500 outline-none ring-indigo-500 focus:ring-2" />
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium text-zinc-800" htmlFor="alias">Custom alias <span className="font-normal text-zinc-500">(optional)</span><input id="alias" name="alias" minLength={3} maxLength={32} pattern="[A-Za-z0-9_-]+" placeholder="launch-day" className="mt-2 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-zinc-950 placeholder:text-zinc-500 outline-none ring-indigo-500 focus:ring-2" /></label>
      <label className="block text-sm font-medium text-zinc-800" htmlFor="expiresAt">Expiry <span className="font-normal text-zinc-500">(optional)</span><input id="expiresAt" name="expiresAt" type="datetime-local" className="mt-2 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-zinc-950 outline-none ring-indigo-500 focus:ring-2" /></label>
    </div>
    <button disabled={loading} className="mt-6 w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">{loading ? "Creating…" : "Shorten URL"}</button>
    {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    {result && <div className="mt-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-950"><p className="font-medium">Your short link is ready</p><a className="mt-1 block break-all font-semibold underline" href={result.shortUrl}>{result.shortUrl}</a></div>}
  </form>;
}
