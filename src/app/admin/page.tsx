"use client";
// Espace admin : connexion, puis liste des quiz personnalisés.
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Kicker } from "@/components/ui";
import { adminFetch, AdminError, launchQuiz } from "@/lib/admin-client";
import { ROUND_TYPES } from "@/lib/quiz";
import { THEMES, type ThemeId } from "@/lib/themes";
import type { Mode, RoundType } from "@/lib/types";

interface Item {
  id: string;
  title: string;
  mode: Mode;
  theme: ThemeId;
  updatedAt: string;
  types: RoundType[];
  questions: number;
  problems: number;
}

export default function AdminPage() {
  const [state, setState] = useState<"loading" | "out" | "in">("loading");
  const [configured, setConfigured] = useState(true);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const s = await adminFetch<{ admin: boolean; configured: boolean }>("GET", "/api/admin/session");
      setConfigured(s.configured);
      if (!s.admin) return setState("out");
      setItems((await adminFetch<{ quizzes: Item[] }>("GET", "/api/admin/quizzes")).quizzes);
      setState("in");
    } catch (e) {
      if ((e as AdminError).status === 401) setState("out");
      else setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-xgrey">
          ← Accueil
        </Link>
        {state === "in" && (
          <button
            className="text-xgrey underline underline-offset-4"
            onClick={() => void adminFetch("DELETE", "/api/admin/session").then(() => setState("out"), (e) => setError(e.message))}
          >
            Se déconnecter
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="bg-xred/20 rounded-2xl p-4">
          {error}{" "}
          <button className="underline" onClick={() => void load()}>
            Réessayer
          </button>
        </p>
      )}
      {state === "loading" && !error && <p className="text-xgrey py-20 text-center text-xl">Chargement…</p>}
      {state === "out" && <Login configured={configured} onDone={load} />}
      {state === "in" && <QuizList items={items} reload={load} />}
    </main>
  );
}

function Login({ configured, onDone }: { configured: boolean; onDone: () => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminFetch("POST", "/api/admin/session", { password });
      setPassword("");
      await onDone();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="bg-card mx-auto mt-10 flex w-full max-w-md flex-col gap-4 rounded-3xl p-6">
      <h1 className="text-3xl font-bold">Espace admin</h1>
      {configured ? (
        <>
          {/* Identifiant fixe : aide le navigateur à enregistrer le mot de passe. */}
          <input type="text" name="username" autoComplete="username" value="admin" readOnly hidden />
          <label className="flex flex-col gap-2">
            Mot de passe
            <input
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl bg-white/10 px-4 py-3 text-lg"
            />
          </label>
          <Button type="submit" disabled={busy || !password}>
            {busy ? "Connexion…" : "Se connecter"}
          </Button>
        </>
      ) : (
        <p>
          Le mot de passe admin n&apos;est pas encore choisi. Ajoute la variable <code>ADMIN_PASSWORD</code> (8 caractères minimum),
          puis relance le site.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xgold">
          {error}
        </p>
      )}
    </form>
  );
}

const STARTS = [
  ["vide", "Quiz vide"],
  ["nouvelan-modele", "🎆 Modèle Nouvel An"],
  ["enfants", "Copie du jeu enfants"],
  ["adultes", "Copie du jeu adultes"],
] as const;

function QuizList({ items, reload }: { items: Item[]; reload: () => Promise<void> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  const create = (from: string) =>
    run(async () => {
      const { id } = await adminFetch<{ id: string }>("POST", "/api/admin/quizzes", { from });
      router.push(`/admin/quiz/${id}`);
    });

  return (
    <>
      <div>
        <Kicker>Espace admin</Kicker>
        <h1 className="text-4xl font-bold">Mes quiz</h1>
      </div>
      <section className="bg-card flex flex-col gap-3 rounded-3xl p-5">
        <h2 className="text-xl font-bold">Créer un quiz</h2>
        <div className="flex flex-wrap gap-3">
          {STARTS.map(([from, label], i) => (
            <button
              key={from}
              disabled={busy}
              onClick={() => void create(from)}
              className={`${i ? "bg-white/10" : "bg-xred"} rounded-full px-5 py-3 font-semibold disabled:opacity-40`}
            >
              {i ? label : `+ ${label}`}
            </button>
          ))}
        </div>
      </section>
      {error && (
        <p role="alert" className="bg-xred/20 rounded-2xl p-4">
          {error}
        </p>
      )}
      {!items.length && <p className="text-xgrey py-8 text-center text-lg">Aucun quiz pour l&apos;instant. Crée le premier !</p>}
      <ul className="flex flex-col gap-4">
        {items.map((q) => (
          <li key={q.id} className="bg-card flex flex-col gap-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-2xl font-bold break-words">
                  {THEMES[q.theme].icon} {q.title}
                </h2>
                <p className="text-xgrey">
                  {q.types.map((t) => ROUND_TYPES[t].icon).join(" ")} {q.questions} question{q.questions > 1 ? "s" : ""}
                  {q.mode === "adultes" ? " · femmes / hommes" : ""} · modifié le {new Date(q.updatedAt).toLocaleDateString("fr-FR")}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${q.problems ? "bg-xgold text-ink" : "bg-xgreen"}`}>
                {q.problems ? "À compléter" : "Prêt"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/quiz/${q.id}`} className="bg-xblue rounded-full px-5 py-2 font-semibold">
                Modifier
              </Link>
              <button
                disabled={busy || q.problems > 0}
                onClick={() => void run(async () => router.push(await launchQuiz(q.id, false)))}
                className="bg-xgreen rounded-full px-5 py-2 font-semibold disabled:opacity-40"
              >
                Lancer sur la télé
              </button>
              <button disabled={busy} onClick={() => void create(q.id)} className="rounded-full bg-white/10 px-5 py-2 font-semibold">
                Dupliquer
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  if (!confirm(`Supprimer « ${q.title} » ? C'est définitif.`)) return;
                  void run(async () => {
                    await adminFetch("DELETE", `/api/admin/quizzes/${q.id}`);
                    await reload();
                  });
                }}
                className="text-xgrey rounded-full px-4 py-2 font-semibold"
              >
                Supprimer
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
