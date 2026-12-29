// /api/admin/quizzes — liste des quiz personnalisés et création (vide, ou copie).
import { assertAdmin } from "@/lib/admin-auth";
import { getProgramme, programmeIdFor } from "@/lib/content";
import { handle, ok, readJson, HttpError } from "@/lib/http";
import { cleanQuiz, quizProblems, type QuizData } from "@/lib/quiz";
import { loadQuiz } from "@/lib/quiz-server";
import { TEMPLATE_NOUVEL_AN } from "@/lib/template-nouvel-an";
import { seasonTheme } from "@/lib/themes";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const GET = handle(async () => {
  await assertAdmin();
  const { data, error } = await supabaseAdmin().from("quizzes").select("*").order("updated_at", { ascending: false });
  if (error) throw error;
  return ok({
    quizzes: (data ?? []).map((row) => {
      const q = cleanQuiz({ ...row.data, title: row.title, mode: row.mode });
      return {
        id: row.id,
        title: q.title,
        mode: q.mode,
        theme: q.theme,
        updatedAt: row.updated_at,
        types: q.rounds.map((r) => r.type),
        questions: q.rounds.reduce((n, r) => n + r.questions.length, 0),
        problems: quizProblems(q).length,
      };
    }),
  });
});

/** from : "vide", "nouvelan-modele", "enfants" / "adultes" (copie d'un quiz de base) ou l'id d'un quiz à dupliquer. */
export const POST = handle(async (req: Request) => {
  await assertAdmin();
  const { from } = await readJson<{ from?: string }>(req);
  let quiz: QuizData;
  if (from === "enfants" || from === "adultes") {
    const p = getProgramme(programmeIdFor(from));
    quiz = cleanQuiz({ title: `${p.title} (copie)`, mode: from, rounds: p.roundList, final: !!p.final, boxes: p.boxes });
  } else if (from && from !== "vide" && from !== "nouvelan-modele") {
    const src = await loadQuiz(from);
    quiz = { ...src, title: `${src.title.slice(0, 70)} (copie)` };
  } else if (from === "nouvelan-modele") quiz = cleanQuiz(TEMPLATE_NOUVEL_AN);
  else quiz = cleanQuiz({ title: "Nouveau quiz", theme: seasonTheme() });

  const { title, mode, ...data } = quiz;
  const { data: row, error } = await supabaseAdmin().from("quizzes").insert({ title, mode, data }).select("id").single();
  if (error) throw error;
  if (!row) throw new HttpError(500, "Création impossible");
  return ok({ id: row.id }, 201);
});
