"use client";
// Appels de l'espace admin depuis le navigateur.
import { postJson } from "@/hooks/useGameState";
import { MEDIA_BUCKET } from "./quiz";
import { hostStore } from "./storage";
import { supabaseBrowser } from "./supabase-browser";

export class AdminError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function adminFetch<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new AdminError(0, "Connexion perdue, réessaie");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AdminError(res.status, data.error ?? "Le serveur a un souci, réessaie");
  return data as T;
}

/** Crée une partie avec ce quiz ; renvoie l'adresse de l'écran télé. */
export async function launchQuiz(quizId: string, isTest: boolean): Promise<string> {
  const { code, hostToken } = await postJson<{ code: string; hostToken: string }>("/api/games", { quizId, isTest });
  hostStore.set(code, hostToken);
  return `/host/${code}`;
}

const AUDIO_EXT = ["mp3", "m4a", "aac", "wav", "ogg"];
const AUDIO_TYPE: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg" };
const MAX_MB = 20;
/** Côté maximum d'une photo : pleine page, ou vignette (10 objets de mémoire à charger d'un coup). */
export const PHOTO_SIDE = 1600;
export const THUMB_SIDE = 500;

/** Photo réduite et ré-enregistrée en JPEG : plus légère sur la télé, et sans
 *  les infos cachées du téléphone (lieu, date). */
async function shrinkPhoto(file: File, side: number): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Photo illisible : utilise un fichier JPG ou PNG (pas HEIC)");
  }
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("Photo illisible");
  return blob;
}

/** Envoie une musique ou une photo ; renvoie son adresse. */
export async function uploadMedia(kind: "audio" | "image", file: File, side = PHOTO_SIDE): Promise<string> {
  let ext = "jpg";
  let type = "image/jpeg";
  let blob: Blob = file;
  if (kind === "image") blob = await shrinkPhoto(file, side);
  else {
    ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!AUDIO_EXT.includes(ext)) throw new Error(`Musique au format ${AUDIO_EXT.join(", ")} uniquement`);
    type = AUDIO_TYPE[ext];
  }
  if (blob.size > MAX_MB * 1024 * 1024) throw new Error(`Fichier trop lourd (${MAX_MB} Mo maximum)`);
  const sb = supabaseBrowser();
  if (!sb) throw new Error("Stockage indisponible");
  const { path, token, url } = await adminFetch<{ path: string; token: string; url: string }>("POST", "/api/admin/upload", { kind, ext });
  const { error } = await sb.storage.from(MEDIA_BUCKET).uploadToSignedUrl(path, token, blob, { contentType: type });
  if (error) throw new Error("L'envoi du fichier a échoué, réessaie");
  return url;
}
