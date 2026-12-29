// Compte admin unique : un mot de passe (variable ADMIN_PASSWORD) et un cookie
// signé. Changer le mot de passe déconnecte tout le monde.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { HttpError } from "./http";
import { supabaseAdmin } from "./supabase-admin";

const COOKIE = "pinata_admin";
const DAYS = 30;
const MIN_LENGTH = 8;
const MAX_FAILS = 10;
const WINDOW_MIN = 15;

const sha = (s: string) => createHash("sha256").update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

function password(): string | null {
  const p = process.env.ADMIN_PASSWORD;
  return p && p.length >= MIN_LENGTH ? p : null;
}
export const adminConfigured = () => password() !== null;

function sign(expires: string): string {
  const key = sha(`${password()}|${process.env.SUPABASE_SERVICE_ROLE_KEY}`);
  return createHmac("sha256", key).update(`admin.${expires}`).digest("hex");
}

export async function isAdmin(): Promise<boolean> {
  if (!password()) return false;
  const [expires, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!expires || !sig || !(Number(expires) > Date.now())) return false;
  return same(sig, sign(expires));
}

export async function assertAdmin() {
  if (!(await isAdmin())) throw new HttpError(401, "Connecte-toi en admin");
}

export async function login(req: Request, given: unknown) {
  const expected = password();
  if (!expected) throw new HttpError(503, `Mot de passe admin pas encore configuré (ADMIN_PASSWORD, ${MIN_LENGTH} caractères minimum)`);

  // Trop d'essais ratés depuis la même adresse → on bloque un moment.
  const db = supabaseAdmin();
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const ipHash = createHmac("sha256", sha(String(process.env.SUPABASE_SERVICE_ROLE_KEY))).update(ip).digest("hex");
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const { count, error } = await db
    .from("admin_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", since);
  if (error) throw error;
  if ((count ?? 0) >= MAX_FAILS) throw new HttpError(429, `Trop d'essais, réessaie dans ${WINDOW_MIN} minutes`);

  if (typeof given !== "string" || !same(given, expected)) {
    await db.from("admin_attempts").delete().lt("created_at", since);
    const { error: e2 } = await db.from("admin_attempts").insert({ ip_hash: ipHash });
    if (e2) throw e2;
    throw new HttpError(401, "Mot de passe incorrect");
  }

  const expires = String(Date.now() + DAYS * 86_400_000);
  const https = (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol).startsWith("https");
  (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    path: "/",
    maxAge: DAYS * 86_400,
  });
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}
