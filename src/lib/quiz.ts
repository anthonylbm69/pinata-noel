// Quiz personnalisés (créés depuis /admin) : format, nettoyage, vérifications.
// Fichier PUR, partagé entre le serveur et l'éditeur : ne jamais y importer
// content.ts (les réponses des quiz de base partiraient dans le navigateur).
import { themeId, type ThemeId } from "./themes";
import type { AnyQuestion, MemorySet, Mode, Round, RoundType } from "./types";

export type EditQuestion = { id: string } & AnyQuestion;
export interface EditRound extends Omit<Round, "questions"> {
  questions: EditQuestion[];
}
export interface QuizData {
  title: string;
  /** « adultes » = deux classements femmes / hommes */
  mode: Mode;
  rounds: EditRound[];
  /** finale « bouton de la mort » */
  final: boolean;
  /** nombre de box à choisir à la fin (0 = pas de box) */
  boxes: number;
  theme: ThemeId;
  /** mot affiché à la fin (vide = celui du thème) */
  endMessage: string;
}

export const MEDIA_BUCKET = "quiz-media";
export const MAX_ROUNDS = 12;
export const MAX_QUESTIONS = 40;
export const MAX_SETS = 6;
export const MAX_OBJECTS = 10;
export const MAX_BOXES = 12;
export const MAX_PRICE = 1_000_000;
export const MAX_ESTIMATE = 999_999_999;

export const ROUND_TYPES: Record<RoundType, { icon: string; name: string; desc: string; rules: string; seconds: number; question: string }> = {
  quiz: {
    icon: "🧠",
    name: "Quiz",
    desc: "Une question, jusqu'à 4 réponses",
    rules: "Réponds vite : plus tu es rapide, plus tu gagnes de points !",
    seconds: 20,
    question: "",
  },
  blindtest: {
    icon: "🎵",
    name: "Blind test",
    desc: "La télé joue un extrait de musique",
    rules: "La télé joue un extrait : trouve le bon titre le plus vite possible !",
    seconds: 20,
    question: "Quel est ce titre ?",
  },
  quiestce: {
    icon: "🕵️",
    name: "Qui est-ce ?",
    desc: "Une photo floue qui devient nette",
    rules: "Une photo floue devient nette petit à petit. Reconnais-la le plus vite possible !",
    seconds: 20,
    question: "Qui est sur cette photo ?",
  },
  justeprix: {
    icon: "💶",
    name: "Juste prix",
    desc: "Le plus proche sans dépasser gagne",
    rules: "Tape ton prix en euros. Le plus proche SANS DÉPASSER gagne ! Même prix = mêmes points.",
    seconds: 30,
    question: "",
  },
  vote: {
    icon: "🫵",
    name: "Qui de nous ?",
    desc: "On vote pour quelqu'un, la majorité gagne",
    rules: "Vote pour quelqu'un de la partie. Si tu votes comme la majorité, tu marques 1000 points !",
    seconds: 20,
    question: "Qui est toujours en retard ?",
  },
  estimation: {
    icon: "📏",
    name: "Estimation",
    desc: "Un nombre à deviner, le plus proche gagne",
    rules: "Tape un nombre. Le plus proche gagne, même s'il dépasse !",
    seconds: 30,
    question: "",
  },
  memoire: {
    icon: "👀",
    name: "Mémoire",
    desc: "Des objets à retenir, puis des questions",
    rules: "Des objets vont s'afficher… puis disparaître ! Retiens-en un maximum.",
    seconds: 15,
    question: "",
  },
};

const newId = () => crypto.randomUUID();

export function newQuestion(type: RoundType, set = 0): EditQuestion {
  const text = ROUND_TYPES[type].question;
  if (type === "justeprix") return { id: newId(), text, emoji: "💶", price: 0 };
  if (type === "estimation") return { id: newId(), text, emoji: "🤔", price: 0, estimate: true, unit: "" };
  if (type === "vote") return { id: newId(), text, vote: true };
  const q: EditQuestion = { id: newId(), text, choices: ["", "", "", ""], correct: 0 };
  if (type === "blindtest") q.start = 0;
  if (type === "memoire") q.set = set;
  return q;
}

export function newSet(): MemorySet {
  return { title: "", objects: Array.from({ length: MAX_OBJECTS }, () => ({ emoji: "", label: "" })) };
}

export function newRound(type: RoundType): EditRound {
  const t = ROUND_TYPES[type];
  const r: EditRound = {
    id: newId(),
    type,
    title: t.name,
    rules: t.rules,
    timeLimitMs: t.seconds * 1000,
    questions: [newQuestion(type)],
  };
  if (type === "memoire") {
    r.displayMs = 20000;
    r.sets = [newSet()];
  }
  return r;
}

// ---- Nettoyage (serveur) : on ne garde que ce qu'on connaît ----

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" ? (v as Raw) : {});
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const int = (v: unknown, min: number, max: number, dflt: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};

