"use client";
// Éditeur d'un quiz personnalisé : réglages, épreuves, questions.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { adminFetch, AdminError, launchQuiz } from "@/lib/admin-client";
import {
  MAX_BOXES,
  MAX_ROUNDS,
  ROUND_TYPES,
  newRound,
  quizProblems,
  type EditRound,
  type Problem,
  type QuizData,
} from "@/lib/quiz";
import { THEMES, themeId, type ThemeId } from "@/lib/themes";
import type { RoundType } from "@/lib/types";
import RoundEditor from "./RoundEditor";
import { Field, IconButton, INPUT, move } from "./fields";

export default function QuizEditor({ id }: { id: string }) {
  const router = useRouter();
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [saved, setSaved] = useState<QuizData | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showProblems, setShowProblems] = useState(false);

  const dirty = quiz !== saved;
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const fail = useCallback(
    (e: unknown) => {
      if ((e as AdminError).status === 401) setError("Tu as été déconnecté. Reconnecte-toi dans un autre onglet, puis réessaie.");
      else setError((e as Error).message);
    },
    [],
  );

  useEffect(() => {
    // Next garde l'écran en mémoire quand on revient dessus : ne pas écraser un travail non enregistré.
    if (dirtyRef.current) return;
    let live = true;
    adminFetch<{ quiz: QuizData }>("GET", `/api/admin/quizzes/${id}`).then(
      ({ quiz: q }) => {
        if (!live || dirtyRef.current) return;
        setQuiz(q);
        setSaved(q);
        setOpen((o) => o ?? (q.rounds.length === 1 ? q.rounds[0].id : null));
      },
      (e) => {
        if (!live) return;
        if ((e as AdminError).status === 401) router.replace("/admin");
        else fail(e);
      },
    );
    return () => {
      live = false;
    };
  }, [id, router, fail]);

  // Fermer l'onglet avec des modifications non enregistrées → avertissement.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = useCallback((fn: (d: QuizData) => void) => {
    setQuiz((cur) => {
      if (!cur) return cur;
      const next = structuredClone(cur);
      fn(next);
      return next;
    });
  }, []);
  const editRound = useCallback(
    (roundId: string, fn: (r: EditRound) => void) =>
      edit((d) => {
        const r = d.rounds.find((x) => x.id === roundId);
        if (r) fn(r);
      }),
    [edit],
  );

  const problems = useMemo(() => (quiz ? quizProblems(quiz) : []), [quiz]);

  if (!quiz) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center text-xl">
        <p className="text-xgrey">{error ?? "Chargement…"}</p>
        {error && (
          <button className="underline" onClick={() => router.push("/admin")}>
            Retour à mes quiz
          </button>
        )}
      </main>
    );
  }

  async function save() {
    const sent = quiz!;
    await adminFetch("PUT", `/api/admin/quizzes/${id}`, { quiz: sent });
    setSaved(sent);
    // Tout de suite, pour ne pas dépendre du prochain affichage.
    dirtyRef.current = false;
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      fail(e);
    }
    setBusy(false);
  }
  function launch(isTest: boolean) {
    if (problems.length) {
      setShowProblems(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    void run(async () => {
      if (dirty) await save();
      router.push(await launchQuiz(id, isTest));
    });
  }

  return (
    <main className="relative mx-auto flex max-w-4xl flex-col gap-5 p-4 pb-40 sm:p-6 sm:pb-32">
      <button
        className="text-xgrey self-start"
        onClick={() => {
          if (dirty && !confirm("Tes dernières modifications ne sont pas enregistrées. Quitter quand même ?")) return;
          setQuiz(saved);
          dirtyRef.current = false;
          router.push("/admin");
        }}
      >
        ← Mes quiz
      </button>

      {showProblems && problems.length > 0 && (
        <ProblemList quiz={quiz} problems={problems} onOpen={setOpen} />
      )}

      <section className="bg-card flex flex-col gap-4 rounded-3xl p-5">
        <Field label="Titre du quiz">
          <input className={`${INPUT} text-2xl font-bold`} maxLength={80} value={quiz.title} onChange={(e) => edit((d) => void (d.title = e.target.value))} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Thème">
            <select className={INPUT} value={quiz.theme} onChange={(e) => edit((d) => void (d.theme = themeId(e.target.value)))}>
              {(Object.keys(THEMES) as ThemeId[]).map((t) => (
                <option key={t} value={t}>
                  {THEMES[t].icon} {THEMES[t].name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Message de fin">
            <input className={INPUT} maxLength={60} placeholder={THEMES[quiz.theme].end} value={quiz.endMessage} onChange={(e) => edit((d) => void (d.endMessage = e.target.value))} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Classement">
            <select
              className={INPUT}
              value={quiz.mode}
              onChange={(e) => edit((d) => void (d.mode = e.target.value === "adultes" ? "adultes" : "enfants"))}
            >
              <option value="enfants">Tout le monde ensemble</option>
              <option value="adultes">Femmes / hommes séparés</option>
            </select>
          </Field>
          <Field label="Finale des boutons 💣">
            <select className={INPUT} value={quiz.final ? "oui" : "non"} onChange={(e) => edit((d) => void (d.final = e.target.value === "oui"))}>
              <option value="non">Non</option>
              <option value="oui">Oui</option>
            </select>
          </Field>
          <Field label="Box cadeaux à la fin 🎁">
            <select className={INPUT} value={quiz.boxes} onChange={(e) => edit((d) => void (d.boxes = Number(e.target.value)))}>
              {Array.from({ length: MAX_BOXES + 1 }, (_, n) => (
                <option key={n} value={n}>
                  {n ? `${n} box` : "Aucune"}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <h2 className="mt-2 text-2xl font-bold">Épreuves</h2>
      {quiz.rounds.map((r, i) => {
        const n = problems.filter((p) => p.roundId === r.id).length;
        const isOpen = open === r.id;
        return (
          <section key={r.id} id={`round-${r.id}`} className="bg-card scroll-mt-4 rounded-3xl">
            <div className="flex items-center gap-1 p-3 sm:gap-2 sm:p-4">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>
                <span className="text-3xl">{ROUND_TYPES[r.type].icon}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xl font-bold">
                    {i + 1}. {r.title || ROUND_TYPES[r.type].name}
                  </span>
                  <span className="text-xgrey text-sm">
                    {ROUND_TYPES[r.type].name} · {r.questions.length} question{r.questions.length > 1 ? "s" : ""}
                    {n > 0 && <span className="text-xgold font-semibold"> · à compléter</span>}
                  </span>
                </span>
              </button>
              <IconButton label="Monter l'épreuve" disabled={i === 0} onClick={() => edit((d) => move(d.rounds, i, -1))}>
                ↑
              </IconButton>
              <IconButton label="Descendre l'épreuve" disabled={i === quiz.rounds.length - 1} onClick={() => edit((d) => move(d.rounds, i, 1))}>
                ↓
              </IconButton>
              <IconButton
                label="Supprimer l'épreuve"
                onClick={() => {
                  if (confirm(`Supprimer l'épreuve « ${r.title} » et ses questions ?`)) edit((d) => void (d.rounds = d.rounds.filter((x) => x.id !== r.id)));
                }}
              >
                ✕
              </IconButton>
            </div>
            {isOpen && <RoundEditor round={r} problems={problems} edit={(fn) => editRound(r.id, fn)} />}
          </section>
        );
      })}

      {quiz.rounds.length < MAX_ROUNDS && (
        <section className="rounded-3xl border-2 border-dashed border-white/25 p-5">
          <h3 className="mb-3 text-xl font-bold">Ajouter une épreuve</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(ROUND_TYPES) as RoundType[]).map((type) => (
              <button
                key={type}
                className="flex items-center gap-3 rounded-2xl bg-white/8 p-4 text-left hover:bg-white/15"
                onClick={() => {
                  const r = newRound(type);
                  edit((d) => void d.rounds.push(r));
                  setOpen(r.id);
                }}
              >
                <span className="text-3xl">{ROUND_TYPES[type].icon}</span>
                <span>
                  <span className="block text-lg font-bold">{ROUND_TYPES[type].name}</span>
                  <span className="text-xgrey text-sm">{ROUND_TYPES[type].desc}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="bg-night/95 fixed inset-x-0 bottom-0 z-10 border-t border-white/15">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 p-3">
          <p role="status" className="min-w-0 basis-full text-sm sm:flex-1 sm:basis-0">
            {error ? (
              <span className="text-xgold">{error}</span>
            ) : (
              <span className="text-xgrey">{busy ? "Un instant…" : dirty ? "Modifications non enregistrées" : "Enregistré ✓"}</span>
            )}
          </p>
          <button disabled={busy || !dirty} onClick={() => void run(save)} className="bg-xblue rounded-full px-5 py-3 font-bold disabled:opacity-40">
            Enregistrer
          </button>
          <button disabled={busy} onClick={() => launch(true)} className="rounded-full bg-white/15 px-5 py-3 font-bold disabled:opacity-40">
            Tester
          </button>
          <button disabled={busy} onClick={() => launch(false)} className="bg-xgreen rounded-full px-5 py-3 font-bold disabled:opacity-40">
            Lancer
          </button>
        </div>
      </div>
    </main>
  );
}

function ProblemList({ quiz, problems, onOpen }: { quiz: QuizData; problems: Problem[]; onOpen: (id: string) => void }) {
  return (
    <section role="alert" className="bg-xgold text-ink rounded-3xl p-5">
      <h2 className="text-xl font-bold">À compléter avant de lancer</h2>
      <ul className="mt-2 flex flex-col gap-1">
        {problems.slice(0, 12).map((p, i) => {
          const ri = quiz.rounds.findIndex((r) => r.id === p.roundId);
          const qi = quiz.rounds[ri]?.questions.findIndex((q) => q.id === p.questionId) ?? -1;
          const where = ri < 0 ? "" : `${quiz.rounds[ri].title || `Épreuve ${ri + 1}`}${qi >= 0 ? `, question ${qi + 1}` : ""} : `;
          return (
            <li key={i}>
              <button
                className="text-left underline underline-offset-2"
                onClick={() => {
                  if (!p.roundId) return;
                  onOpen(p.roundId);
                  setTimeout(() => document.getElementById(p.questionId ? `q-${p.questionId}` : `round-${p.roundId}`)?.scrollIntoView({ behavior: "smooth" }), 50);
                }}
              >
                {where}
                {p.msg}
              </button>
            </li>
          );
        })}
        {problems.length > 12 && <li>… et {problems.length - 12} de plus</li>}
      </ul>
    </section>
  );
}
