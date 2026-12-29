"use client";
// Contenu d'une épreuve : réglages, séries d'objets (mémoire) et questions.
import { useRef, useState } from "react";
import { ANSWER_STYLES, Shape } from "@/components/ui";
import { THUMB_SIDE, uploadMedia } from "@/lib/admin-client";
import { MAX_ESTIMATE, MAX_OBJECTS, MAX_PRICE, MAX_QUESTIONS, MAX_SETS, newQuestion, newSet, type EditQuestion, type EditRound, type Problem } from "@/lib/quiz";
import { Field, IconButton, INPUT, move, NumberInput } from "./fields";

type EditFn = (fn: (r: EditRound) => void) => void;

const SECONDS = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120];

function Seconds({ ms, onChange }: { ms: number; onChange: (ms: number) => void }) {
  const s = Math.round(ms / 1000);
  const options = SECONDS.includes(s) ? SECONDS : [...SECONDS, s].sort((a, b) => a - b);
  return (
    <select className={INPUT} value={s} onChange={(e) => onChange(Number(e.target.value) * 1000)}>
      {options.map((n) => (
        <option key={n} value={n}>
          {n} secondes
        </option>
      ))}
    </select>
  );
}

export default function RoundEditor({ round, problems, edit }: { round: EditRound; problems: Problem[]; edit: EditFn }) {
  const memory = round.type === "memoire";
  const own = problems.filter((p) => p.roundId === round.id && !p.questionId);

  const questionList = (set?: number) => {
    const shown = round.questions.filter((q) => set === undefined || ("choices" in q && (q.set ?? 0) === set));
    return (
      <>
        {shown.map((q, i) => (
          <QuestionEditor
            key={q.id}
            q={q}
            n={i + 1}
            round={round}
            problems={problems.filter((p) => p.questionId === q.id)}
            edit={(fn) =>
              edit((r) => {
                const x = r.questions.find((y) => y.id === q.id);
                if (x) fn(x);
              })
            }
            onMove={(by) => {
              // Échange avec la question voisine affichée (même série pour la mémoire).
              const other = shown[i + by];
              if (!other) return;
              edit((r) => {
                const a = r.questions.findIndex((y) => y.id === q.id);
                const b = r.questions.findIndex((y) => y.id === other.id);
                if (a >= 0 && b >= 0) [r.questions[a], r.questions[b]] = [r.questions[b], r.questions[a]];
              });
            }}
            first={i === 0}
            last={i === shown.length - 1}
            onDelete={() => edit((r) => void (r.questions = r.questions.filter((y) => y.id !== q.id)))}
          />
        ))}
        {round.questions.length < MAX_QUESTIONS && (
          <button className="self-start rounded-full bg-white/15 px-5 py-3 font-bold" onClick={() => edit((r) => void r.questions.push(newQuestion(r.type, set)))}>
            + Ajouter une question
          </button>
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-4 border-t border-white/10 p-4">
      {own.map((p, i) => (
        <p key={i} className="text-xgold text-sm font-semibold">
          {p.msg}
        </p>
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Titre de l'épreuve">
          <input className={INPUT} maxLength={60} value={round.title} onChange={(e) => edit((r) => void (r.title = e.target.value))} />
        </Field>
        <Field label="Temps pour répondre">
          <Seconds ms={round.timeLimitMs} onChange={(ms) => edit((r) => void (r.timeLimitMs = ms))} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Règle affichée avant l'épreuve">
            <textarea className={INPUT} rows={2} maxLength={300} value={round.rules} onChange={(e) => edit((r) => void (r.rules = e.target.value))} />
          </Field>
        </div>
        {memory && (
          <Field label="Temps pour mémoriser">
            <Seconds ms={round.displayMs ?? 20000} onChange={(ms) => edit((r) => void (r.displayMs = ms))} />
          </Field>
        )}
      </div>

      {!memory && questionList()}

      {memory &&
        round.sets?.map((s, si) => (
          <div key={si} className="flex flex-col gap-4 rounded-2xl border border-white/15 p-4">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label={`Série ${si + 1} : nom`}>
                  <input className={INPUT} maxLength={60} placeholder="Les objets" value={s.title} onChange={(e) => edit((r) => void (r.sets![si].title = e.target.value))} />
                </Field>
              </div>
              {round.sets!.length > 1 && (
                <IconButton
                  label="Supprimer la série"
                  onClick={() => {
                    if (!confirm("Supprimer cette série et ses questions ?")) return;
                    edit((r) => {
                      r.sets!.splice(si, 1);
                      r.questions = r.questions.filter((q) => !("choices" in q) || (q.set ?? 0) !== si);
                      for (const q of r.questions) if ("choices" in q && (q.set ?? 0) > si) q.set = q.set! - 1;
                    });
                  }}
                >
                  ✕
                </IconButton>
              )}
            </div>
            <div>
              <p className="text-xgrey mb-2 text-sm font-semibold">Objets à retenir : une photo ou un emoji, et un nom (laisse vide pour en mettre moins)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {Array.from({ length: MAX_OBJECTS }, (_, oi) => {
                  const o = s.objects[oi] ?? { emoji: "", label: "" };
                  const set = (patch: Partial<typeof o>) =>
                    edit((r) => {
                      const objects = r.sets![si].objects;
                      while (objects.length <= oi) objects.push({ emoji: "", label: "" });
                      Object.assign(objects[oi], patch);
                    });
                  return (
                    <div key={oi} className="flex items-center gap-2">
                      <ObjectPhoto n={oi + 1} url={o.image} onChange={(image) => set({ image })} />
                      {!o.image && <input aria-label={`Emoji ${oi + 1}`} placeholder="🎁" maxLength={16} value={o.emoji} onChange={(e) => set({ emoji: e.target.value })} className="w-16 shrink-0 rounded-xl bg-white/10 px-2 py-2 text-center text-xl placeholder:opacity-30" />}
                      <input aria-label={`Nom ${oi + 1}`} placeholder={`Objet ${oi + 1}`} maxLength={30} value={o.label} onChange={(e) => set({ label: e.target.value })} className={INPUT} />
                    </div>
                  );
                })}
              </div>
            </div>
            {questionList(si)}
          </div>
        ))}
      {memory && (round.sets?.length ?? 0) < MAX_SETS && (
        <button
          className="self-start rounded-full bg-white/15 px-5 py-3 font-bold"
          onClick={() =>
            edit((r) => {
              r.sets = [...(r.sets ?? []), newSet()];
              r.questions.push(newQuestion("memoire", r.sets.length - 1));
            })
          }
        >
          + Ajouter une série d&apos;objets
        </button>
      )}
    </div>
  );
}

function QuestionEditor({
  q,
  n,
  round,
  problems,
  edit,
  onMove,
  onDelete,
  first,
  last,
}: {
  q: EditQuestion;
  n: number;
  round: EditRound;
  problems: Problem[];
  edit: (fn: (q: EditQuestion) => void) => void;
  onMove: (by: -1 | 1) => void;
  onDelete: () => void;
  first: boolean;
  last: boolean;
}) {
  const photo = round.type === "quiestce" || round.type === "quiz" || round.type === "vote" || "price" in q;
  return (
    <div id={`q-${q.id}`} className="flex scroll-mt-4 flex-col gap-3 rounded-2xl bg-white/5 p-4">
      <div className="flex items-center gap-2">
        <p className="flex-1 font-bold">Question {n}</p>
        <IconButton label="Monter la question" disabled={first} onClick={() => onMove(-1)}>
          ↑
        </IconButton>
        <IconButton label="Descendre la question" disabled={last} onClick={() => onMove(1)}>
          ↓
        </IconButton>
        <IconButton label="Supprimer la question" onClick={() => confirm(`Supprimer la question ${n} ?`) && onDelete()}>
          ✕
        </IconButton>
      </div>
      <input aria-label={`Question ${n}`} className={INPUT} maxLength={200} placeholder="Écris ta question" value={q.text} onChange={(e) => edit((x) => void (x.text = e.target.value))} />

      {round.type === "blindtest" && "choices" in q && <AudioField q={q} edit={edit} />}
      {photo && <PhotoField url={q.image} hint={round.type === "quiestce" ? "" : "price" in q ? " à la place de l'emoji" : " (facultatif)"} blurred={round.type === "quiestce"} onChange={(url) => edit((x) => void (x.image = url))} />}

      {"price" in q ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label={q.estimate ? "Nombre à trouver" : "Prix exact (en euros, sans centimes)"}>
            <NumberInput max={q.estimate ? MAX_ESTIMATE : MAX_PRICE} value={q.price} onChange={(v) => edit((x) => void ("price" in x && (x.price = v)))} />
          </Field>
          {q.estimate && (
            <Field label="Unité (facultatif)">
              <input className={INPUT} maxLength={15} placeholder="km, ans…" value={q.unit ?? ""} onChange={(e) => edit((x) => void ("price" in x && (x.unit = e.target.value)))} />
            </Field>
          )}
          {!q.image && (
            <Field label="Emoji">
              <input className={INPUT} maxLength={16} value={q.emoji ?? ""} onChange={(e) => edit((x) => void ("price" in x && (x.emoji = e.target.value)))} />
            </Field>
          )}
        </div>
      ) : "vote" in q ? (
        <p className="text-xgrey text-sm">Pas de réponse à préparer : les joueurs votent entre eux, et leurs votes restent secrets.</p>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-xgrey mb-2 text-sm font-semibold">Réponses : coche la bonne (laisse vide pour en mettre moins)</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.choices.map((c, i) => {
              const s = ANSWER_STYLES[i];
              const ok = q.correct === i;
              return (
                <div key={i} className={`${s.bg} flex items-center gap-2 rounded-2xl p-2 ${ok ? "ring-4 ring-white" : ""}`}>
                  <Shape kind={s.shape} className="h-5 w-5 shrink-0" />
                  <input
                    aria-label={`Réponse ${i + 1}`}
                    className="min-w-0 flex-1 rounded-lg bg-black/25 px-3 py-2 placeholder:text-white/60"
                    maxLength={80}
                    placeholder={`Réponse ${i + 1}`}
                    value={c}
                    onChange={(e) => edit((x) => void ("choices" in x && (x.choices[i] = e.target.value)))}
                  />
                  <label className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center">
                    <input
                      type="radio"
                      name={`ok-${q.id}`}
                      aria-label={`Réponse ${i + 1} est la bonne`}
                      className="h-6 w-6 accent-white"
                      checked={ok}
                      onChange={() => edit((x) => void ("choices" in x && (x.correct = i)))}
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>
      )}
      {problems.length > 0 && <p className="text-xgold text-sm font-semibold">{problems.map((p) => p.msg).join(" · ")}</p>}
    </div>
  );
}

function UploadButton({ kind, label, onDone }: { kind: "audio" | "image"; label: string; onDone: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1">
      <label className={`self-start rounded-full bg-white/15 px-5 py-2 font-semibold ${busy ? "opacity-50" : "cursor-pointer"} focus-within:ring-2`}>
        {busy ? "Envoi en cours…" : label}
        <input
          type="file"
          className="sr-only"
          disabled={busy}
          accept={kind === "audio" ? ".mp3,.m4a,.aac,.wav,.ogg" : "image/*"}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            setError(null);
            try {
              onDone(await uploadMedia(kind, file));
            } catch (err) {
              setError((err as Error).message);
            }
            setBusy(false);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-xgold text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

/** Vignette d'un objet de la mémoire : appuyer pour ajouter ou changer la photo. */
function ObjectPhoto({ n, url, onChange }: { n: number; url?: string; onChange: (url: string | undefined) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <label
        title={url ? "Changer la photo" : "Ajouter une photo"}
        className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/15 text-xl focus-within:ring-2 ${busy ? "animate-pulse opacity-50" : "cursor-pointer"}`}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`Photo ${n}`} className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden>{busy ? "⏳" : "📷"}</span>
        )}
        <input
          type="file"
          accept="image/*"
          aria-label={`${url ? "Changer" : "Ajouter"} la photo ${n}`}
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            try {
              onChange(await uploadMedia("image", file, THUMB_SIDE));
            } catch (err) {
              alert((err as Error).message);
            }
            setBusy(false);
          }}
        />
      </label>
      {url && (
        <button type="button" aria-label={`Retirer la photo ${n}`} title="Retirer la photo" className="text-xgrey shrink-0 px-1 font-bold" onClick={() => onChange(undefined)}>
          ✕
        </button>
      )}
    </>
  );
}

function PhotoField({ url, hint, blurred, onChange }: { url?: string; hint: string; blurred: boolean; onChange: (url: string | undefined) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Photo de la question" className="h-28 rounded-xl object-cover" />
      )}
      <UploadButton kind="image" label={url ? "Changer la photo" : `Ajouter une photo${hint}`} onDone={onChange} />
      {url && (
        <button className="text-xgrey underline" onClick={() => onChange(undefined)}>
          Retirer
        </button>
      )}
      {url && blurred && <p className="text-xgrey text-sm">Elle sera floue au début sur la télé.</p>}
    </div>
  );
}

function AudioField({ q, edit }: { q: Extract<EditQuestion, { choices: string[] }>; edit: (fn: (q: EditQuestion) => void) => void }) {
  const ref = useRef<HTMLAudioElement>(null);
  const setStart = (v: number) => edit((x) => void ("choices" in x && (x.start = v)));
  return (
    <div className="flex flex-col gap-3">
      {q.audio && <audio ref={ref} controls preload="metadata" src={encodeURI(q.audio)} className="w-full" />}
      <div className="flex flex-wrap items-end gap-3">
        <UploadButton
          kind="audio"
          label={q.audio ? "Changer la musique" : "Ajouter la musique"}
          onDone={(url) =>
            edit((x) => {
              if (!("choices" in x)) return;
              x.audio = url;
              x.start = 0;
            })
          }
        />
        {q.audio && (
          <>
            <div className="w-36">
              <Field label="Départ (en secondes)">
                <NumberInput max={3600} value={q.start ?? 0} onChange={setStart} />
              </Field>
            </div>
            <button className="rounded-full bg-white/15 px-4 py-2 font-semibold" onClick={() => setStart(Math.floor(ref.current?.currentTime ?? 0))}>
              Partir d&apos;ici
            </button>
            <button
              className="rounded-full bg-white/15 px-4 py-2 font-semibold"
              onClick={() => {
                if (!ref.current) return;
                ref.current.currentTime = q.start ?? 0;
                void ref.current.play().catch(() => {});
              }}
            >
              ▶ Écouter l&apos;extrait
            </button>
          </>
        )}
      </div>
    </div>
  );
}