/** Fichier accepté : ceux du site (public/) ou ceux envoyés depuis l'admin. */
function media(v: unknown, folder: "/audio/" | "/photos/"): string | undefined {
  if (typeof v !== "string" || v.length > 500 || v.includes("..")) return undefined;
  const uploads = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/`;
  return v.startsWith(folder) || v.startsWith(uploads) ? v : undefined;
}

export function cleanQuiz(input: unknown): QuizData {
  const raw = obj(input);
  const rounds = list(raw.rounds, MAX_ROUNDS).flatMap((x): EditRound[] => {
    const r = obj(x);
    if (typeof r.type !== "string" || !Object.hasOwn(ROUND_TYPES, r.type)) return [];
    const type = r.type as RoundType;
    const sets =
      type === "memoire"
        ? list(r.sets, MAX_SETS).map((s) => ({
            title: str(obj(s).title, 60),
            objects: list(obj(s).objects, MAX_OBJECTS).map((o) => {
              const image = media(obj(o).image, "/photos/");
              return { emoji: str(obj(o).emoji, 16), label: str(obj(o).label, 30), ...(image && { image }) };
            }),
          }))
        : undefined;
    const questions = list(r.questions, MAX_QUESTIONS).map((y): EditQuestion => {
      const q = obj(y);
      const base = { id: str(q.id, 40) || newId(), text: str(q.text, 200) };
      const image = type === "blindtest" || type === "memoire" ? undefined : media(q.image, "/photos/");
      if (type === "justeprix") {
        return { ...base, emoji: str(q.emoji, 16), ...(image && { image }), price: int(q.price, 0, MAX_PRICE, 0) };
      }
      if (type === "estimation") {
        return { ...base, emoji: str(q.emoji, 16), ...(image && { image }), price: int(q.price, 0, MAX_ESTIMATE, 0), estimate: true, unit: str(q.unit, 15).trim() };
      }
      if (type === "vote") return { ...base, vote: true, ...(image && { image }) };
      const choices = list(q.choices, 4).map((c) => str(c, 80));
      while (choices.length < 4) choices.push("");
      const audio = type === "blindtest" ? media(q.audio, "/audio/") : undefined;
      return {
        ...base,
        choices,
        correct: int(q.correct, 0, 3, 0),
        ...(image && { image }),
        ...(audio && { audio }),
        ...(type === "blindtest" && { start: int(q.start, 0, 3600, 0) }),
        ...(sets && { set: int(q.set, 0, Math.max(0, sets.length - 1), 0) }),
      };
    });
    return [
      {
        id: str(r.id, 60) || newId(),
        type,
        title: str(r.title, 60),
        rules: str(r.rules, 300),
        timeLimitMs: int(r.timeLimitMs, 5000, 120000, 20000),
        ...(sets && { sets, displayMs: int(r.displayMs, 5000, 120000, 20000) }),
        questions,
      },
    ];
  });
  return {
    title: str(raw.title, 80).trim() || "Quiz sans titre",
    mode: raw.mode === "adultes" ? "adultes" : "enfants",
    rounds,
    final: raw.final === true,
    boxes: int(raw.boxes, 0, MAX_BOXES, 0),
    theme: themeId(raw.theme),
    endMessage: str(raw.endMessage, 60),
  };
}

// ---- Vérifications : ce qui empêche de lancer le quiz ----

export interface Problem {
  roundId?: string;
  questionId?: string;
  msg: string;
}

const filledObjects = (s: MemorySet) => s.objects.filter((o) => o.image || o.emoji.trim() || o.label.trim());

export function quizProblems(d: QuizData): Problem[] {
  const out: Problem[] = [];
  if (!d.rounds.length) out.push({ msg: "Ajoute au moins une épreuve" });
  for (const r of d.rounds) {
    const at = (msg: string, questionId?: string) => out.push({ roundId: r.id, questionId, msg });
    if (!r.title.trim()) at("Donne un titre à l'épreuve");
    if (!r.questions.length) at("Ajoute au moins une question");
    r.sets?.forEach((s, i) => {
      if (filledObjects(s).length < 3) at(`Série ${i + 1} : il faut au moins 3 objets`);
      if (!r.questions.some((q) => "choices" in q && (q.set ?? 0) === i)) at(`Série ${i + 1} : ajoute une question`);
    });
    if (r.type === "memoire" && !r.sets?.length) at("Ajoute une série d'objets");
    for (const q of r.questions) {
      if (!q.text.trim()) at("Écris la question", q.id);
      if ("price" in q) {
        if (q.price < 1) at(q.estimate ? "Indique le nombre à trouver" : "Indique le prix", q.id);
        continue;
      }
      if ("vote" in q) continue;
      const filled = q.choices.map((c) => c.trim()).filter(Boolean);
      if (filled.length < 2) at("Il faut au moins 2 réponses", q.id);
      else if (!q.choices[q.correct]?.trim()) at("Coche la bonne réponse", q.id);
      if (new Set(filled.map((c) => c.toLowerCase())).size < filled.length) at("Deux réponses sont identiques", q.id);
      if (r.type === "blindtest" && !q.audio) at("Ajoute la musique", q.id);
      if (r.type === "quiestce" && !q.image) at("Ajoute la photo", q.id);
    }
  }
  return out;
}

/** Épreuves prêtes à jouer : réponses vides retirées, questions rangées par série. */
export function playableRounds(d: QuizData): Round[] {
  return d.rounds.map((r) => ({
    ...r,
    ...(r.sets && {
      sets: r.sets.map((s, i) => ({ title: s.title.trim() || `Série ${i + 1}`, objects: filledObjects(s) })),
    }),
    questions: r.questions
      .map((q) => {
        if ("price" in q) return { ...q, emoji: q.emoji?.trim() || (q.estimate ? "🤔" : "💶") };
        if ("vote" in q) return q;
        const kept = q.choices.map((c, i) => ({ c: c.trim(), i })).filter((x) => x.c);
        return { ...q, choices: kept.map((x) => x.c), correct: kept.findIndex((x) => x.i === q.correct) };
      })
      .sort((a, b) => ("choices" in a ? (a.set ?? 0) : 0) - ("choices" in b ? (b.set ?? 0) : 0)),
  }));
}
