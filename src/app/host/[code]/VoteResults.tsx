"use client";
// Résultat d'un « Qui de nous ? » : la personne la plus votée. Les votes de
// chacun restent secrets, on ne montre que les totaux.
import { Avatar, Kicker, PlayerChip } from "@/components/ui";
import type { GameState } from "@/lib/types";

export default function VoteResults({ state, children }: { state: GameState; children: React.ReactNode }) {
  const q = state.question!;
  const r = state.results!;
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const tally = r.votes.flatMap((v) => {
    const player = byId.get(v.playerId);
    return player ? [{ ...v, player }] : [];
  });
  const top = tally.filter((v) => v.top);
  const max = Math.max(1, ...tally.map((v) => v.count));
  const winners = r.lines.filter((l) => l.points > 0);
  return (
    <main className="flex min-h-dvh gap-10 p-12">
      <section className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        {/* À égalité, tout rétrécit : les boutons doivent rester à l'écran. */}
        <Kicker>
          {state.round?.title} · question {q.indexInRound + 1}/{state.round?.questionCount}
        </Kicker>
        <p className="text-4xl font-semibold">{q.text}</p>
        {top.length ? (
          <div className="flex flex-wrap items-start justify-center gap-x-10 gap-y-5">
            {top.map((v) => (
              <div key={v.playerId} className="animate-pop flex flex-col items-center gap-3">
                <Avatar color={v.player.color} size={top.length > 2 ? 60 : top.length > 1 ? 90 : 140} />
                <p className={`font-bold ${top.length > 2 ? "text-3xl" : top.length > 1 ? "text-4xl" : "text-6xl"}`}>{v.player.name}</p>
                <p className="text-xgold text-2xl font-semibold">{v.count} votes</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="animate-pop text-5xl font-bold">Aucune majorité ! 🤷</p>
        )}
        <p className="text-xgrey max-w-3xl text-2xl">
          {winners.length ? `+1000 pts pour ${winners.map((l) => l.name).join(", ")}` : "Personne ne marque de point"}
        </p>
        <div className="flex gap-4">{children}</div>
      </section>
      <aside className="flex w-[480px] flex-col gap-3 rounded-[28px] bg-white/5 p-7">
        <h2 className="text-3xl font-bold">Les votes</h2>
        {!tally.length && <p className="text-xgrey text-xl">Personne n&apos;a voté</p>}
        {tally.slice(0, 10).map((v) => (
          <div key={v.playerId} className="animate-rise flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <PlayerChip name={v.player.name} color={v.player.color} highlight={v.top} />
              <span className="text-2xl font-bold">{v.count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full ${v.top ? "bg-xgold" : "bg-white/40"}`} style={{ width: `${(v.count / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </aside>
    </main>
  );
}
