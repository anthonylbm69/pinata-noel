// POST /api/admin/upload — autorise l'envoi d'UN fichier. Le navigateur l'envoie
// ensuite directement à Supabase Storage (Vercel limite les requêtes à 4,5 Mo).
import { assertAdmin } from "@/lib/admin-auth";
import { handle, ok, readJson, HttpError } from "@/lib/http";
import { MEDIA_BUCKET } from "@/lib/quiz";
import { supabaseAdmin } from "@/lib/supabase-admin";

const EXT = {
  audio: ["mp3", "m4a", "aac", "wav", "ogg"],
  image: ["jpg", "png", "webp"],
};

export const POST = handle(async (req: Request) => {
  await assertAdmin();
  const { kind, ext } = await readJson<{ kind?: string; ext?: string }>(req);
  if ((kind !== "audio" && kind !== "image") || !EXT[kind].includes(ext ?? "")) {
    throw new HttpError(400, "Format de fichier non pris en charge");
  }
  // Nom aléatoire : le nom d'origine donnerait souvent la réponse.
  const path = `${kind}/${crypto.randomUUID()}.${ext}`;
  const bucket = supabaseAdmin().storage.from(MEDIA_BUCKET);
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) throw error;
  return ok({ path, token: data.token, url: bucket.getPublicUrl(path).data.publicUrl });
});
