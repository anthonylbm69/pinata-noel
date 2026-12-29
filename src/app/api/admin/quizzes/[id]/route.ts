// /api/admin/quizzes/:id — lire, enregistrer ou supprimer un quiz personnalisé.
import { assertAdmin } from "@/lib/admin-auth";
import { handle, ok, readJson, HttpError } from "@/lib/http";
import { cleanQuiz } from "@/lib/quiz";
import { assertQuizId, loadQuiz } from "@/lib/quiz-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await assertAdmin();
  return ok({ quiz: await loadQuiz((await ctx.params).id) });
});

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  await assertAdmin();
  const { id } = await ctx.params;
  assertQuizId(id);
  const { title, mode, ...data } = cleanQuiz((await readJson<{ quiz?: unknown }>(req)).quiz);
  const { data: rows, error } = await supabaseAdmin()
    .from("quizzes")
    .update({ title, mode, data, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!rows?.length) throw new HttpError(404, "Ce quiz a été supprimé");
  return ok({ ok: true });
});

// Les fichiers envoyés restent : une copie du quiz ou une partie peut encore s'en servir.
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  await assertAdmin();
  const { id } = await ctx.params;
  assertQuizId(id);
  const { error } = await supabaseAdmin().from("quizzes").delete().eq("id", id);
  if (error) throw error;
  return ok({ ok: true });
});
