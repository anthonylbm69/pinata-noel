// POST /api/games — crée une nouvelle partie (session) et renvoie le jeton animateur.
import { supabaseAdmin } from "@/lib/supabase-admin";
import { assertAdmin } from "@/lib/admin-auth";
import { DEFAULT_FINAL, getProgramme, programmeIdFor } from "@/lib/content";
import { CUSTOM_QUIZ, type CustomProgramme } from "@/lib/game-server";
import { playableRounds, quizProblems } from "@/lib/quiz";
import { loadQuiz } from "@/lib/quiz-server";
import { handle, ok, readJson, HttpError } from "@/lib/http";
import type { Mode } from "@/lib/types";

function randomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export const POST = handle(async (req: Request) => {
  const body = await readJson<{ isTest?: boolean; mode?: string; quizId?: string }>(req);
  let mode: Mode = body.mode === "adultes" ? "adultes" : "enfants";
  let start: { quizId: string; timeLimitMs: number; boxes: number };
  let programme: CustomProgramme | null = null;

  if (body.quizId) {
    // Quiz personnalisé : réservé à l'admin, et seulement s'il est complet.
    await assertAdmin();
    const quiz = await loadQuiz(String(body.quizId));
    const n = quizProblems(quiz).length;
    if (n) throw new HttpError(409, `Quiz incomplet : ${n} point${n > 1 ? "s" : ""} à corriger`);
    mode = quiz.mode;
    programme = { title: quiz.title, rounds: playableRounds(quiz), final: quiz.final ? DEFAULT_FINAL : null, boxes: quiz.boxes, theme: quiz.theme, endMessage: quiz.endMessage };
    start = { quizId: CUSTOM_QUIZ, timeLimitMs: programme.rounds[0].timeLimitMs, boxes: quiz.boxes };
  } else {
    const prog = getProgramme(programmeIdFor(mode));
    start = { quizId: prog.id, timeLimitMs: prog.flat[0].timeLimitMs, boxes: prog.boxes };
  }
  const db = supabaseAdmin();

  // Code à 4 chiffres, on réessaie en cas de collision.
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    const { data: game, error } = await db
      .from("games")
      .insert({
        code,
        mode,
        quiz_id: start.quizId,
        question_time_limit_ms: start.timeLimitMs,
        box_count: start.boxes,
        is_test: !!body.isTest,
      })
      .select("id, code")
      .single();
    if (error) {
      if (error.code === "23505") continue; // code déjà pris
      throw error;
    }
    const { data: secret, error: sErr } = await db
      .from("game_secrets")
      .insert({ game_id: game.id, ...(programme && { programme }) })
      .select("host_token")
      .single();
    if (sErr) throw sErr;
    return ok({ code: game.code, hostToken: secret.host_token }, 201);
  }
  throw new HttpError(503, "Impossible de générer un code de partie, réessaie");
});
