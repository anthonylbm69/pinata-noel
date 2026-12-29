import type { FlatQuestion, PriceQuestion, Programme, Round, VoteQuestion } from "./types";
import quizTonton from "@/content/quiz-tonton.json";
import blindtest from "@/content/blindtest.json";
import blindtestAdultes from "@/content/blindtest-adultes.json";
import memoire from "@/content/memoire.json";
import justeprix from "@/content/justeprix.json";
import quiestce from "@/content/quiestce.json";
import quizNoel from "@/content/quiz-noel.json";
import bebeMystere from "@/content/bebe-mystere.json";
import programmeEnfants from "@/content/programme-enfants.json";
import programmeAdultes from "@/content/programme-adultes.json";

// Le contenu des épreuves vit dans src/content/*.json (séparé du code).
// Pour ajouter une épreuve : créer le JSON, l'enregistrer ici, puis l'ajouter
// à la liste "rounds" d'un programme.
const ROUNDS: Record<string, Round> = Object.fromEntries(
  ([quizTonton, blindtest, blindtestAdultes, memoire, justeprix, quiestce, quizNoel, bebeMystere] as Round[]).map((r) => [r.id, r]),
);

const PROGRAMMES: Record<string, Programme> = {
  [programmeEnfants.id]: programmeEnfants as Programme,
  [programmeAdultes.id]: programmeAdultes as Programme,
};

/** Finale des quiz personnalisés : mêmes règles que celle des enfants. */
export const DEFAULT_FINAL = (programmeEnfants as Programme).final!;

export const DEFAULT_PROGRAMME_ID = programmeEnfants.id;
/** Programme joué selon le mode choisi à la création de la partie. */
export const programmeIdFor = (mode: "enfants" | "adultes") =>
  mode === "adultes" ? programmeAdultes.id : programmeEnfants.id;

export interface LoadedProgramme extends Programme {
  roundList: Round[];
  flat: FlatQuestion[];
  /** index global de la première question de chaque épreuve */
  firstOfRound: number[];
}

const cache = new Map<string, LoadedProgramme>();

export function getProgramme(id: string): LoadedProgramme {
  const hit = cache.get(id);
  if (hit) return hit;
  const p = PROGRAMMES[id];
  if (!p) throw new Error(`Programme inconnu : ${id}`);
  const roundList = p.rounds.map((rid) => {
    const r = ROUNDS[rid];
    if (!r) throw new Error(`Épreuve inconnue : ${rid}`);
    return r;
  });
  const loaded = flatten({ ...p, roundList });
  cache.set(id, loaded);
  return loaded;
}

/** Met toutes les questions à plat (index global) dans l'ordre des épreuves. */
export function flatten(p: Programme & { roundList: Round[] }): LoadedProgramme {
  const flat: FlatQuestion[] = [];
  const firstOfRound: number[] = [];
  p.roundList.forEach((r, roundIndex) => {
    firstOfRound.push(flat.length);
    r.questions.forEach((q, indexInRound) =>
      flat.push({
        roundIndex,
        indexInRound,
        kind: isVote(q) ? "vote" : isPrice(q) ? "price" : "choice",
        timeLimitMs: r.timeLimitMs,
        q,
      }),
    );
  });
  return { ...p, flat, firstOfRound };
}

/** Mémoire : série d'objets d'une question (0 par défaut). */
export function setOf(q: FlatQuestion["q"]): number {
  return "set" in q && typeof q.set === "number" ? q.set : 0;
}

/** Vrai si la question `index` commence une nouvelle série de la même épreuve mémoire. */
export function startsNewSet(prog: LoadedProgramme, index: number): boolean {
  const cur = prog.flat[index];
  const prev = prog.flat[index - 1];
  if (!cur || !prev || cur.roundIndex !== prev.roundIndex) return false;
  return prog.roundList[cur.roundIndex].type === "memoire" && setOf(cur.q) !== setOf(prev.q);
}

export function isPrice(q: FlatQuestion["q"]): q is PriceQuestion {
  return "price" in q;
}

export function isVote(q: FlatQuestion["q"]): q is VoteQuestion {
  return "vote" in q;
}

/** « Qui de nous ? » : points de ceux qui ont voté comme la majorité. */
export const VOTE_POINTS = 1000;

/** Barème du juste prix (rang parmi ceux qui n'ont pas dépassé) et de l'estimation. */
export const PRICE_SCALE = [1000, 700, 500, 350, 250, 150, 100];
