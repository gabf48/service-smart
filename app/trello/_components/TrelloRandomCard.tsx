"use client";

import { useState } from "react";

type TrelloCard = {
  id: string;
  name: string;
  shortUrl: string;
  url: string;
  desc: string;
  dateLastActivity: string | null;
};

type PickResponse = {
  picked: TrelloCard;
  count: number;
};

export default function TrelloRandomCard() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<TrelloCard | null>(null);
  const [count, setCount] = useState<number | null>(null);

  const handlePick = async () => {
    setError(null);
    setPicked(null);
    setCount(null);
    setLoading(true);
    try {
      const res = await fetch("/api/trello/random", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });
      const data = (await res.json()) as
        | PickResponse
        | { error: string };
      if (!res.ok) {
        setError((data as { error: string }).error || "Eroare la preluarea biletelor Trello");
        return;
      }
      setPicked((data as PickResponse).picked);
      setCount((data as PickResponse).count ?? null);
    } catch {
      setError("A apărut o eroare de rețea.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="space-bg min-h-dvh text-white">
      <div className="mx-auto max-w-2xl space-y-6 p-6">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
          <h1 className="text-2xl font-bold mb-2">🃏 Bilet Trello aleatoriu</h1>
          <p className="text-white/60 text-sm">
            Amestecă permanent cardurile din listă și extrage unul aleatoriu.
          </p>
        </div>

        <button
          onClick={handlePick}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60 transition-colors shadow-lg shadow-blue-600/20"
        >
          {loading ? "Se amestecă..." : "Amestecă și alege biletul"}
        </button>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-400 text-sm">
            {error}
          </div>
        )}

        {picked && (
          <div className="rounded-2xl border border-green-500/30 bg-green-500/10 p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-green-400">Bilet extras</h2>
              <span className="text-xs font-medium text-green-300/70 bg-green-500/20 px-2 py-0.5 rounded">
                {count} carduri amestecate
              </span>
            </div>
            <h3 className="text-xl font-medium text-white mb-1 truncate">{picked.name}</h3>
            {picked.desc && (
              <p className="text-white/70 text-sm mb-4 italic">{picked.desc}</p>
            )}
            <a
              href={picked.shortUrl || picked.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/20 transition-colors border border-white/10"
            >
              <span>🔗</span>
              <span>Deschide în Trello</span>
            </a>
            {picked.dateLastActivity && (
              <p className="mt-3 text-xs text-white/50">
                Ultima activitate:{" "}
                {new Date(picked.dateLastActivity).toLocaleString("ro-RO")}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
