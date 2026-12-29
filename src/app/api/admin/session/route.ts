// /api/admin/session — connexion du compte admin (GET : état, POST : connexion, DELETE : déconnexion).
import { adminConfigured, isAdmin, login, logout } from "@/lib/admin-auth";
import { handle, ok, readJson } from "@/lib/http";

export const GET = handle(async () => ok({ admin: await isAdmin(), configured: adminConfigured() }));

export const POST = handle(async (req: Request) => {
  const { password } = await readJson<{ password?: unknown }>(req);
  await login(req, password);
  return ok({ ok: true });
});

export const DELETE = handle(async () => {
  await logout();
  return ok({ ok: true });
});
