// Lecture d'un quiz personnalisé en base (serveur uniquement).
import { HttpError } from "./http";
import { cleanQuiz, type QuizData } from "./quiz";
import { supabaseAdmin } from "./supabase-admin";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function assertQuizId(id: string) {
  if (!UUID.test(id)) throw new HttpError(404, "Quiz introuvable");
}

export async function loadQuiz(id: string): Promise<QuizData> {
  assertQuizId(id);
  const { data, error } = await supabaseAdmin().from("quizzes").select("title, mode, data").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "Quiz introuvable");
  return cleanQuiz({ ...data.data, title: data.title, mode: data.mode });
}
