// npm run db:admin — crée ce qu'il faut pour l'espace admin (quiz personnalisés,
// stockage des musiques et photos). Additif : ne supprime rien.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL manquante dans .env.local.");
  process.exit(1);
}
const sql = readFileSync(fileURLToPath(new URL("../supabase/admin.sql", import.meta.url)), "utf8");
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
try {
  await client.connect();
  await client.query(sql);
  console.log("✓ Espace admin prêt en base.");
} catch (err) {
  console.error("✗ Échec :", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
